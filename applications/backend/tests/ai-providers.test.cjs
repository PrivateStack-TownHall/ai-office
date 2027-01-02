const test = require('node:test')
const assert = require('node:assert/strict')
const {createGeminiProvider} = require('../src/ai/providers/gemini.cjs')
const {createOpenAICompatibleProvider} = require('../src/ai/providers/openai-compatible.cjs')
const {createProviderRouter, parseProviderSpec} = require('../src/ai/provider-router.cjs')

test('gemini provider sends x-goog-api-key header and parses candidate text', async () => {
  const calls = []
  const gemini = createGeminiProvider({
    apiKey: 'AIzaTestSecretKey123456',
    model: 'gemini-2.5-flash',
    fetchFn: async (url, init) => {
      calls.push({url, init})
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{content: {parts: [{text: 'Jawaban Gemini'}]}}]
        })
      }
    }
  })

  assert.equal(gemini.enabled, true)
  const result = await gemini.generate({prompt: 'Halo', agentName: 'Jacky'})
  assert.deepEqual(result, {text: 'Jawaban Gemini', provider: 'gemini', model: 'gemini-2.5-flash'})
  assert.equal(calls.length, 1)
  assert.doesNotMatch(calls[0].url, /AIzaTestSecretKey/)
  assert.equal(calls[0].init.headers['x-goog-api-key'], 'AIzaTestSecretKey123456')
})

test('openai-compatible provider supports local baseUrl without key and remote with Bearer key', async () => {
  const calls = []
  const ollama = createOpenAICompatibleProvider({
    baseUrl: 'http://127.0.0.1:11434/v1/',
    model: 'llama3.2',
    fetchFn: async (url, init) => {
      calls.push({url, init})
      return {
        ok: true,
        status: 200,
        json: async () => ({
          choices: [{message: {content: 'Jawaban Ollama'}}]
        })
      }
    }
  })
  assert.equal(ollama.enabled, true)
  const res = await ollama.generate({prompt: 'Tes', agentName: 'Clarisa'})
  assert.deepEqual(res, {text: 'Jawaban Ollama', provider: 'openai-compatible', model: 'llama3.2'})
  assert.equal(calls[0].url, 'http://127.0.0.1:11434/v1/chat/completions')
  assert.equal(calls[0].init.headers.Authorization, undefined)

  const disabled = createOpenAICompatibleProvider({})
  assert.equal(disabled.enabled, false)
})

test('provider router applies per-agent overrides, falls back automatically, and respects cancellation', async () => {
  assert.deepEqual(parseProviderSpec('gemini:gemini-2.5-pro'), {provider: 'gemini', model: 'gemini-2.5-pro'})

  const attempts = []
  const logs = []
  const codex = {
    name: 'codex',
    defaultModel: 'codex-cli',
    enabled: true,
    generate: async ({agentName}) => {
      attempts.push('codex:' + agentName)
      throw new Error('Quota exhausted')
    }
  }
  const gemini = {
    name: 'gemini',
    defaultModel: 'gemini-2.5-flash',
    enabled: true,
    generate: async ({agentName, model}) => {
      attempts.push('gemini:' + agentName + ':' + model)
      return {text: 'OK dari Gemini', provider: 'gemini', model}
    }
  }
  const openai = {
    name: 'openai-compatible',
    defaultModel: 'gpt-4o-mini',
    enabled: false,
    generate: async () => { throw new Error('should not run') }
  }

  const router = createProviderRouter({
    providers: [codex, gemini, openai],
    fallbackOrder: ['codex', 'gemini', 'openai-compatible'],
    agentSpecs: {Jacky: 'gemini:gemini-2.5-pro'},
    logger: {error: msg => logs.push(msg)}
  })

  // Marco defaults to codex -> fails -> falls back to gemini automatically
  const marcoRes = await router.generate({prompt: 'Kode', agentName: 'Marco'})
  assert.equal(marcoRes.provider, 'gemini')
  assert.equal(marcoRes.fallbackFrom, 'codex')
  assert.equal(logs.length, 1)

  // Jacky uses per-agent override gemini:gemini-2.5-pro directly
  const jackyRes = await router.generate({prompt: 'Riset', agentName: 'Jacky'})
  assert.deepEqual(jackyRes, {text: 'OK dari Gemini', provider: 'gemini', model: 'gemini-2.5-pro'})
  assert.deepEqual(attempts, ['codex:Marco', 'gemini:Marco:gemini-2.5-flash', 'gemini:Jacky:gemini-2.5-pro'])

  // Cancellation aborts immediately without trying fallback
  const ac = new AbortController()
  ac.abort('cancelled')
  await assert.rejects(() => router.generate({prompt: 'Batal', agentName: 'Marco', signal: ac.signal}), /dibatalkan/)

  const status = router.status()
  assert.deepEqual(status.active, ['codex', 'gemini'])
  assert.equal(status.agents.Jacky.provider, 'gemini')
  assert.equal(status.agents.Jacky.model, 'gemini-2.5-pro')
  assert.equal(status.agents.Marco.provider, 'codex')
})
