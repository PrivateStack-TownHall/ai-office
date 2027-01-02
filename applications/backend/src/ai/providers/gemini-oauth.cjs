const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {execFile} = require('node:child_process')
const {promisify} = require('node:util')

const run = promisify(execFile)

function createGeminiOAuthProvider({cli, model, env, logger = console}) {
  async function generate({prompt, model: override, signal, agentName}) {
    const chosenModel = override || model
    const cwd = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'ai-office-gemini-'))
    try {
      // Use the Google session managed by Antigravity. The prompt goes through stdin.
      const args = [
        '--print=', '--input-format', 'stream-json', '--output-format', 'stream-json',
        '--model', chosenModel, '--disable-slash-commands', '--print-timeout', '110s'
      ]
      const execution = run(cli, args, {cwd, env, signal, windowsHide: true, maxBuffer: 4 * 1024 * 1024})
      execution.child.stdin?.on('error', () => {})
      execution.child.stdin?.end(JSON.stringify({event: 'user', message: {content: prompt}}) + '\n')
      const {stdout} = await execution
      const events = stdout.split('\n').filter(line => line.trim()).map(line => JSON.parse(line))
      const result = events.findLast(event => event.event === 'result')?.result
      if (result?.status !== 'SUCCESS' || !result.response?.trim()) throw new Error('Empty response')
      return {text: result.response.trim(), provider: 'gemini', model: chosenModel}
    } catch (error) {
      if (signal?.aborted) {
        if (signal.reason === 'timeout') throw new Error('Waktu tunggu Gemini habis. Coba lagi.')
        throw Object.assign(new Error('Tugas dibatalkan.'), {cancelled: true})
      }
      logger.error('Gemini OAuth gagal (' + agentName + '): ' + (error.code || error.name))
      throw new Error('Gemini gagal menjawab. Periksa sesi Google di Antigravity dan kuota Gemini.')
    } finally {
      await fs.promises.rmdir(cwd).catch(() => {})
    }
  }

  return {name: 'gemini', defaultModel: model, enabled: true, generate}
}

module.exports = {createGeminiOAuthProvider}
