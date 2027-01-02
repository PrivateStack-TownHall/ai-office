import {AGENT_DEFS} from '../constants/agents.js'
import {OFFLINE_EXAMPLES} from '../constants/config.js'
import {dialogueFor, workPoseFor} from './dialogue.js'

export function groupExample(task, part) {
  if (part === task) {
    return 'Contoh review Vincent\n\n' +
      task.parts.map(p => AGENT_DEFS[p.agent].name + ' — ' + p.answer.split('\n')[0]).join('\n') +
      '\n\nPeriksa kesesuaian tiap usulan dengan kebutuhan pengguna sebelum melanjutkan.'
  }
  return OFFLINE_EXAMPLES[part.agent]
}

export function moveGroup(members, returning, time, walk) {
  let arrived = true
  for (const member of members) {
    const route = returning ? member.back : member.route
    const speech = returning ? '' : dialogueFor(member.agent.name, 'walking')
    if (!walk(member.agent, route, time, speech)) arrived = false
  }
  return arrived
}

export function animateGroupStep(ctx) {
  const {job, renderAgent, walk, advance, runParallel, recordLog, emit, finish} = ctx
  const {task, members, elapsed: t} = job
  const manager = members[0].agent
  switch (job.step) {
    case 'gather':
      if (moveGroup(members, false, t, walk)) advance('brief', 'Delegasi', 'Vincent membagi tugas sesuai peran.')
      break
    case 'brief':
      for (const m of members) {
        if (m.agent === manager) renderAgent(manager, ...m.seat, 'talk', t, dialogueFor(manager.name, 'talking'))
        else {
          const surprised = t < 450
          const activity = surprised ? 'surprised' : 'thinking'
          renderAgent(m.agent, ...m.seat, surprised ? 'surprised' : 'thinking', t, dialogueFor(m.agent.name, activity))
        }
      }
      if (t >= 1800) {
        for (const p of task.parts) p.submitted = true
        advance('depart', 'Bekerja', 'Tim mulai bekerja secara paralel.')
        for (const p of task.parts) runParallel(job, p)
      }
      break
    case 'depart':
      renderAgent(manager, ...members[0].seat, 'idledown', t)
      if (moveGroup(members.slice(1), true, t, walk)) advance('work', 'Bekerja', 'Vincent menunggu laporan tim.')
      break
    case 'work':
      renderAgent(manager, ...members[0].seat, 'idledown', t)
      for (const m of members.slice(1)) {
        const {part, agent} = m
        if (part.error) {
          renderAgent(agent, agent.x, agent.y, 'error', t, dialogueFor(agent.name, 'error'))
        } else if (part.delivered) {
          renderAgent(agent, ...m.seat, 'done', t, dialogueFor(agent.name, 'success'))
        } else if (!part.answer || t < 1700) {
          const thinking = t < 850
          const activity = thinking ? 'thinking' : 'working'
          const pose = thinking ? 'thinking' : workPoseFor(agent.name)
          renderAgent(agent, agent.x, agent.y, pose, t, dialogueFor(agent.name, activity))
        } else {
          if (m.started === undefined) m.started = t
          agent.button?.classList.add('carrying')
          if (walk(agent, m.route, t - m.started)) {
            agent.button?.classList.remove('carrying')
            part.delivered = true
            recordLog(task, 'Vincent menerima laporan ' + agent.name + '.')
            emit()
          }
        }
      }
      if (task.parts.every(p => p.delivered || p.error)) {
        if (task.parts.some(p => p.error)) {
          task.error = 'Sebagian laporan gagal. Laporan yang diterima dapat dibuka di bawah.'
          advance('failed', 'Gagal', task.error)
          job.step = 'failed'
          job.elapsed = 0
          return
        }
        task.reviewStarted = true
        task.submitted = true
        advance('review', 'Review', 'Semua laporan diterima. Vincent meninjau hasil tim.')
        runParallel(job, task)
      }
      break
    case 'failed':
      renderAgent(manager, ...members[0].seat, 'error', t, dialogueFor(manager.name, 'error'))
      for (const member of members.slice(1)) {
        if (member.part.error) {
          renderAgent(member.agent, ...member.seat, 'error', t, dialogueFor(member.agent.name, 'error'))
        }
      }
      if (t >= 1000) finish()
      break
    case 'review':
      renderAgent(manager, ...members[0].seat, 'review', t, dialogueFor(manager.name, 'working'))
      for (const m of members.slice(1)) renderAgent(m.agent, ...m.seat, 'done', t, dialogueFor(m.agent.name, 'success'))
      if (task.error) {
        advance('failed', 'Gagal', task.error)
        job.step = 'failed'
        job.elapsed = 0
      } else if (task.answer && t >= 1600) {
        task.result = task.answer
        delete task.answer
        advance('home', 'Selesai', 'Vincent menyelesaikan review tim.')
      }
      break
    case 'home':
      if (t < 850) renderAgent(manager, ...members[0].seat, 'done', t, dialogueFor(manager.name, 'success'))
      else if (moveGroup(members, true, t - 850, walk)) finish()
      break
  }
}

