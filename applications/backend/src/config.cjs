const fs = require('node:fs')
const path = require('node:path')
const {parseEnv} = require('node:util')

function loadConfig(overrides = {}) {
  const backendRoot = path.resolve(__dirname, '..')
  const envFile = path.join(backendRoot, '.env')
  const settings = fs.existsSync(envFile) ? parseEnv(fs.readFileSync(envFile, 'utf8')) : {}
  const host = '127.0.0.1'
  const port = 42817
  const origin = 'http://' + host + ':' + port
  const distDir = path.resolve(backendRoot, '../frontend/dist')
  const pagePath = path.join(distDir, 'index.html')
  const bootstrapToken = process.env.TELEGRAM_BOT_TOKEN || settings.TELEGRAM_BOT_TOKEN || ''
  // Codex processes only need their own login and runtime environment.
  const {TELEGRAM_BOT_TOKEN: omittedBotToken, ...agentEnv} = process.env
  const defaultBinary = path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@openai',
    'codex', 'node_modules', '@openai', 'codex-win32-x64', 'vendor',
    'x86_64-pc-windows-msvc', 'bin', 'codex.exe')
  const codexCli = process.env.CODEX_EXECUTABLE || settings.CODEX_EXECUTABLE ||
    (fs.existsSync(defaultBinary) ? defaultBinary : 'codex.exe')
  const codexArgs = [
    'exec', '--ignore-user-config', '--no-subagents', '--ephemeral',
    '--skip-git-repo-check', '--sandbox', 'read-only', '--color', 'never',
    '--disable', 'shell_tool', '--disable', 'apps', '--disable', 'plugins',
    '--disable', 'unified_exec', '--disable', 'shell_snapshot',
    '-c', 'web_search="disabled"', '-'
  ]

  return {
    backendRoot,
    envFile,
    settings,
    host,
    port,
    origin,
    distDir,
    pagePath,
    bootstrapToken,
    agentEnv,
    codexCli,
    codexArgs,
    maxParallel: 4,
    maxQueue: 12,
    jobTimeoutMs: 120000,
    jobRetentionMs: 3600000,
    maxBodyBytes: 150000,
    ...overrides
  }
}

module.exports = {loadConfig}
