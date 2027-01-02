const {summarizeErrorText} = require('./codex.cjs')

function createOpenAICompatibleProvider({
  apiKey = '',
  model = 'gpt-4o-mini',
  baseUrl = '',
  fetchFn = fetch,
  logger = console
}) {
  const defaultModel = model || 'gpt-4o-mini'
  const effectiveBase = (baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '')
  const enabled = Boolean(apiKey || baseUrl)

  async function generate({prompt, agentName, model: modelOverride, signal}) {
    if (!enabled) throw new Error('Provider OpenAI-compatible belum dikonfigurasi.')
    const chosenModel = modelOverride || defaultModel
    const endpoint = effectiveBase + '/chat/completions'
    const headers = {'Content-Type': 'application/json'}
    if (apiKey) headers.Authorization = 'Bearer ' + apiKey

    let response
    try {
      response = await fetchFn(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: chosenModel,
          messages: [{role: 'user', content: prompt}]
        }),
        signal
      })
    } catch (error) {
      if (signal?.aborted) {
        if (signal.reason === 'timeout') throw Object.assign(new Error('Waktu tunggu AI habis. Coba lagi.'), {timeout: true})
        throw Object.assign(new Error('Tugas dibatalkan.'), {cancelled: true})
      }
      logger.error('OpenAI-compatible request error (' + agentName + '): ' + summarizeErrorText(error?.message || error))
      throw new Error('Koneksi ke endpoint OpenAI-compatible gagal.')
    }

    let data
    try {
      data = await response.json()
    } catch {
      data = null
    }
    if (!response.ok) {
      const detail = summarizeErrorText(data?.error?.message || ('HTTP ' + response.status))
      logger.error('OpenAI-compatible API gagal (' + agentName + ', status=' + response.status + '): ' + detail)
      throw new Error('Endpoint OpenAI-compatible gagal menjawab (' + response.status + ').')
    }
    const content = data?.choices?.[0]?.message?.content
    const text = Array.isArray(content)
      ? content.map(part => part?.text || '').join('').trim()
      : String(content || '').trim()
    if (!text) {
      logger.error('OpenAI-compatible mengembalikan jawaban kosong (' + agentName + ').')
      throw new Error('Endpoint OpenAI-compatible mengembalikan jawaban kosong.')
    }
    return {text, provider: 'openai-compatible', model: chosenModel}
  }

  return {
    name: 'openai-compatible',
    defaultModel,
    enabled,
    generate
  }
}

module.exports = {createOpenAICompatibleProvider}
