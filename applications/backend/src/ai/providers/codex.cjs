const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {spawn: defaultSpawn} = require('node:child_process')

function summarizeErrorText(text) {
  return String(text || '')
    .replace(/\b\d+:[\w-]{20,}\b/g, '[redacted-token]')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/\b(?:sk|AIza)[\w-]{10,}\b/g, '[redacted-key]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 300)
}

function createCodexProvider({cli, args, env, model = '', spawn = defaultSpawn, logger = console}) {
  const defaultModel = model || 'codex-cli'

  function generate({prompt, agentName, model: modelOverride, signal}) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        return reject(Object.assign(new Error('Tugas dibatalkan.'), {cancelled: true}))
      }
      const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-office-'))
      // The router uses codex-cli as a display label when the CLI selects its own model.
      const requestedModel = modelOverride || model
      const effectiveModel = requestedModel === 'codex-cli' ? '' : requestedModel
      const effectiveArgs = effectiveModel ? [...args.slice(0, -1), '-m', effectiveModel, args.at(-1)] : args
      let child
      try {
        child = spawn(cli, effectiveArgs, {cwd: directory, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe']})
      } catch (error) {
        fs.rmdir(directory, () => {})
        logger.error('Codex CLI spawn error (' + agentName + '): ' + (error?.code || error?.message || 'unknown'))
        return reject(new Error('Codex tidak dapat dimulai. Periksa instalasi dan coba lagi.'))
      }

      let output = ''
      let stderr = ''
      let settled = false
      let aborted = false
      let spawnError = ''

      const onAbort = () => {
        aborted = true
        child.kill()
      }
      signal?.addEventListener('abort', onAbort, {once: true})

      child.stdout.setEncoding('utf8')
      child.stdout.on('data', chunk => { output += chunk })
      if (child.stderr) {
        child.stderr.setEncoding('utf8')
        child.stderr.on('data', chunk => {
          if (stderr.length < 2000) stderr += chunk.slice(0, 2000 - stderr.length)
        })
      }
      child.stdin.on('error', () => {})
      child.stdin.end(prompt)

      child.on('error', error => {
        logger.error('Codex CLI spawn error (' + agentName + '): ' + (error?.code || error?.message || 'unknown'))
        spawnError = 'Codex CLI gagal dijalankan. Periksa instalasinya.'
      })

      child.on('close', code => {
        signal?.removeEventListener('abort', onAbort)
        fs.rmdir(directory, () => {})
        if (settled) return
        settled = true
        if (aborted) {
          const reason = signal?.reason
          if (reason === 'timeout') return reject(Object.assign(new Error('Waktu tunggu AI habis. Coba lagi.'), {timeout: true}))
          return reject(Object.assign(new Error('Tugas dibatalkan.'), {cancelled: true}))
        }
        if (spawnError) return reject(new Error(spawnError))
        if (code === 0 && output.trim()) {
          return resolve({text: output.trim(), provider: 'codex', model: effectiveModel || defaultModel})
        }
        const detail = summarizeErrorText(stderr)
        logger.error('Codex CLI gagal (' + agentName + ', exit=' + code + ')' + (detail ? ': ' + detail : ''))
        reject(new Error('Codex gagal menjawab. Periksa koneksi dan sesi login Codex, lalu coba lagi.'))
      })
    })
  }

  return {
    name: 'codex',
    defaultModel,
    enabled: true,
    generate
  }
}

module.exports = {createCodexProvider, summarizeErrorText}
