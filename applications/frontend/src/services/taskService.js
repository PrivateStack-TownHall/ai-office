import {AGENT_DEFS} from '../constants/agents.js'
import {REQUEST_TIMEOUT_MS} from '../constants/config.js'
import {postJson} from './apiClient.js'

export async function requestTask(task, action, extra = {}) {
  const {ok, data} = await postJson('/tasks', {
    action,
    id: task.id,
    name: AGENT_DEFS[task.agent].name,
    text: task.text,
    source: action === 'start' ? task.source : undefined,
    ...extra
  }, REQUEST_TIMEOUT_MS)
  if (!ok && !data.error) throw new Error('Server tidak tersedia')
  return data
}

export async function fetchHealth() {
  const response = await fetch('/health', {signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)})
  if (!response.ok) throw new Error('Health check gagal')
  return response.json()
}

export async function fetchBackendTasks(since) {
  const url = since ? '/api/tasks?since=' + encodeURIComponent(since) : '/api/tasks'
  const response = await fetch(url, {signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)})
  if (!response.ok) throw new Error('Gagal memuat daftar tugas')
  return response.json()
}

export async function createBackendTask({text, selectedIndices, source}) {
  const {ok, data} = await postJson('/api/tasks', {text, selectedIndices, source}, REQUEST_TIMEOUT_MS)
  if (!ok) return {error: data.error || 'Gagal mengirim tugas ke server.'}
  return {ok: true, ...data}
}

export async function cancelBackendTask(id) {
  const {ok, data} = await postJson('/api/tasks/' + encodeURIComponent(id) + '/cancel', {}, REQUEST_TIMEOUT_MS)
  if (!ok && !data.error) throw new Error('Gagal membatalkan tugas')
  return data
}

export async function markBackendTaskRead(id) {
  const {ok, data} = await postJson('/api/tasks/' + encodeURIComponent(id) + '/read', {}, REQUEST_TIMEOUT_MS)
  if (!ok && !data.error) throw new Error('Gagal menandai tugas sudah dibaca')
  return data
}
