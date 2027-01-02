const {randomUUID} = require('node:crypto')
const Agents = require('../../shared/agents.js')
const Handoff = require('../../shared/handoff.js')

const names = Agents.names

function formatProviderNote(job) {
  if (!job?.provider) return ''
  const label = job.model ? job.provider + ' · ' + job.model : job.provider
  return job.fallbackFrom ? ' (fallback dari ' + job.fallbackFrom + ' ke ' + label + ')' : ' (' + label + ')'
}

function createTaskOrchestrator({runner, store, onChange = () => {}}) {
  const tasks = []
  let revision = randomUUID()
  let working = false
  let stopped = false

  function notify() {
    revision = randomUUID()
    onChange(revision)
  }

  function record(task, phase, text) {
    if (phase) task.phase = phase
    task.log.push(text)
    task.times.push(Date.now())
    task.updatedAt = Date.now()
    store.save(task)
    notify()
  }

  function allCompletedOutputs() {
    return tasks.flatMap(Handoff.outputs)
  }

  async function init() {
    const loaded = await store.loadInitial()
    tasks.length = 0
    for (const item of loaded) {
      if (item.channel === 'web' || !item.telegram) {
        if (['Delegasi', 'Bekerja', 'Mengantar', 'Review'].includes(item.phase)) {
          item.phase = 'Antrean'
          item.log.push('Server dimulai ulang.')
          item.times.push(Date.now())
          store.save(item)
        }
        tasks.push(item)
      }
    }
    notify()
    void drain()
  }

  function createWebTask({text, selectedIndices = [], source}) {
    const trimmed = String(text || '').trim()
    if (!trimmed || trimmed.length > 500) {
      return {status: 400, error: 'Deskripsi tugas harus 1 sampai 500 karakter.'}
    }
    if (source && typeof source === 'object') source = {...source, author: Agents.currentName(source.author)}
    const cleanSelected = Array.isArray(selectedIndices)
      ? [...new Set(selectedIndices.filter(i => Number.isInteger(i) && i >= 1 && i < names.length))]
      : []

    if (source !== undefined && (!source || !Agents.isValidAgent(source.author) ||
        typeof source.taskId !== 'string' || typeof source.brief !== 'string' ||
        typeof source.result !== 'string' || !source.result.trim())) {
      return {status: 400, error: 'Lampiran hasil tugas tidak lengkap.'}
    }

    const stages = Handoff.sequence(trimmed)
    const sourceReq = !stages ? Handoff.asksForSource(trimmed) : null
    const resolvedSource = source || (sourceReq ? Handoff.latestOutput(tasks, sourceReq.author) : undefined)
    if (sourceReq && !resolvedSource) {
      return {
        status: 400,
        error: 'Belum ada hasil ' + sourceReq.author + ' yang selesai. Selesaikan tugas ' + sourceReq.author + ' dahulu atau pilih hasil lain.'
      }
    }

    const direct = !cleanSelected.length && !resolvedSource && !stages && Handoff.directQuestion(trimmed)
    const team = direct
      ? [0]
      : stages
        ? [names.indexOf(stages.from)]
        : cleanSelected.length
          ? cleanSelected
          : sourceReq
            ? [names.indexOf(sourceReq.target)]
            : Agents.selectTeam(trimmed).map(n => names.indexOf(n))

    const now = Date.now()
    const task = {
      id: randomUUID(),
      channel: 'web',
      managed: true,
      agent: team.length > 1 ? 0 : team[0],
      text: stages ? stages.first : trimmed,
      phase: 'Antrean',
      direct,
      source: resolvedSource,
      log: [],
      times: [],
      read: false,
      createdAt: now,
      updatedAt: now
    }
    if (team.length > 1) {
      task.parts = team.map(agent => ({agent, id: randomUUID()}))
    }
    tasks.unshift(task)
    if (resolvedSource) {
      record(task, 'Antrean', 'Lampiran dari ' + resolvedSource.author + ' · ' + resolvedSource.brief)
    }
    record(task, 'Antrean', 'Vincent menerima tugas untuk ' + team.map(i => names[i]).join(', ') + '.')

    const created = [task]
    if (stages) {
      const targetIndex = names.indexOf(stages.to)
      const followUp = {
        id: randomUUID(),
        channel: 'web',
        managed: true,
        agent: targetIndex,
        text: stages.second,
        dependsOn: task.id,
        dependsAuthor: stages.from,
        phase: 'Antrean',
        direct: false,
        log: [],
        times: [],
        read: false,
        createdAt: now + 1,
        updatedAt: now + 1
      }
      tasks.unshift(followUp)
      record(followUp, 'Antrean', stages.to + ' menunggu hasil ' + stages.from + '.')
      created.push(followUp)
    }

    void drain()
    return {status: 201, task, created}
  }

  async function processTask(task) {
    if (task.phase === 'Dibatalkan') return
    if (task.dependsOn && !task.source) {
      const parent = tasks.find(t => t.id === task.dependsOn)
      const author = Agents.currentName(task.dependsAuthor) || 'Marco'
      task.source = Handoff.outputs(parent).find(report => report.author === author)
      if (!task.source) {
        task.error = 'Tugas lanjutan terhenti karena hasil ' + author + ' belum tersedia.'
        record(task, 'Gagal', task.error)
        return
      }
      record(task, 'Antrean', 'Vincent meneruskan hasil ' + author + ' kepada ' + names[task.agent] + '.')
    }

    if (task.direct) {
      record(task, 'Bekerja', 'Vincent menyiapkan jawaban.')
      const instant = Handoff.officeAnswer(task.text)
      if (instant) {
        task.result = instant
        task.provider = 'local'
        task.model = 'office-faq'
        record(task, 'Selesai', 'Vincent menjawab langsung.')
        return
      }
      const job = {id: task.id, name: 'Vincent', text: task.text, channel: 'web'}
      task.result = await runner.submit(job)
      if (task.phase === 'Dibatalkan') return
      task.provider = job.provider
      task.model = job.model
      record(task, 'Selesai', 'Vincent menjawab langsung' + formatProviderNote(job) + '.')
      return
    }

    // Single specialist on web: answers directly without Vincent review.
    if (!task.parts) {
      const agentName = names[task.agent]
      record(task, 'Delegasi', 'Vincent menyerahkan tugas kepada ' + agentName + '.')
      if (task.phase === 'Dibatalkan') return
      record(task, 'Bekerja', agentName + ' mulai mengerjakan tugas.')
      const job = {id: task.id, name: agentName, text: task.text, source: task.source, channel: 'web'}
      const answer = await runner.submit(job)
      if (task.phase === 'Dibatalkan') return
      task.result = answer
      task.provider = job.provider
      task.model = job.model
      record(task, 'Selesai', 'Vincent menerima hasil dari ' + agentName + formatProviderNote(job) + '.')
      return
    }

    // Multi-agent team on web (2-4 specialists in parallel + Vincent review).
    const teamNames = task.parts.map(p => names[p.agent])
    if (!task.parts.every(p => p.delivered)) {
      record(task, 'Delegasi', 'Tim berkumpul di depan papan delegasi.')
      for (const part of task.parts) {
        if (!part.delivered) part.submitted = true
      }
      record(task, 'Bekerja', 'Tim mulai bekerja secara paralel (' + teamNames.join(', ') + ').')
      await Promise.all(task.parts.map(async part => {
        if (part.delivered || part.error || task.phase === 'Dibatalkan') return
        const agentName = names[part.agent]
        const job = {
          id: part.id,
          name: agentName,
          text: task.text,
          source: task.source,
          team: teamNames,
          channel: 'web'
        }
        try {
          part.answer = await runner.submit(job)
          if (task.phase === 'Dibatalkan') return
          part.delivered = true
          part.provider = job.provider
          part.model = job.model
          record(task, 'Bekerja', 'Vincent menerima laporan ' + agentName + formatProviderNote(job) + '.')
        } catch (error) {
          if (task.phase === 'Dibatalkan') return
          part.error = error?.message || 'Gagal memproses tugas.'
          record(task, 'Bekerja', 'Laporan ' + agentName + ' gagal diproses.')
        }
      }))
    }

    if (task.phase === 'Dibatalkan') return
    if (task.parts.some(p => p.error)) {
      task.error = 'Sebagian laporan gagal. Laporan yang diterima dapat dibuka di bawah.'
      record(task, 'Gagal', task.error)
      return
    }

    task.reviewStarted = true
    record(task, 'Review', 'Semua laporan diterima. Vincent meninjau hasil tim.')
    const reports = task.parts.map(p => ({name: names[p.agent], result: p.answer}))
    const reviewJob = {id: task.id, name: 'Vincent', text: task.text, reports, channel: 'web'}
    const review = await runner.submit(reviewJob)
    if (task.phase === 'Dibatalkan') return
    task.result = review
    task.provider = reviewJob.provider
    task.model = reviewJob.model
    record(task, 'Selesai', 'Vincent menyelesaikan review tim' + formatProviderNote(reviewJob) + '.')
  }

  function findNextRunnable() {
    for (let i = tasks.length - 1; i >= 0; i--) {
      const task = tasks[i]
      if (task.phase !== 'Antrean') continue
      if (task.dependsOn && !task.source) {
        const parent = tasks.find(t => t.id === task.dependsOn)
        if (parent && !['Selesai', 'Gagal', 'Dibatalkan'].includes(parent.phase)) continue
      }
      return task
    }
    return null
  }

  async function drain() {
    if (working || stopped) return
    working = true
    try {
      let task
      while (!stopped && (task = findNextRunnable())) {
        try {
          await processTask(task)
        } catch (error) {
          if (task.phase !== 'Dibatalkan') {
            task.error = error?.message || 'Tugas gagal diproses. Periksa konfigurasi AI dan coba lagi.'
            record(task, 'Gagal', task.error)
          }
        }
      }
    } finally {
      working = false
    }
  }

  function cancelTask(id) {
    const task = tasks.find(t => t.id === id)
    if (!task) return {status: 404, error: 'Tugas tidak ditemukan.'}
    if (['Selesai', 'Dibatalkan', 'Gagal'].includes(task.phase)) {
      return {status: 200, task}
    }
    task.phase = 'Dibatalkan'
    if (task.parts) {
      for (const part of task.parts) runner.cancelById?.(part.id)
    }
    runner.cancelById?.(task.id)
    record(task, 'Dibatalkan', 'Tugas dibatalkan.')
    void drain()
    return {status: 200, task}
  }

  function markRead(id) {
    const task = tasks.find(t => t.id === id)
    if (!task) return {status: 404, error: 'Tugas tidak ditemukan.'}
    if (!task.read) {
      task.read = true
      task.updatedAt = Date.now()
      store.save(task)
      notify()
    }
    return {status: 200, task}
  }

  function listTasks() {
    return tasks
  }

  function status(previous) {
    return {
      revision,
      tasks: revision === previous ? undefined : tasks
    }
  }

  function stop() {
    stopped = true
  }

  return {init, createWebTask, cancelTask, markRead, listTasks, allCompletedOutputs, status, stop}
}

module.exports = {createTaskOrchestrator}
