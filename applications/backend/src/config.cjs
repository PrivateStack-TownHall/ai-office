const fs = require('node:fs')
const path = require('node:path')
const {parseEnv} = require('node:util')

function loadConfig(overrides = {}) {
  const backendRoot = path.resolve(__dirname, '..')
  const envFile = path.join(backendRoot, '.env')
  const settings = fs.existsSync(envFile) ? parseEnv(fs.readFileSync(envFile, 'utf8')) : {}
  const envOr = key => (process.env[key] ?? settings[key] ?? '').trim()

  const host = '127.0.0.1'
  const port = 42817
  const origin = 'http://' + host + ':' + port
  const distDir = path.resolve(backendRoot, '../frontend/dist')
  const pagePath = path.join(distDir, 'index.html')
  const bootstrapToken = envOr('TELEGRAM_BOT_TOKEN')

  // Codex processes only need their own login and runtime environment.
  const {
    TELEGRAM_BOT_TOKEN: _omitTg,
    GEMINI_API_KEY: _omitGemini,
    OPENAI_API_KEY: _omitOpenAI,
    ...agentEnv
  } = process.env

  const defaultBinary = path.join(process.env.APPDATA || '', 'npm', 'node_modules', '@openai',
    'codex', 'node_modules', '@openai', 'codex-win32-x64', 'vendor',
    'x86_64-pc-windows-msvc', 'bin', 'codex.exe')
  const codexCli = envOr('CODEX_EXECUTABLE') || (fs.existsSync(defaultBinary) ? defaultBinary : 'codex.exe')
  const codexArgs = [
    'exec', '--ignore-user-config', '--no-subagents', '--ephemeral',
    '--skip-git-repo-check', '--sandbox', 'read-only', '--color', 'never',
    '--disable', 'shell_tool', '--disable', 'apps', '--disable', 'plugins',
    '--disable', 'unified_exec', '--disable', 'shell_snapshot',
    '-c', 'web_search="disabled"', '-'
  ]

  const ai = {
    codexEnabled: envOr('CODEX_ENABLED').toLowerCase() !== 'false',
    codexModel: envOr('CODEX_MODEL'),
    geminiAuth: envOr('GEMINI_AUTH').toLowerCase(),
    geminiExecutable: envOr('GEMINI_EXECUTABLE') || 'agy.exe',
    geminiOAuthModel: envOr('GEMINI_OAUTH_MODEL') || 'gemini-4-neon-low',
    geminiApiKey: envOr('GEMINI_API_KEY'),
    geminiModel: envOr('GEMINI_MODEL') || 'gemini-2.5-flash',
    geminiBaseUrl: envOr('GEMINI_BASE_URL') || 'https://generativelanguage.googleapis.com/v1beta',
    openaiApiKey: envOr('OPENAI_API_KEY'),
    openaiBaseUrl: envOr('OPENAI_BASE_URL'),
    openaiModel: envOr('OPENAI_MODEL') || 'gpt-4o-mini',
    fallbackOrder: (envOr('AI_FALLBACK_ORDER') || 'codex,gemini,openai-compatible')
      .split(',')
      .map(item => item.trim().toLowerCase())
      .filter(Boolean),
    agentSpecs: {
      Vincent: envOr('AI_AGENT_VINCENT'),
      Jacky: envOr('AI_AGENT_JACKY'),
      Clara: envOr('AI_AGENT_CLARA') || envOr('AI_AGENT_CLARISA'),
      Marco: envOr('AI_AGENT_MARCO'),
      Nancy: envOr('AI_AGENT_NANCY') || envOr('AI_AGENT_LETICIA')
    }
  }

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
    ai,
    maxParallel: 4,
    maxQueue: 12,
    jobTimeoutMs: 120000,
    jobRetentionMs: 3600000,
    maxBodyBytes: 150000,
    ...overrides
  }
}

module.exports = {loadConfig}