export function animateManagedGroupStep(ctx) {
  const {job, renderAgent, walk, emit, finish} = ctx
  const {task, members, elapsed: t} = job
  const lead = members[0]
  const specialists = members.slice(1)
  const doneNow = Boolean(task.result || task.error || task.phase === 'Dibatalkan')
  // Let the team finish gathering even when a backend response arrives immediately.
  if (doneNow && !['gather', 'brief'].includes(job.step)) {
    if (job.step !== 'home') {
      job.step = 'home'
      job.elapsed = 0
      for (const member of members) member.agent.button?.classList.remove('carrying')
      emit()
    }
    const failed = Boolean(task.error || task.phase === 'Dibatalkan')
    if (job.elapsed < 1000) {
      renderAgent(lead.agent, ...lead.seat, failed ? 'error' : 'done', t,
        dialogueFor(lead.agent.name, failed ? 'error' : 'success'))
    } else if (moveGroup(members, true, job.elapsed - 1000, walk)) finish()
    return
  }
  if (job.step === 'gather') {
    if (moveGroup(members, false, t, walk)) {
      job.step = 'brief'
      job.elapsed = 0
    }
    return
  }
  if (job.step === 'brief') {
    renderAgent(lead.agent, ...lead.seat, task.telegram ? 'phone' : 'talk', t,
      dialogueFor(lead.agent.name, task.telegram ? 'phone' : 'talking'))
    for (const member of specialists) {
      const surprised = t < 450
      const activity = surprised ? 'surprised' : 'thinking'
      renderAgent(member.agent, ...member.seat, surprised ? 'surprised' : 'thinking', t,
        dialogueFor(member.agent.name, activity))
    }
    if (t >= 1800) {
      job.step = 'depart'
      job.elapsed = 0
    }
    return
  }
  if (job.step === 'depart') {
    renderAgent(lead.agent, ...lead.seat, 'idledown', t)
    if (moveGroup(specialists, true, t, walk)) {
      job.step = 'work'
      job.elapsed = 0
    }
    return
  }
  const reviewing = task.phase === 'Review'
  renderAgent(lead.agent, ...lead.seat, reviewing ? 'review' : 'idledown', t,
    reviewing ? dialogueFor(lead.agent.name, 'working') : dialogueFor(lead.agent.name, 'idle'))
  for (const m of specialists) {
    const {part, agent} = m
    if (part.delivered) {
      m.start ??= t
      const done = walk(agent, m.route, t - m.start)
      agent.button?.classList.toggle('carrying', !done)
      if (done) renderAgent(agent, ...m.seat, 'done', t, dialogueFor(agent.name, 'success'))
    } else if (part.error) {
      renderAgent(agent, agent.x, agent.y, 'error', t, dialogueFor(agent.name, 'error'))
    } else if (!part.submitted) {
      renderAgent(agent, agent.x, agent.y, 'thinking', t, dialogueFor(agent.name, 'thinking'))
    } else {
      renderAgent(agent, agent.x, agent.y, workPoseFor(agent.name), t, dialogueFor(agent.name, 'working'))
    }
  }
}

export const animateTelegramStep = animateManagedGroupStep
