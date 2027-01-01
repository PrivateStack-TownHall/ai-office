import {AGENT_DEFS} from '../constants/agents.js'

export function partStatus(part) {
  if (part.error) return 'Gagal'
  if (part.delivered) return 'Diterima'
  if (part.answer) return 'Mengantar'
  if (part.submitted) return 'Bekerja'
  return 'Menunggu'
}

export function isFinishedPhase(phase) {
  return phase === 'Selesai' || phase === 'Dibatalkan' || phase === 'Gagal'
}

export function getAgentStatus(agentIndex, {activeTask, activeStep, tasks, breakStatus}) {
  const agent = AGENT_DEFS[agentIndex]
  const isManager = agentIndex === 0
  const busy = Boolean(activeTask && (
    isManager ||
    activeTask.agent === agentIndex ||
    activeTask.parts?.some(p => p.agent === agentIndex)
  ))
  const waiting = tasks.some(t => t.phase === 'Antrean' && (
    t.agent === agentIndex || t.parts?.some(p => p.agent === agentIndex)
  ))
  let label = waiting ? 'Antrean' : breakStatus || 'Siap'
  if (busy) {
    label = activeTask.phase
    if (isManager && !activeTask.direct && ['Bekerja', 'Mengantar'].includes(label)) label = 'Menunggu'
    if (!isManager && label === 'Delegasi') label = 'Menunggu'
    if (activeTask.parts && !isManager) {
      const part = activeTask.parts.find(p => p.agent === agentIndex)
      if (part) label = partStatus(part)
    }
    if (activeStep === 'home') label = isManager ? 'Siap' : 'Kembali'
  }
  return {agent, busy, waiting, reported: label === 'Diterima', onBreak: Boolean(breakStatus && !busy && !waiting), label}
}

export function recordLog(task, text) {
  task.log.push(text)
  task.times ??= []
  task.times[task.log.length - 1] = Date.now()
}

export function getUnreadTasks(tasks) {
  return tasks.filter(task => task.result && !task.read)
}

export function getTimelineEvents(tasks) {
  const events = tasks.flatMap(task =>
    task.log.map((text, i) => ({text, task, time: task.times?.[i]})).reverse()
  )
  events.sort((a, b) => (b.time || 0) - (a.time || 0))
  return events
}

export function getLatestMessage(tasks, activeTask, paused, idleMessage) {
  if (paused) return 'Animasi dijeda'
  const pending = tasks.some(task => task.phase === 'Antrean')
  if (!activeTask && pending) return 'Agen kembali ke meja untuk menerima tugas.'
  if (activeTask) return activeTask.log.at(-1)
  const lastEvent = tasks
    .map(task => ({text: task.log.at(-1), time: task.times?.at(-1) || 0}))
    .reduce((last, ev) => ev.time > 0 && ev.time >= last.time ? ev : last, {text: idleMessage, time: 0})
  if (!lastEvent.time && tasks.length) return tasks[0].log.at(-1)
  return lastEvent.text
}

export function getResultTitle(task, isLive) {
  if (task.error) return 'Kendala'
  const name = AGENT_DEFS[task.agent]?.name || 'Vincent'
  if (!isLive) return 'Contoh offline · ' + name
  return task.parts?.length ? 'Review Vincent' : 'Hasil dari ' + name
}
