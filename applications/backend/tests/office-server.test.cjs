const test = require('node:test')
const assert = require('node:assert/strict')
const EventEmitter = require('node:events')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {PassThrough} = require('node:stream')
const {createOfficeServer, validateStartPayload} = require('../src/office-server.cjs')
const {buildPrompt, createRunner, summarizeStderr} = require('../src/codex-runner.cjs')
const {createReportArchive} = require('../src/firebase/report-archive.cjs')

function makeConfig(pagePath, port) {
  return {
    host: '127.0.0.1',
    port,
    origin: 'http://127.0.0.1:' + port,
    pagePath,
    maxBodyBytes: 150000
  }
}

async function startTestServer(t, {pagePath, runner, telegram, archive}) {
  const config = makeConfig(pagePath, 0)
  const server = createOfficeServer({config, runner, telegram, archive})
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  config.port = server.address().port
  config.origin = 'http://127.0.0.1:' + config.port
  t.after(() => new Promise(resolve => server.close(resolve)))
  return config
}

test('office server enforces host, origin, content-type, and serves health and page', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-office-http-'))
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}))
  const pagePath = path.join(dir, 'index.html')
  fs.writeFileSync(pagePath, '<!doctype html><title>Test</title>')
  fs.mkdirSync(path.join(dir, 'assets'))
  fs.writeFileSync(path.join(dir, 'assets', 'app.js'), 'console.log("ok")')
  const config = await startTestServer(t, {
    pagePath,
    runner: {
      status: () => ({parallel: 4, running: 1, queued: 2}),
      get: () => undefined,
      enqueue: () => true,
      cancel: () => {}
    },
    telegram: {status: () => ({connected: false}), connect: async () => {}, renew: () => {}},
    archive: {status: () => 'off'}
  })

  const health = await fetch(config.origin + '/health')
  assert.equal(health.status, 200)
  assert.deepEqual(await health.json(), {app: 'AI Office', parallel: 4, running: 1, queued: 2, firestore: 'off'})

  const page = await fetch(config.origin + '/')
  assert.equal(page.status, 200)
  assert.match(await page.text(), /Test/)
  assert.equal(page.headers.get('x-frame-options'), 'DENY')
  assert.match(page.headers.get('content-security-policy'), /script-src 'self'/)

  const asset = await fetch(config.origin + '/assets/app.js')
  assert.equal(asset.status, 200)
  assert.match(asset.headers.get('content-type'), /text\/javascript/)

  const traversal = await fetch(config.origin + '/../secret.env')
  assert.equal(traversal.status, 403)

  const badOrigin = await fetch(config.origin + '/tasks', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: 'http://example.com'},
    body: JSON.stringify({})
  })
  assert.equal(badOrigin.status, 403)

  const badType = await fetch(config.origin + '/tasks', {
    method: 'POST',
    headers: {'Content-Type': 'text/plain', Origin: config.origin},
    body: '{}'
  })
  assert.equal(badType.status, 403)

  fs.rmSync(pagePath)
  const missingPage = await fetch(config.origin + '/')
  assert.equal(missingPage.status, 404)
})

test('validateStartPayload and task endpoints enforce contracts and queue limits', async t => {
  assert.equal(validateStartPayload({name: 'Jacky', text: 'Pantun kopi'}), null)
  assert.equal(validateStartPayload({name: 'Unknown', text: 'Halo'}).status, 400)
  assert.equal(validateStartPayload({name: 'Jacky', text: '   '}).status, 400)
  assert.equal(validateStartPayload({name: 'Jacky', text: 'x'.repeat(501)}).status, 400)
  assert.equal(validateStartPayload({name: 'Jacky', text: 'Halo', reports: [{name: 'Marco', result: 'ok'}]}).status, 400)
  assert.equal(validateStartPayload({name: 'Jacky', text: 'Halo', team: ['Vincent', 'Jacky']}).status, 400)

  const jobs = new Map()
  let full = false
  const config = await startTestServer(t, {
    pagePath: path.join(os.tmpdir(), 'nonexistent-ai-office.html'),
    runner: {
      status: () => ({parallel: 4, running: 0, queued: 0}),
      get: id => jobs.get(id),
      enqueue: job => {
        if (full) return false
        jobs.set(job.id, job)
        return true
      },
      cancel: job => { job.error = 'Tugas dibatalkan.' }
    },
    telegram: {
      status: rev => ({connected: true, revision: rev || 'r1'}),
      connect: async () => {},
      renew: () => {}
    },
    archive: {status: () => 'off'}
  })

  const id = '11111111-1111-4111-8111-111111111111'
  const post = (url, body) => fetch(config.origin + url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: config.origin},
    body: JSON.stringify(body)
  })

  assert.equal((await post('/tasks', {action: 'poll', id})).status, 404)
  assert.equal((await post('/tasks', {action: 'start', id: 'bad-id', name: 'Jacky', text: 'Halo'})).status, 400)

  const started = await post('/tasks', {action: 'start', id, name: 'Jacky', text: 'Pantun'})
  assert.equal(started.status, 200)
  const cancelled = await post('/tasks', {action: 'cancel', id})
  assert.equal((await cancelled.json()).error, 'Tugas dibatalkan.')

  full = true
  const queuedFull = await post('/tasks', {
    action: 'start',
    id: '22222222-2222-4222-8222-222222222222',
    name: 'Jacky',
    text: 'Pantun'
  })
  assert.equal(queuedFull.status, 429)

  assert.equal((await post('/telegram', {action: 'invalid'})).status, 400)
  const tgStatus = await post('/telegram', {action: 'status', revision: 'r9'})
  assert.equal(tgStatus.status, 200)
  assert.deepEqual(await tgStatus.json(), {connected: true, revision: 'r9'})
})

