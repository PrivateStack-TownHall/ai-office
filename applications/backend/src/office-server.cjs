// AI Office runs on loopback. Only the page served here can submit a task.
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const Agents = require('../../shared/agents.js')
const {loadConfig} = require('./config.cjs')
const {createRunner} = require('./codex-runner.cjs')
const {createBridge} = require('./telegram/telegram.cjs')
const {createReportArchive} = require('./firebase/report-archive.cjs')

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
  if (source !== undefined && (!source || !Agents.isValidAgent(source.author) ||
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

function createOfficeServer({config, runner, telegram, archive}) {
  return http.createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Content-Security-Policy', csp)
    const expectedHost = config.host + ':' + config.port
    if (req.headers.host !== expectedHost) return sendJson(res, 403, {})
    if (req.method === 'GET' && req.url === '/') {
      return serveStaticFile(res, config.pagePath, mimeTypes['.html'])
    }
    if (req.method === 'GET' && req.url === '/health') {
      return sendJson(res, 200, {app: 'AI Office', ...runner.status(), firestore: archive.status()})
    }
    if (req.method === 'GET') {
      let decoded
      try { decoded = decodeURIComponent(req.url.split('?')[0]) }
      catch { return sendJson(res, 400, {}) }
      const rootDir = path.resolve(config.distDir || path.dirname(config.pagePath))
      const target = path.resolve(rootDir, '.' + decoded)
      const ext = path.extname(target).toLowerCase()
      if (!target.startsWith(rootDir + path.sep) || !Object.hasOwn(mimeTypes, ext)) {
        return sendJson(res, 403, {})
      }
      return serveStaticFile(res, target, mimeTypes[ext])
    }
    if (req.method !== 'POST' || !['/tasks', '/telegram'].includes(req.url) ||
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
      const payload = JSON.parse(body)
      const {id, name, text, action, team, reports, token, revision, source} = payload
      if (req.url === '/telegram') {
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
      return sendJson(res, 200, {result: job.result, error: job.error})
    } catch {
      sendJson(res, 400, {error: 'Permintaan tidak dapat diproses.'})
    }
  })
}

function startOfficeServer(overrides = {}) {
  const config = loadConfig(overrides)
  const archive = createReportArchive(config.settings)
  const runner = createRunner({
    cli: config.codexCli,
    args: config.codexArgs,
    env: config.agentEnv,
    maxParallel: config.maxParallel,
    maxQueue: config.maxQueue,
    timeoutMs: config.jobTimeoutMs,
    retentionMs: config.jobRetentionMs,
    onResult: job => archive.save(job)
  })
  const telegram = createBridge(job => runner.submit(job), {bootstrapToken: config.bootstrapToken})
  const server = createOfficeServer({config, runner, telegram, archive})
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? 'Port sudah dipakai. Periksa ' + config.origin : error.message)
    process.exitCode = 1
  })
  server.listen(config.port, config.host, () => {
    console.log('AI Office berjalan di ' + config.origin + '  |  Ctrl+C untuk berhenti.')
  })
  function shutdown() {
    telegram.stop()
    runner.stop()
    server.close()
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
  return {server, runner, telegram, archive, shutdown}
}

if (require.main === module) startOfficeServer()

module.exports = {createOfficeServer, startOfficeServer, validateStartPayload}
