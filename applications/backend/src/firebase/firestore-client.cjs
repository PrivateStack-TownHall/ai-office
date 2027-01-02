function getFirestoreClient(settings = {}, options = {}) {
  const projectId = process.env.AI_OFFICE_FIREBASE_PROJECT || settings.AI_OFFICE_FIREBASE_PROJECT || ''
  if (!projectId) return {db: null, projectId: '', mode: 'off'}
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) {
    throw new Error('Periksa AI_OFFICE_FIREBASE_PROJECT.')
  }
  const emulator = process.env.FIRESTORE_EMULATOR_HOST || settings.FIRESTORE_EMULATOR_HOST || ''
  const mode = emulator ? 'emulator' : 'cloud'
  if (options.db) return {db: options.db, projectId, mode}
  if (emulator) process.env.FIRESTORE_EMULATOR_HOST = emulator

  const {getApps, initializeApp} = require('firebase-admin/app')
  const {getFirestore} = require('firebase-admin/firestore')
  const appName = 'ai-office-' + projectId + '-' + mode
  const existing = getApps().find(app => app.name === appName)
  const app = existing || initializeApp({projectId}, appName)
  return {db: getFirestore(app), projectId, mode}
}

module.exports = {getFirestoreClient}
