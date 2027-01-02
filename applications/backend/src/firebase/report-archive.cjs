const fs = require('node:fs')
const path = require('node:path')
const {getFirestoreClient} = require('./firestore-client.cjs')

function formatArchiveError(error) {
  const code = error?.code !== undefined ? String(error.code) : ''
  const message = String(error?.message || error || 'unknown error').replace(/\s+/g, ' ').trim().slice(0, 200)
  return code ? code + ': ' + message : message
}

function createReportArchive(settings, options = {}) {
  const {db, projectId, mode} = getFirestoreClient(settings, options)
  if (!db) return {save() {}, flush: async () => {}, status: () => 'off'}
  const logger = options.logger || console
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
      id: job.id,
      agent: job.name,
      brief: job.text,
      result: job.result,
      provider: job.provider || null,
      model: job.model || null,
      sourceTaskId: job.source?.taskId || null,
      sourceReportId: job.source?.reportId || job.source?.taskId || null,
      sourceAuthor: job.source?.author || null,
      channel: job.channel || 'web',
      completedAt: new Date().toISOString()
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
