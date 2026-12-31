const test = require('node:test')
const assert = require('node:assert/strict')
const Agents = require('../../shared/agents.js')
const Handoff = require('../../shared/handoff.js')

test('shared agent definitions stay consistent across modules', () => {
  assert.deepEqual(Agents.names, ['Vincent', 'Jacky', 'Clarisa', 'Marco', 'Leticia'])
  assert.deepEqual(Agents.specialists, ['Jacky', 'Clarisa', 'Marco', 'Leticia'])
  assert.equal(Handoff.roster, Agents.roster)
  assert.equal(Agents.isValidAgent('Vincent'), true)
  assert.equal(Agents.isSpecialist('Vincent'), false)
  assert.equal(Agents.isSpecialist('Marco'), true)
  assert.equal(Agents.isValidAgent('toString'), false)
})

test('selectTeam matches explicit mentions with word boundaries and falls back cleanly', () => {
  assert.deepEqual(Agents.selectTeam('Marco dan Jacky, bantu buat rencana'), ['Jacky', 'Marco'])
  assert.deepEqual(Agents.selectTeam('Semua agen kerjakan konsep ini'), ['Jacky', 'Clarisa', 'Marco', 'Leticia'])
  assert.deepEqual(Agents.selectTeam('Kirim salam untuk Marcos'), ['Jacky'])
  assert.deepEqual(Agents.selectTeam('Buat agenda rapat mingguan'), ['Jacky'])
})

test('selectTeam matches Indonesian and technical keywords without acronym false positives', () => {
  assert.deepEqual(Agents.selectTeam('Buat pantun kopi pagi'), ['Jacky'])
  assert.deepEqual(Agents.selectTeam('Buat rancangan UI dan API login'), ['Clarisa', 'Marco'])
  assert.deepEqual(Agents.selectTeam('Tuliskan pengujian validasi checkout'), ['Jacky', 'Leticia'])
  assert.deepEqual(Agents.selectTeam('Mulai protes hari ini'), ['Jacky'])
  assert.deepEqual(Agents.selectTeam('Minta review hasil kerja'), ['Jacky'])
})
