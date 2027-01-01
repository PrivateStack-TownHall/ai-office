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
