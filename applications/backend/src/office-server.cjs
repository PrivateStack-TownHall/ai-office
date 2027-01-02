// AI Office runs on loopback. Only the page served here can submit a task.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const Agents = require('../../shared/agents.js')
const {loadConfig} = require('./config.cjs')
const {createRunner} = require('./codex-runner.cjs')
const {createBridge} = require('./telegram/telegram.cjs')
const {createReportArchive} = require('./firebase/report-archive.cjs')
const {createTaskStore} = require('./firebase/task-store.cjs')
const {createTaskOrchestrator} = require('./task-orchestrator.cjs')

const csp = "default-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2'
}

function sendJson(res, status, body) {
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8'})
  res.end(JSON.stringify(body))
}

function serveStaticFile(res, filePath, contentType) {
  const stream = fs.createReadStream(filePath)
  stream.on('error', () => {
    if (!res.headersSent) sendJson(res, 404, {error: 'Halaman atau aset belum tersedia. Jalankan npm run build.'})
    else res.end()
  })
  stream.once('open', () => {
    res.writeHead(200, {'Content-Type': contentType})
    stream.pipe(res)
  })
}

function validateStartPayload({name, text, team, reports, source}) {
  if (!Agents.isValidAgent(name) || typeof text !== 'string' || !text.trim() || text.length > 500) {
    return {status: 400, body: {}}
  }
  if (source !== undefined && (!source || !Agents.isValidAgent(Agents.currentName(source.author)) ||
      typeof source.taskId !== 'string' || typeof source.brief !== 'string' ||
      typeof source.result !== 'string' || !source.result.trim())) {
    return {status: 400, body: {error: 'Lampiran hasil tugas tidak lengkap.'}}
  }
  if (team && (!Array.isArray(team) || team.length < 2 || team.length > 4 ||
      !team.includes(name) || !team.every(Agents.isSpecialist))) {
    return {status: 400, body: {}}
  }
  if (name === 'Vincent' && reports !== undefined && (!Array.isArray(reports) ||
      reports.length < 2 || reports.length > 4 ||
      !reports.every(r => Agents.isSpecialist(r.name) && typeof r.result === 'string' && r.result.trim()))) {
    return {status: 400, body: {}}
  }
  if (name !== 'Vincent' && reports) return {status: 400, body: {}}
  return null
}

