import {TELEGRAM_TIMEOUT_MS} from '../constants/config.js'
import {postJson} from './apiClient.js'

export async function telegramRequest(action, revision, extra = {}) {
  const {ok, data} = await postJson('/telegram', {action, revision, ...extra}, TELEGRAM_TIMEOUT_MS)
  if (!ok) throw new Error(data.error || 'Telegram belum tersedia.')
  return data
}