test('codex runner builds role prompts, executes jobs, and invokes archive callback', async () => {
  const saved = []
  function fakeSpawn() {
    const child = new EventEmitter()
    child.stdout = new PassThrough()
    child.stdin = new PassThrough()
    child.kill = () => child.emit('close', 1)
    let prompt = ''
    child.stdin.on('data', chunk => { prompt += chunk })
    child.stdin.on('end', () => {
      assert.match(prompt, /Jacky, peneliti dan penulis/)
      child.stdout.end('Hasil uji')
      process.nextTick(() => child.emit('close', 0))
    })
    return child
  }
  const runner = createRunner({
    cli: 'codex-mock',
    args: [],
    env: {},
    spawn: fakeSpawn,
    onResult: job => saved.push(job)
  })
  const result = await runner.submit({id: 'j1', name: 'Jacky', text: 'Ringkas catatan'})
  assert.equal(result, 'Hasil uji')
  assert.equal(saved.length, 1)
  assert.equal(saved[0].channel, 'telegram')
  assert.match(buildPrompt({name: 'Vincent', text: 'Tinjau', reports: [{name: 'Marco', result: 'kode'}]}), /Laporan tim:/)
})

test('codex runner logs redacted stderr on failure without leaking secrets to callers', async () => {
  const logs = []
  function fakeFailSpawn() {
    const child = new EventEmitter()
    child.stdout = new PassThrough()
    child.stderr = new PassThrough()
    child.stdin = new PassThrough()
    child.kill = () => child.emit('close', 1)
    child.stdin.resume()
    child.stdin.on('end', () => {
      child.stderr.end('auth failed Bearer secret123 token 123456:abcdefghijklmnopqrstuvwxyz sk-1234567890abcdef')
      child.stdout.end('')
      process.nextTick(() => child.emit('close', 1))
    })
    return child
  }
  const runner = createRunner({
    cli: 'codex-mock',
    args: [],
    env: {},
    logger: {error: msg => logs.push(msg)},
    spawn: fakeFailSpawn
  })
  await assert.rejects(() => runner.submit({id: 'j2', name: 'Clarisa', text: 'Desain'}), /Codex gagal menjawab/)
  assert.equal(logs.length, 1)
  assert.match(logs[0], /exit=1/)
  assert.match(logs[0], /Bearer \[redacted\]/)
  assert.match(logs[0], /\[redacted-token\]/)
  assert.match(logs[0], /\[redacted-key\]/)
  assert.doesNotMatch(logs[0], /secret123|abcdefghijklmnopqrstuvwxyz|sk-1234567890abcdef/)
  assert.equal(summarizeStderr('  line1\nline2  '), 'line1 line2')
})

test('report archive isolates corrupt spool files, deduplicates errors, and recovers', async t => {
  const spoolDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-office-archive-'))
  t.after(() => fs.rmSync(spoolDir, {recursive: true, force: true}))
  fs.writeFileSync(path.join(spoolDir, 'bad.json'), '{not-json')
  const logs = []
  const writes = []
  let failWrite = true
  const db = {
    collection: name => ({
      doc: id => ({
        set: async record => {
          if (failWrite) throw Object.assign(new Error('permission denied'), {code: 'permission-denied'})
          writes.push({name, id, record})
        }
      })
    })
  }
  const archive = createReportArchive(
    {AI_OFFICE_FIREBASE_PROJECT: 'demo-ai-office', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8187'},
    {db, spoolDir, flushIntervalMs: 0, logger: {error: msg => logs.push(msg)}}
  )
  await archive.flush()
  assert.equal(archive.status(), 'emulator · menunggu sinkronisasi')
  assert.equal(logs.length, 1)
  await archive.flush()
  assert.equal(logs.length, 1)

  archive.save({id: 'r1', name: 'Jacky', text: 'Brief', result: 'Hasil', channel: 'web'})
  await new Promise(resolve => setImmediate(resolve))
  await archive.flush()
  assert.equal(writes.length, 0)
  assert.equal(fs.existsSync(path.join(spoolDir, 'r1.json')), true)

  failWrite = false
  await archive.flush()
  assert.equal(writes.length, 1)
  assert.equal(writes[0].name, 'agentReports')
  assert.equal(writes[0].id, 'r1')
  assert.equal(fs.existsSync(path.join(spoolDir, 'r1.json')), false)
  assert.equal(archive.status(), 'emulator · menunggu sinkronisasi')

  fs.unlinkSync(path.join(spoolDir, 'bad.json'))
  await archive.flush()
  assert.equal(archive.status(), 'emulator')
})
