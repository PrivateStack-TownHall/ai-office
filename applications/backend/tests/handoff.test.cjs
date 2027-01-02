const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {setTimeout: wait} = require('node:timers/promises')
const {createBridge} = require('../src/telegram/telegram.cjs')
const Handoff = require('../../shared/handoff.js')

test('Marco hands his exact report to Leticia in a sequence and across messages', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office-handoff-'))
  const updates = [], jobs = [], sent = []
  async function api(token, method, args, signal) {
    if (method === 'getMe') return {is_bot:true, username:'office_test_bot'}
    if (method === 'getWebhookInfo') return {url:''}
    if (method === 'sendMessage') {
      sent.push(args)
      return {message_id:1000+sent.length}
    }
    await wait(5, undefined, {signal})
    return updates.splice(0)
  }
  const run = async job => {
    jobs.push(job)
    return job.name==='Marco' ? 'function total(a, b) { return a + b }' : 'Laporan '+job.name
  }
  const bridge = createBridge(run, {path:path.join(root,'state.json'), api, protect:value=>value})
  t.after(()=>{bridge.stop(); fs.rmSync(root,{recursive:true,force:true})})
  const message = (id,text,reply) => updates.push({update_id:id,message:{message_id:id,text,chat:{id:42,type:'private'},from:{id:42},reply_to_message:reply && {message_id:reply}}})
  async function until(predicate) {
    for(let i=0;i<300;i++){if(predicate())return; await wait(10)}
    assert.fail('Timed out')
  }
  await bridge.connect('10000:'+'x'.repeat(35))
  message(1,'/start '+new URL(bridge.status().link).searchParams.get('start'))
  message(2,'Leticia cek hasil Marco')
  await until(()=>sent.some(s=>s.text.includes('Hasil sumber belum tersedia')))
  assert.equal(jobs.length,0)
  message(3,'Marco buat fungsi total lalu Leticia cek hasilnya')
  await until(()=>sent.some(s=>s.text.startsWith('Review Vincent')))
  assert.deepEqual(jobs.map(j=>j.name),['Marco','Leticia','Vincent'])
  assert.equal(jobs[1].source.result, 'function total(a, b) { return a + b }')
  assert.equal(jobs[1].source.brief, jobs[0].text)
  const original = bridge.status().tasks[0]
  message(4,'Leticia periksa kode Marco',original.replyIds[0])
  await until(()=>jobs.length===5)
  assert.equal(jobs[3].source.taskId,original.id)
  assert.deepEqual(jobs[3].source,Handoff.latestMarco([original]))
  message(5,'Jacky dan Clarisa buat konsep')
  await until(()=>jobs.length===8)
  assert.deepEqual(jobs.slice(5).map(j=>j.name),['Jacky','Clarisa','Vincent'])
  message(6,'Karakter ada siapa aja?')
  await until(()=>sent.some(s=>s.text.includes(Handoff.roster)))
  assert.equal(jobs.length,8)
  assert.equal(bridge.status().tasks[0].parts.length,0)
  message(7,'Bagaimana menyusun agenda rapat?')
  await until(()=>jobs.length===9)
  assert.equal(jobs[8].name,'Vincent')
  message(8,'/Status@office_test_bot')
  await until(()=>sent.some(s=>s.text.includes('Bagaimana menyusun agenda rapat?')))
  message(9,'Jacky riset tema kopi lalu Clarisa buat konsep poster')
  await until(()=>jobs.length===12)
  assert.deepEqual(jobs.slice(9).map(j=>j.name),['Jacky','Clarisa','Vincent'])
  assert.equal(jobs[10].source.author,'Jacky')
  assert.equal(jobs[10].source.result,'Laporan Jacky')
  message(10,'Clarisa kembangkan konsep dari hasil Jacky')
  await until(()=>jobs.length===14)
  assert.deepEqual(jobs.slice(12).map(j=>j.name),['Clarisa','Vincent'])
  assert.equal(jobs[12].source.author,'Jacky')
})

test('telegram flush handles outbox entries whose task no longer exists', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'office-orphan-'))
  const stateFile = path.join(root, 'state.json')
  const sent = []
  fs.writeFileSync(stateFile, JSON.stringify({
    owner: 42,
    username: 'office_test_bot',
    token: '10000:' + 'x'.repeat(35),
    tasks: [],
    outbox: [{chatId: 42, text: 'orphan notice', taskId: 'missing-task-id'}]
  }))
  async function api(token, method, args, signal) {
    if (method === 'sendMessage') {
      sent.push(args)
      return {message_id: 2001}
    }
    await wait(5, undefined, {signal})
    return []
  }
  const bridge = createBridge(async () => 'ok', {path: stateFile, api, protect: value => value})
  t.after(() => { bridge.stop(); fs.rmSync(root, {recursive: true, force: true}) })
  for (let i = 0; i < 200 && JSON.parse(fs.readFileSync(stateFile, 'utf8')).outbox.length; i++) await wait(10)
  assert.equal(sent.length, 1)
  assert.equal(bridge.status().warning, undefined)
  assert.equal(JSON.parse(fs.readFileSync(stateFile, 'utf8')).outbox.length, 0)
})
