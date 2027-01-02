const {summarizeErrorText} = require('./codex.cjs')

function createGeminiProvider({apiKey = '', model = 'gemini-2.5-flash', baseUrl = 'https://generativelanguage.googleapis.com/v1beta', fetchFn = fetch, logger = console}) {
  const defaultModel = model || 'gemini-2.5-flash'
  const cleanBase = baseUrl.replace(/\/+$/, '')

  async function generate({prompt, agentName, model: modelOverride, signal}) {
    if (!apiKey) throw new Error('GEMINI_API_KEY belum diisi.')
    const chosenModel = modelOverride || defaultModel
    const endpoint = cleanBase + '/models/' + encodeURIComponent(chosenModel) + ':generateContent'
    let response
    try {
      response = await fetchFn(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{role: 'user', parts: [{text: prompt}]}]
        }),
        signal
      })
    } catch (error) {
      if (signal?.aborted) {
        if (signal.reason === 'timeout') throw Object.assign(new Error('Waktu tunggu Gemini habis. Coba lagi.'), {timeout: true})
        throw Object.assign(new Error('Tugas dibatalkan.'), {cancelled: true})
      }
      logger.error('Gemini request error (' + agentName + '): ' + summarizeErrorText(error?.message || error))
      throw new Error('Koneksi ke Gemini gagal. Periksa internet dan konfigurasi API.')
    }

    let data
    try {
      data = await response.json()
    } catch {
      data = null
    }
    if (!response.ok) {
      const detail = summarizeErrorText(data?.error?.message || ('HTTP ' + response.status))
      logger.error('Gemini API gagal (' + agentName + ', status=' + response.status + '): ' + detail)
      throw new Error('Gemini gagal menjawab (' + response.status + ').')
    }
    const parts = data?.candidates?.[0]?.content?.parts || []
    const text = parts.map(part => part?.text || '').join('').trim()
    if (!text) {
      logger.error('Gemini mengembalikan jawaban kosong (' + agentName + ').')
      throw new Error('Gemini mengembalikan jawaban kosong.')
    }
    return {text, provider: 'gemini', model: chosenModel}
  }

  return {
    name: 'gemini',
    defaultModel,
    enabled: Boolean(apiKey),
    generate
  }
}

module.exports = {createGeminiProvider}
