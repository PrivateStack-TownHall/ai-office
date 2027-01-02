const fs = require('node:fs')
const path = require('node:path')
const Agents = require('../../../shared/agents.js')
const {getFirestoreClient} = require('./firestore-client.cjs')
const {formatArchiveError} = require('./report-archive.cjs')

function stripUndefined(value) {
  if (Array.isArray(value)) return value.map(stripUndefined)
  if (value && typeof value === 'object') {
    const clean = {}
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) clean[k] = stripUndefined(v)
    }
    return clean
  }
  return value
}

function buildReportDoc(task, part) {
  const agentName = Agents.names[part.agent] || String(part.agent)
  return stripUndefined({
    id: part.id,
    taskId: task.id,
    agent: part.agent,
    agentName,
    submitted: Boolean(part.submitted),
    delivered: Boolean(part.delivered),
    answer: part.answer || null,
    error: part.error || null,
    provider: part.provider || null,
    model: part.model || null,
    updatedAt: task.updatedAt || Date.now()
  })
}

function createTaskStore(settings = {}, options = {}) {
  const {db, projectId, mode} = getFirestoreClient(settings, options)
  const logger = options.logger || console
  const maxTasks = options.maxTasks || 100
  const localFile = options.localFile || path.resolve(__dirname, '../../.data/tasks-local.json')
  const spool = options.spoolDir || (db ? path.resolve(__dirname, '../../.data/task-queue', mode, projectId) : '')

  if (spool) fs.mkdirSync(spool, {recursive: true})

  let activeFlush = null
  let dirty = false
  let state = db ? mode : 'local'
  let lastError = ''
  const cache = new Map()

  function readLocalFallback() {
    if (!fs.existsSync(localFile)) return []
    try {
      const parsed = JSON.parse(fs.readFileSync(localFile, 'utf8'))
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  function writeLocalFallback() {
    fs.mkdirSync(path.dirname(localFile), {recursive: true})
    const list = [...cache.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, maxTasks)
    fs.writeFileSync(localFile + '.tmp', JSON.stringify(list), {mode: 0o600})
    fs.renameSync(localFile + '.tmp', localFile)
  }

  async function runFlushPass() {
    let failed = false
    let latestError = ''
    try {
      for (const name of fs.readdirSync(spool).filter(name => name.endsWith('.json'))) {
        const file = path.join(spool, name)
        try {
          const raw = fs.readFileSync(file, 'utf8')
          const task = JSON.parse(raw)
          const taskRef = db.collection('tasks').doc(task.id)
          await taskRef.set(stripUndefined(task))
          if (Array.isArray(task.parts)) {
            for (const part of task.parts) {
              const reportKey = Agents.names[part.agent] || part.id
              await taskRef.collection('reports').doc(reportKey).set(buildReportDoc(task, part))
            }
          }
          // Only unlink if no newer save overwrote this file while awaiting Firestore.
          if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === raw) {
            fs.unlinkSync(file)
          }
        } catch (error) {
          failed = true
          latestError = formatArchiveError(error)
        }
      }
      if (failed) {
        state = mode + ' · menunggu sinkronisasi'
        if (latestError !== lastError) {
          lastError = latestError
          logger.error('Task Firestore gagal disinkronkan (' + mode + '): ' + latestError)
        }
      } else {
        state = mode
        lastError = ''
      }
    } catch (error) {
      latestError = formatArchiveError(error)
      state = mode + ' · menunggu sinkronisasi'
      if (latestError !== lastError) {
        lastError = latestError
        logger.error('Spool task Firestore gagal dibaca (' + mode + '): ' + latestError)
      }
    }
  }

  function flush() {
    if (!db) return Promise.resolve()
    dirty = true
    if (activeFlush) return activeFlush
    const run = (async () => {
      try {
        while (dirty) {
          dirty = false
          await runFlushPass()
        }
      } finally {
        activeFlush = null
      }
    })()
    activeFlush = run
    return run
  }

  async function loadInitial() {
    cache.clear()
    if (!db) {
      for (const task of readLocalFallback()) cache.set(task.id, task)
      return list()
    }
    try {
      const snap = await db.collection('tasks').orderBy('createdAt', 'desc').limit(maxTasks).get()
      for (const doc of snap.docs) {
        const data = doc.data()
        if (data && data.id) cache.set(data.id, data)
      }
      state = mode
    } catch (error) {
      const detail = formatArchiveError(error)
      state = mode + ' · menunggu sinkronisasi'
      logger.error('Gagal memuat tasks dari Firestore (' + mode + '): ' + detail)
    }
    // Overlay any un-flushed local spool records so recent writes are never lost.
    if (spool && fs.existsSync(spool)) {
      for (const name of fs.readdirSync(spool).filter(name => name.endsWith('.json'))) {
        try {
          const task = JSON.parse(fs.readFileSync(path.join(spool, name), 'utf8'))
          const existing = cache.get(task.id)
          if (!existing || (task.updatedAt || 0) >= (existing.updatedAt || 0)) {
            cache.set(task.id, task)
          }
        } catch {}
      }
    }
    void flush()
    return list()
  }

  function save(task) {
    const clean = stripUndefined({...task, updatedAt: Date.now()})
    clean.createdAt ||= clean.times?.[0] || clean.updatedAt
    cache.set(clean.id, clean)
    if (!db) {
      writeLocalFallback()
      return
    }
    const file = path.join(spool, clean.id + '.json')
    fs.writeFileSync(file + '.tmp', JSON.stringify(clean), {mode: 0o600})
    fs.renameSync(file + '.tmp', file)
    void flush()
  }

  function list() {
    return [...cache.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  }

  function get(id) {
    return cache.get(id)
  }

  if (db && options.flushIntervalMs !== 0) {
    setInterval(flush, options.flushIntervalMs || 15000).unref()
  }

  return {loadInitial, save, flush, list, get, status: () => state}
}

module.exports = {createTaskStore, stripUndefined}
