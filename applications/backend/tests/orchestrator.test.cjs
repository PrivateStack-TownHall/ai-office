const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {setTimeout: wait} = require('node:timers/promises')
const {createTaskStore} = require('../src/firebase/task-store.cjs')
const {createTaskOrchestrator} = require('../src/task-orchestrator.cjs')

function makeMockFirestore() {
  const collections = new Map()
  function colRef(colPath) {
    if (!collections.has(colPath)) collections.set(colPath, new Map())
    const docs = collections.get(colPath)
    return {
      doc(id) {
        return {
          set: async data => { docs.set(id, structuredClone(data)) },
          collection: sub => colRef(colPath + '/' + id + '/' + sub)
        }
      },
      orderBy() {
        return {
          limit(n) {
            return {
              get: async () => ({
                docs: [...docs.values()]
                  .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
                  .slice(0, n)
                  .map(d => ({data: () => structuredClone(d)}))
              })
            }
          }
        }
      }
    }
  }
  return {collections, db: {collection: name => colRef(name)}}
}

async function until(predicate, timeoutMs = 3000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return
    await wait(10)
  }
  assert.fail('Timed out waiting for condition')
}

test('task store persists tasks and subcollection reports without touching existing collections', async t => {
  const spoolDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-office-taskstore-'))
  t.after(() => fs.rmSync(spoolDir, {recursive: true, force: true}))
  const {collections, db} = makeMockFirestore()
  // Seed pre-existing agentReports to prove it is never touched
  await db.collection('agentReports').doc('legacy-1').set({id: 'legacy-1', agent: 'Jacky'})

  const store = createTaskStore(
    {AI_OFFICE_FIREBASE_PROJECT: 'demo-ai-office', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8187'},
    {db, spoolDir, flushIntervalMs: 0}
  )
  store.save({
    id: 't1',
    channel: 'web',
    agent: 0,
    text: 'Brief tim',
    phase: 'Selesai',
    createdAt: 1000,
    parts: [
      {id: 'p1', agent: 1, submitted: true, delivered: true, answer: 'Riset', provider: 'gemini', model: 'gemini-2.5-flash'},
      {id: 'p2', agent: 2, submitted: true, delivered: true, answer: 'Desain', provider: 'codex', model: 'codex-cli'}
    ]
  })
  await store.flush()

  assert.equal(collections.get('tasks').has('t1'), true)
  assert.equal(collections.get('tasks/t1/reports').get('Jacky').provider, 'gemini')
  assert.equal(collections.get('tasks/t1/reports').get('Clarisa').model, 'codex-cli')
  assert.equal(collections.get('agentReports').has('legacy-1'), true)

  const loaded = await store.loadInitial()
  assert.equal(loaded.length, 1)
  assert.equal(loaded[0].id, 't1')
})

test('orchestrator executes single specialist directly, team in parallel with Vincent review, and generalized handoff', async t => {
  const spoolDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-office-orch-'))
  t.after(() => fs.rmSync(spoolDir, {recursive: true, force: true}))
  const {collections, db} = makeMockFirestore()
  const store = createTaskStore(
    {AI_OFFICE_FIREBASE_PROJECT: 'demo-ai-office', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8187'},
    {db, spoolDir, flushIntervalMs: 0}
  )
  const submitted = []
  let changeCount = 0
  const runner = {
    submit: async job => {
      submitted.push(job)
      await wait(5)
      job.provider = job.name === 'Jacky' ? 'gemini' : 'codex'
      job.model = job.name === 'Jacky' ? 'gemini-2.5-flash' : 'codex-cli'
      return 'Output ' + job.name + ' untuk ' + job.text
    },
    cancelById: () => {}
  }
  const orchestrator = createTaskOrchestrator({runner, store, onChange: () => { changeCount++ }})
  t.after(() => orchestrator.stop())
  await orchestrator.init()

  // 1. Single specialist on web answers directly (no Vincent review)
  const single = orchestrator.createWebTask({text: 'Buat pantun kopi', selectedIndices: [1]})
  assert.equal(single.status, 201)
  await until(() => single.task.phase === 'Selesai')
  assert.equal(submitted.length, 1)
  assert.equal(single.task.provider, 'gemini')
  assert.equal(single.task.model, 'gemini-2.5-flash')

  // 2. Team task (2 specialists) runs both + Vincent review
  const team = orchestrator.createWebTask({text: 'Konsep landing page', selectedIndices: [2, 3]})
  assert.equal(team.status, 201)
  await until(() => team.task.phase === 'Selesai')
  assert.deepEqual(submitted.slice(1).map(j => j.name).sort(), ['Clarisa', 'Marco', 'Vincent'])
  assert.equal(team.task.parts.every(p => p.delivered), true)

  // 3. Generalized 2-step sequence: Jacky -> Clarisa
  const seq = orchestrator.createWebTask({text: 'Jacky riset kopi lalu Clarisa buat konsep poster'})
  assert.equal(seq.status, 201)
  assert.equal(seq.created.length, 2)
  const [step1, step2] = seq.created
  await until(() => step2.phase === 'Selesai')
  assert.equal(step1.phase, 'Selesai')
  assert.equal(step2.source.author, 'Jacky')
  assert.equal(step2.source.result, step1.result)

  await store.flush()
  assert.equal(collections.get('tasks').size, 4)
  assert.ok(changeCount > 0)
})
