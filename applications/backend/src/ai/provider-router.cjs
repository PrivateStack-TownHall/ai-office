const Agents = require('../../../shared/agents.js')

function parseProviderSpec(spec) {
  const raw = String(spec || '').trim()
  if (!raw) return null
  const idx = raw.indexOf(':')
  if (idx === -1) return {provider: raw.toLowerCase(), model: ''}
  return {
    provider: raw.slice(0, idx).trim().toLowerCase(),
    model: raw.slice(idx + 1).trim()
  }
}

function createProviderRouter({providers, fallbackOrder = ['codex', 'gemini', 'openai-compatible'], agentSpecs = {}, logger = console}) {
  const providerMap = new Map()
  for (const p of providers) providerMap.set(p.name, p)

  const normalizedOrder = fallbackOrder
    .map(name => String(name || '').trim().toLowerCase())
    .filter(name => providerMap.has(name))

  function resolveCandidates(agentName) {
    const candidates = []
    const seen = new Set()
    const addCandidate = (providerName, model = '') => {
      const adapter = providerMap.get(providerName)
      if (!adapter || !adapter.enabled) return
      const key = providerName + ':' + (model || adapter.defaultModel)
      if (seen.has(key)) return
      seen.add(key)
      candidates.push({adapter, model: model || adapter.defaultModel})
    }

    const parsed = parseProviderSpec(agentSpecs[agentName])
    if (parsed) addCandidate(parsed.provider, parsed.model)
    for (const name of normalizedOrder) addCandidate(name)
    for (const adapter of providers) addCandidate(adapter.name)
    return candidates
  }

  async function generate({prompt, agentName, signal, timeoutMs = 120000}) {
    const candidates = resolveCandidates(agentName)
    if (!candidates.length) {
      throw new Error('Tidak ada provider AI aktif. Periksa konfigurasi .env.')
    }
    let lastError = null
    let firstFailedProvider = null

    for (const {adapter, model} of candidates) {
      if (signal?.aborted) {
        throw Object.assign(new Error('Tugas dibatalkan.'), {cancelled: true})
      }
      const attemptController = new AbortController()
      const onParentAbort = () => attemptController.abort(signal.reason || 'cancelled')
      signal?.addEventListener('abort', onParentAbort, {once: true})
      const timer = setTimeout(() => attemptController.abort('timeout'), timeoutMs)

      try {
        const result = await adapter.generate({
          prompt,
          agentName,
          model,
          signal: attemptController.signal
        })
        clearTimeout(timer)
        signal?.removeEventListener('abort', onParentAbort)
        return firstFailedProvider
          ? {...result, fallbackFrom: firstFailedProvider}
          : result
      } catch (error) {
        clearTimeout(timer)
        signal?.removeEventListener('abort', onParentAbort)
        if (error?.cancelled || signal?.aborted) {
          throw Object.assign(new Error('Tugas dibatalkan.'), {cancelled: true})
        }
        lastError = error
        if (!firstFailedProvider) firstFailedProvider = adapter.name
        if (candidates.length > 1) {
          logger.error('Provider ' + adapter.name + ' gagal untuk ' + agentName + '; mencoba fallback berikutnya.')
        }
      }
    }

    throw lastError || new Error('Semua provider AI gagal menjawab.')
  }

  function status() {
    const active = normalizedOrder.filter(name => providerMap.get(name)?.enabled)
    for (const p of providers) {
      if (p.enabled && !active.includes(p.name)) active.push(p.name)
    }
    const agents = {}
    for (const name of Agents.names) {
      const chain = resolveCandidates(name)
      agents[name] = chain.length
        ? {provider: chain[0].adapter.name, model: chain[0].model, fallbacks: chain.slice(1).map(c => c.adapter.name)}
        : {provider: 'none', model: '', fallbacks: []}
    }
    return {active, order: normalizedOrder, agents}
  }

  return {resolveCandidates, generate, status}
}

module.exports = {createProviderRouter, parseProviderSpec}
