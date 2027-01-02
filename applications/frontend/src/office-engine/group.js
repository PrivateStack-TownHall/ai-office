import {AGENT_DEFS} from '../constants/agents.js'
import {OFFLINE_EXAMPLES} from '../constants/config.js'
import {briefingPose} from './paths.js'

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
    if (!walk(member.agent, route, time)) arrived = false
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
        if (m.agent === manager) renderAgent(manager, ...m.seat, 'talk', t, 'Kerja tim!')
        else renderAgent(m.agent, ...m.seat, briefingPose(m.agent.name), t)
      }
      if (t >= 1250) {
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
          renderAgent(agent, agent.x, agent.y, 'idledown', t, 'Kendala')
        } else if (part.delivered) {
          renderAgent(agent, ...m.seat, 'idleup', t)
        } else if (!part.answer || t < 1700) {
          const actions = {Jacky: 'Riset…', Clarisa: 'Desain…', Marco: 'Pengembangan…', Leticia: 'Pemeriksaan…'}
          const speech = task.parts.filter(p => !p.delivered && !p.error).indexOf(part) < 2 ? actions[agent.name] : ''
          renderAgent(agent, agent.x, agent.y, 'work', t, speech)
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
          finish()
          return
        }
        task.reviewStarted = true
        task.submitted = true
        advance('review', 'Review', 'Semua laporan diterima. Vincent meninjau hasil tim.')
        runParallel(job, task)
      }
      break
    case 'review':
      renderAgent(manager, ...members[0].seat, 'work', t, 'Review…')
      for (const m of members.slice(1)) renderAgent(m.agent, ...m.seat, 'idleup', t)
      if (task.error) {
        advance('failed', 'Gagal', task.error)
        finish()
      } else if (task.answer && t >= 1600) {
        task.result = task.answer
        delete task.answer
        advance('home', 'Selesai', 'Vincent menyelesaikan review tim.')
      }
      break
    case 'home':
      if (t < 850) renderAgent(manager, ...members[0].seat, 'done', t, 'Selesai!')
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
  if (doneNow) {
    if (job.step !== 'home') {
      job.step = 'home'
      job.elapsed = 0
      for (const member of members) member.agent.button?.classList.remove('carrying')
      emit()
    }
    const failed = Boolean(task.error || task.phase === 'Dibatalkan')
    if (job.elapsed < 1000) {
      renderAgent(lead.agent, ...lead.seat, failed ? 'idledown' : 'done', t, failed ? 'Kendala' : 'Selesai!')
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
    renderAgent(lead.agent, ...lead.seat, 'talk', t, task.telegram ? 'Dari Telegram!' : 'Kerja tim!')
    for (const member of specialists) renderAgent(member.agent, ...member.seat, briefingPose(member.agent.name), t)
    if (t > 1000) {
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
  renderAgent(lead.agent, ...lead.seat, reviewing ? 'work' : 'idledown', t, reviewing ? 'Review…' : '')
  for (const m of specialists) {
    const {part, agent} = m
    if (part.delivered) {
      m.start ??= t
      const done = walk(agent, m.route, t - m.start)
      agent.button?.classList.toggle('carrying', !done)
      if (done) renderAgent(agent, ...m.seat, 'idleup', t)
    } else if (part.error) {
      renderAgent(agent, agent.x, agent.y, 'idledown', t, 'Kendala')
    } else if (!part.submitted) {
      renderAgent(agent, agent.x, agent.y, 'idledown', t, 'Menunggu…')
    } else {
      renderAgent(agent, agent.x, agent.y, 'work', t, 'Bekerja…')
    }
  }
}

export const animateTelegramStep = animateManagedGroupStep