function createOfficeServer({config, runner, telegram, archive, orchestrator = null, taskStore = null}) {
  const sseClients = new Set()

  function buildEventPayload() {
    const webState = orchestrator ? orchestrator.status() : {revision: '', tasks: []}
    const runnerState = runner.status()
    return JSON.stringify({
      revision: webState.revision,
      tasks: webState.tasks || [],
      telegram: telegram.status(),
      providers: runnerState.providers || null
    })
  }

  function broadcast(eventName = 'update') {
    if (!sseClients.size) return
    const frame = 'event: ' + eventName + '\ndata: ' + buildEventPayload() + '\n\n'
    for (const res of sseClients) {
      try { res.write(frame) }
      catch { sseClients.delete(res) }
    }
  }

  const keepalive = setInterval(() => {
    for (const res of sseClients) {
      try { res.write(': keepalive\n\n') }
      catch { sseClients.delete(res) }
    }
  }, 25000)
  keepalive.unref()

  const server = http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Content-Security-Policy', csp)
    const expectedHost = config.host + ':' + config.port
    if (req.headers.host !== expectedHost) return sendJson(res, 403, {})

    const [pathname, queryString] = req.url.split('?')

    if (req.method === 'GET' && pathname === '/') {
      return serveStaticFile(res, config.pagePath, mimeTypes['.html'])
    }
    if (req.method === 'GET' && pathname === '/health') {
      const payload = {
        app: 'AI Office',
        ...runner.status(),
        firestore: archive.status()
      }
      if (taskStore) payload.taskStore = taskStore.status()
      return sendJson(res, 200, payload)
    }
    if (req.method === 'GET' && pathname === '/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-store',
        Connection: 'keep-alive'
      })
      res.write('event: snapshot\ndata: ' + buildEventPayload() + '\n\n')
      sseClients.add(res)
      req.on('close', () => sseClients.delete(res))
      return
    }
    if (req.method === 'GET' && pathname === '/api/tasks') {
      if (!orchestrator) return sendJson(res, 501, {error: 'Orchestrator tidak aktif.'})
      const params = new URLSearchParams(queryString || '')
      const since = params.get('since') || undefined
      return sendJson(res, 200, orchestrator.status(since))
    }
    if (req.method === 'GET') {
      let decoded
      try { decoded = decodeURIComponent(pathname) }
      catch { return sendJson(res, 400, {}) }
      const rootDir = path.resolve(config.distDir || path.dirname(config.pagePath))
      const target = path.resolve(rootDir, '.' + decoded)
      const ext = path.extname(target).toLowerCase()
      if (!target.startsWith(rootDir + path.sep) || !Object.hasOwn(mimeTypes, ext)) {
        return sendJson(res, 403, {})
      }
      return serveStaticFile(res, target, mimeTypes[ext])
    }

    const isTaskAction = /^\/api\/tasks\/[0-9a-f-]{36}\/(cancel|read)$/.test(pathname)
    const allowedPost = ['/tasks', '/telegram', '/api/tasks'].includes(pathname) || isTaskAction
    if (req.method !== 'POST' || !allowedPost ||
        req.headers.origin !== config.origin || req.headers['content-type'] !== 'application/json') {
      return sendJson(res, 403, {})
    }

    try {
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > config.maxBodyBytes) {
          return sendJson(res, 413, {error: 'Laporan terlalu besar untuk ditinjau.'})
        }
      }
      const payload = body ? JSON.parse(body) : {}

      if (pathname === '/api/tasks') {
        if (!orchestrator) return sendJson(res, 501, {error: 'Orchestrator tidak aktif.'})
        const result = orchestrator.createWebTask(payload)
        if (result.error) return sendJson(res, result.status, {error: result.error})
        return sendJson(res, 201, {task: result.task, created: result.created, revision: orchestrator.status().revision})
      }

      if (isTaskAction) {
        if (!orchestrator) return sendJson(res, 501, {error: 'Orchestrator tidak aktif.'})
        const [, , , taskId, actionName] = pathname.split('/')
        const result = actionName === 'cancel'
          ? orchestrator.cancelTask(taskId)
          : orchestrator.markRead(taskId)
        if (result.error) return sendJson(res, result.status, {error: result.error})
        return sendJson(res, 200, {task: result.task, revision: orchestrator.status().revision})
      }

      const {id, name, text, action, team, reports, token, revision, source} = payload
      if (pathname === '/telegram') {
        if (['connect', 'replace'].includes(action) && typeof token === 'string') {
          try { await telegram.connect(token.trim(), action === 'replace') }
          catch (error) { return sendJson(res, 400, {error: error.message}) }
        } else if (action === 'renew') telegram.renew()
        else if (action !== 'status') return sendJson(res, 400, {})
        return sendJson(res, 200, telegram.status(revision))
      }

      if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) return sendJson(res, 400, {})
      let job = runner.get(id)
      if (action === 'start' && !job) {
        const invalid = validateStartPayload({name, text, team, reports, source})
        if (invalid) return sendJson(res, invalid.status, invalid.body)
        job = {id, name, text, team, reports, source}
        if (!runner.enqueue(job)) return sendJson(res, 429, {error: 'Antrean penuh. Coba lagi sebentar.'})
      }
      if (!job) return sendJson(res, 404, {error: 'Sesi tugas telah berakhir. Silakan ulangi tugas.'})
      if (action === 'cancel') runner.cancel(job)
      return sendJson(res, 200, {
        result: job.result,
        error: job.error,
        provider: job.provider,
        model: job.model
      })
    } catch {
      sendJson(res, 400, {error: 'Permintaan tidak dapat diproses.'})
    }
  })

  server.broadcast = broadcast
  server.closeSse = () => {
    clearInterval(keepalive)
    for (const res of sseClients) {
      try { res.end() } catch {}
    }
    sseClients.clear()
  }
  return server
}

function startOfficeServer(overrides = {}) {
  const config = loadConfig(overrides)
  const archive = createReportArchive(config.settings)
  const taskStore = createTaskStore(config.settings)
  const runner = createRunner({
    cli: config.codexCli,
    args: config.codexArgs,
    env: config.agentEnv,
    ai: config.ai,
    maxParallel: config.maxParallel,
    maxQueue: config.maxQueue,
    timeoutMs: config.jobTimeoutMs,
    retentionMs: config.jobRetentionMs,
    onResult: job => archive.save(job)
  })
  let server
  const orchestrator = createTaskOrchestrator({
    runner,
    store: taskStore,
    onChange: () => server?.broadcast('update')
  })
  const telegram = createBridge(job => runner.submit(job), {
    bootstrapToken: config.bootstrapToken,
    taskStore,
    onUpdate: () => server?.broadcast('update')
  })
  server = createOfficeServer({config, runner, telegram, archive, orchestrator, taskStore})
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? 'Port sudah dipakai. Periksa ' + config.origin : error.message)
    process.exitCode = 1
  })
  void orchestrator.init()
  server.listen(config.port, config.host, () => {
    console.log('AI Office berjalan di ' + config.origin + '  |  Ctrl+C untuk berhenti.')
  })
  function shutdown() {
    orchestrator.stop()
    telegram.stop()
    runner.stop()
    server.closeSse()
    server.close()
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
  return {server, runner, telegram, archive, taskStore, orchestrator, shutdown}
}

if (require.main === module) startOfficeServer()

module.exports = {createOfficeServer, startOfficeServer, validateStartPayload}
