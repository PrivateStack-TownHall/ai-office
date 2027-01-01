const fs = require('node:fs')
const path = require('node:path')

function formatArchiveError(error) {
  const code = error?.code !== undefined ? String(error.code) : ''
  const message = String(error?.message || error || 'unknown error').replace(/\s+/g, ' ').trim().slice(0, 200)
  return code ? code + ': ' + message : message
}

function createReportArchive(settings, options = {}) {
  const projectId = process.env.AI_OFFICE_FIREBASE_PROJECT || settings.AI_OFFICE_FIREBASE_PROJECT
  if (!projectId) return {save() {}, flush: async () => {}, status: () => 'off'}
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) throw Error('Periksa AI_OFFICE_FIREBASE_PROJECT.')
  const emulator = process.env.FIRESTORE_EMULATOR_HOST || settings.FIRESTORE_EMULATOR_HOST
  if (emulator && !options.db) process.env.FIRESTORE_EMULATOR_HOST = emulator
  const mode = emulator ? 'emulator' : 'cloud'
  const logger = options.logger || console
  let db = options.db
  if (!db) {
    const {initializeApp} = require('firebase-admin/app')
    const {getFirestore} = require('firebase-admin/firestore')
    db = getFirestore(initializeApp({projectId}))
  }
  const spool = options.spoolDir || path.resolve(__dirname, '../../.data/report-queue', mode, projectId)
  fs.mkdirSync(spool, {recursive: true})
  let busy = false
  let state = mode
  let lastError = ''
  async function flush() {
    if (busy) return
    busy = true
    let failed = false
    let latestError = ''
    try {
      for (const name of fs.readdirSync(spool).filter(name => name.endsWith('.json'))) {
        const file = path.join(spool, name)
        try {
          const record = JSON.parse(fs.readFileSync(file, 'utf8'))
          await db.collection('agentReports').doc(record.id).set(record)
          fs.unlinkSync(file)
        } catch (error) {
          failed = true
          latestError = formatArchiveError(error)
        }
      }
      if (failed) {
        state = mode + ' · menunggu sinkronisasi'
        if (latestError !== lastError) {
          lastError = latestError
          logger.error('Arsip Firestore gagal disinkronkan (' + mode + '): ' + latestError)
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
        logger.error('Spool arsip Firestore gagal dibaca (' + mode + '): ' + latestError)
      }
    } finally {
      busy = false
    }
  }
  function save(job) {
    const record = {
      id: job.id, agent: job.name, brief: job.text, result: job.result,
      sourceTaskId: job.source?.taskId || null, sourceReportId: job.source?.reportId || job.source?.taskId || null,
      sourceAuthor: job.source?.author || null,
      channel: job.channel || 'web', completedAt: new Date().toISOString()
    }
    const file = path.join(spool, record.id + '.json')
    fs.writeFileSync(file + '.tmp', JSON.stringify(record), {mode: 0o600})
    fs.renameSync(file + '.tmp', file)
    void flush()
  }
  if (options.flushIntervalMs !== 0) {
    setInterval(flush, options.flushIntervalMs || 15000).unref()
  }
  void flush()
  return {save, flush, status: () => state}
}
module.exports = {createReportArchive, formatArchiveError}
