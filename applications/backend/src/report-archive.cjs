const fs = require('node:fs')
const path = require('node:path')

function createReportArchive(settings) {
  const projectId = process.env.AI_OFFICE_FIREBASE_PROJECT || settings.AI_OFFICE_FIREBASE_PROJECT
  if (!projectId) return {save() {}, status: () => 'off'}
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) throw Error('Periksa AI_OFFICE_FIREBASE_PROJECT.')
  const emulator = process.env.FIRESTORE_EMULATOR_HOST || settings.FIRESTORE_EMULATOR_HOST
  if (emulator) process.env.FIRESTORE_EMULATOR_HOST = emulator
  const {initializeApp} = require('firebase-admin/app')
  const {getFirestore} = require('firebase-admin/firestore')
  const db = getFirestore(initializeApp({projectId}))
  const mode = emulator ? 'emulator' : 'cloud'
  const spool = path.resolve(__dirname, '../.data/report-queue', mode, projectId)
  fs.mkdirSync(spool, {recursive: true})
  let busy = false
  let state = mode
  async function flush() {
    if (busy) return
    busy = true
    try {
      for (const name of fs.readdirSync(spool).filter(name => name.endsWith('.json'))) {
        const file = path.join(spool, name)
        const record = JSON.parse(fs.readFileSync(file, 'utf8'))
        await db.collection('agentReports').doc(record.id).set(record)
        fs.unlinkSync(file)
      }
      state = mode
    } catch {
      state = mode + ' · menunggu sinkronisasi'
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
  setInterval(flush, 15000).unref()
  void flush()
  return {save, status: () => state}
}
module.exports = {createReportArchive}
