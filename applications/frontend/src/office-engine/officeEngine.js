import Handoff from '../../../shared/handoff.js'
import {AGENT_DEFS, currentAgentName} from '../constants/agents.js'
import {GROUP_POLL_MS, IS_LIVE, OFFLINE_EXAMPLES, TASK_POLL_MS} from '../constants/config.js'
import {requestTask} from '../services/taskService.js'
import {recordLog} from '../utils/taskHelpers.js'
import {
  LOUNGE_PATHS,
  MEETING_PATHS,
  OFFICE_PATHS,
  PLAZA_PATHS,
  VISIT_PATHS,
  briefingPose,
  doorRoute,
  segmentTime
} from './paths.js'
import {animateGroupStep, animateManagedGroupStep, groupExample} from './group.js'
import {NPC_STATIONS, stationPose, stationRoute} from './npcStations.js'
import {loadAgentSprites} from './sprites.js'
import {dialogueFor, workPoseFor} from './dialogue.js'

const doorVisits = {
  outside: {doorX: 2.6, going: 'Keluar cari makan', away: 'Sedang makan', duration: 24000},
  toilet: {doorX: 97, going: 'Menuju WC', away: 'Di WC', duration: 10000}
}

function nextDoorDelay() {
  return 120000 + Math.random() * 180000
}

export function createOfficeEngine({getTasks, onEmit, onAvatarsReady, onLoadError}) {
  const agents = AGENT_DEFS.map(def => ({
    ...def,
    poses: null,
    avatar: '',
    frame: null,
    expressionFrame: null,
    breakStatus: '',
    button: null,
    canvas: null,
    expressionCanvas: null,
    pointer: null
  }))
  const manager = agents[0]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  let active = null
  let paused = false
  let ready = false
  let running = false
  let rafId = 0
  let last = 0
  let outing = null
  const npcViews = new Map()
  const npcClocks = {admin: 0, barista: 2400}
  let requestedStation = null
  let nextBreak = 3200
  let nextVisitor = 2
  let breakCount = 0
  let loadPromise = null
  let doorCountdown = nextDoorDelay()
  let nextDoor = Math.random() < 0.5 ? 'outside' : 'toilet'
  let bubble = null
  let speaker = ''
  let speakingTime = 0
  const lines = new Map()

  function emit() {
    onEmit({
      activeTask: active?.task || null,
      activeStep: active?.step || '',
      breakStatuses: agents.map(a => a.breakStatus)
    })
  }

  function isWorking(agent) {
    return Boolean(active && (
      agent === manager ||
      active.agent === agent ||
      active.task.parts?.some(p => agents[p.agent] === agent)
    ))
  }

  function offerLine(name, text, button) {
    if (text && button && !button.hidden) lines.set(name, {text, button})
    else lines.delete(name)
  }

  // A single bubble above the sprites keeps the team's dialogue legible.
  function displaySpeech(elapsed) {
    if (!bubble) return
    let names = [...lines.keys()]
    if (active) {
      const taskSpeakers = agents.filter(agent => isWorking(agent) && lines.has(agent.name))
      if (taskSpeakers.length) names = taskSpeakers.map(agent => agent.name)
    }
    const index = names.indexOf(speaker)
    speakingTime += elapsed
    if (index < 0 || speakingTime >= 2400) {
      speaker = names[(index + 1) % (names.length || 1)] || ''
      speakingTime = 0
    }
    const line = lines.get(speaker)
    bubble.hidden = !line
    if (!line) return

    const {button, text} = line
    if (bubble.textContent !== text) bubble.textContent = text
    const scene = bubble.parentElement
    const center = button.offsetLeft
    const head = button.offsetTop - button.offsetHeight
    const width = bubble.offsetWidth
    // At the briefing table, extend away from the other agents.
    let anchor = width / 2
    if (active?.members && button !== manager.button) {
      const inset = Math.min(14, anchor)
      anchor = center < scene.clientWidth / 2 ? width - inset : inset
    }
    const left = Math.max(4, Math.min(center - anchor, scene.clientWidth - width - 4))
    bubble.style.left = left + 'px'
    bubble.style.top = Math.max(4, head - bubble.offsetHeight - 7) + 'px'
    bubble.style.setProperty('--tail', (center - left) + 'px')
  }

  function renderAgent(agent, x, y, pose, time, speech = '') {
    if (!agent.poses || !agent.canvas || !agent.button) return
    const seated = pose.startsWith('seat')
    const sprite = seated ? 'idle' + pose.slice(4).toLowerCase() : pose === 'surprised' ? 'idledown' : pose
    const frames = agent.poses[sprite] || agent.poses.idledown
    const frame = frames[Math.floor(time / (sprite.startsWith('idle') ? 650 : 150)) % frames.length]
    agent.button.classList.toggle('seated', seated)
    agent.button.classList.toggle('rearSeat', pose === 'seatUp')
    const [boardX, boardY] = MEETING_PATHS.Vincent.at(-1)
    agent.button.classList.toggle('presenting', agent === manager && x === boardX && y === boardY)
    if (agent.frame !== frame) {
      agent.canvas.width = frame.width
      agent.canvas.height = frame.height
      agent.canvas.getContext('2d').drawImage(frame, 0, 0)
      agent.frame = frame
    }
    const expressionName = {surprised: 'surprised', thinking: 'thinking', done: 'happy', error: 'confused'}[pose]
    const expression = expressionName && agent.poses.expressions?.[expressionName]?.[0]
    if (agent.expressionCanvas) {
      agent.expressionCanvas.hidden = !expression
      if (expression && agent.expressionFrame !== expression) {
        agent.expressionCanvas.width = expression.width
        agent.expressionCanvas.height = expression.height
        agent.expressionCanvas.getContext('2d').drawImage(expression, 0, 0)
        agent.expressionFrame = expression
      }
    }
    agent.button.style.left = x + '%'
    agent.button.style.top = y + '%'
    agent.button.style.zIndex = String(Math.round(y))
    offerLine(agent.name, speech, agent.button)
    agent.button.classList.toggle('moving', ['left', 'right', 'up', 'down'].includes(pose))
    agent.button.classList.toggle('talking', pose === 'talk' || pose === 'idleleft' || pose === 'idleright')
    if (agent === manager && agent.pointer) {
      agent.pointer.hidden = Boolean(speech || active || agent.breakStatus)
    }
  }

  function resetScene() {
    for (const agent of agents) {
      if (agent.breakStatus) continue
      agent.button?.classList.remove('carrying')
      renderAgent(agent, agent.x, agent.y, 'idledown', 0)
    }
  }

  function walk(actor, route, time, speech = '') {
    let remaining = time
    for (let i = 1; i < route.length; i++) {
      const [x, y] = route[i - 1]
      const dx = route[i][0] - x
      const dy = route[i][1] - y
      const duration = segmentTime(route[i - 1], route[i])
      if (remaining < duration) {
        const p = remaining / duration
        const dir = dx ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')
        renderAgent(actor, x + dx * p, y + dy * p, dir, time, speech)
        return false
      }
      remaining -= duration
    }
    const destination = route.at(-1)
    const atMeeting = destination === MEETING_PATHS[actor.name].at(-1)
    renderAgent(actor, ...destination, atMeeting ? briefingPose(actor.name) : 'idledown', time)
    return true
  }

  function setBreakStatus(person, status) {
    person.agent.breakStatus = status
    person.agent.button?.classList.toggle('coffee', status === 'Ngopi')
    emit()
  }

  function showNpcSpeech(station, text) {
    const npc = NPC_STATIONS[station]
    if (npc) offerLine(npc.name, text, npcViews.get(station)?.button)
  }

  function requestNpcVisit(station) {
    if (!ready) return 'Karakter sedang dimuat.'
    if (paused) return 'Lanjutkan animasi untuk mengajak ngobrol.'
    if (active) return 'Tim sedang bertugas. Coba lagi setelah briefing selesai.'
    if (outing?.place === station && outing.phase !== 'returning') return 'Percakapan sedang berlangsung.'
    requestedStation = station
    if (outing) returnFromBreak()
    else nextBreak = 0
    return 'Agen akan menemui ' + NPC_STATIONS[station].name + '.'
  }

  function beginBreak() {
    const tasks = getTasks()
    const free = agents.filter(agent =>
      !isWorking(agent) && !tasks.some(task => task.phase === 'Antrean' &&
        (agents[task.agent] === agent || task.parts?.some(p => agents[p.agent] === agent)))
    )
    if (!free.length) return
    const stops = ['admin', 'pc', 'barista', 'visit', 'plaza', 'lounge', 'visit', 'pc']
    let place = requestedStation || stops[breakCount % stops.length]
    if (!requestedStation && !active && doorCountdown <= 0 && !tasks.some(isPendingTask)) {
      place = nextDoor
      nextDoor = place === 'outside' ? 'toilet' : 'outside'
      doorCountdown = nextDoorDelay()
    }
    const door = doorVisits[place]
    requestedStation = null
    let first = free.includes(agents[nextVisitor]) ? agents[nextVisitor] : free[0]
    const guests = []
    if (place === 'pc' && free.includes(agents[1])) first = agents[1]
    else if (place === 'pc') place = 'plaza'
    if (place === 'visit') {
      const visits = [[3, 4], [2, 0], [1, 4], [4, 3], [0, 2]].filter(pair => pair.every(i => free.includes(agents[i])))
      if (visits.length) {
        const pair = visits[Math.floor(Math.random() * visits.length)]
        guests.push(...pair.map(i => agents[i]))
      } else place = 'plaza'
    }
    if (!guests.length) guests.push(first)
    if (place === 'plaza' || (place === 'lounge' && breakCount % 2 === 0)) {
      const others = free.filter(a => (a.x > 50) !== (first.x > 50))
      if (others.length) guests.push(others[Math.floor(Math.random() * others.length)])
      guests.sort((a, b) => a.x - b.x)
    }
    const people = guests.map((agent, index) => {
      const path = [[agent.x, agent.y]]
      if (door) path.push(...doorRoute(agent.name, door.doorX))
      else if (NPC_STATIONS[place]) path.push(...stationRoute(agent, place))
      else if (place === 'pc') path.push([32, 29], [39, 19], [61, 19], [68, 29], [73.7, 29])
      else if (place === 'visit') {
        if (index === 0) path.push(...VISIT_PATHS[agent.name])
      } else {
        path.push(...(place === 'plaza' ? PLAZA_PATHS : LOUNGE_PATHS)[agent.name])
        if (place === 'plaza') path.push([agent.x > 50 ? 52 : 48, 56])
        else path.push([50, 70], [50, 89], [guests.length === 1 ? 54 : index === 0 ? 45 : 55, 89])
      }
      let duration = 0
      for (let i = 1; i < path.length; i++) duration += segmentTime(path[i - 1], path[i])
      return {agent, path, back: path.toReversed(), duration, progress: 0}
    })
    people.sort((a, b) => a.path.at(-1)[0] - b.path.at(-1)[0])
    const arrival = Math.max(...people.map(p => p.duration))
    for (const [i, person] of people.entries()) {
      person.progress = person.duration - arrival - (place === 'lounge' ? i * 610 : 0)
      setBreakStatus(person, door?.going || {admin: 'Ke meja admin', barista: 'Ke barista', lounge: 'Ke pantri', plaza: 'Ke tengah', pc: 'PC kanan', visit: person.duration ? 'Berkunjung' : 'Menunggu'}[place])
    }
    let dialogue
    if (NPC_STATIONS[place]) {
      const visitor = people[0].agent.name
      const npc = NPC_STATIONS[place].name
      const visitorLine = place === 'barista'
        ? dialogueFor(visitor, 'resting', 0)
        : dialogueFor(visitor, 'talking', breakCount)
      dialogue = [
        dialogueFor(npc, 'greeting', breakCount),
        visitorLine,
        dialogueFor(npc, place === 'admin' ? 'schedule' : 'order', breakCount),
        dialogueFor(visitor, 'resting', 1),
        dialogueFor(npc, 'response', breakCount + 2)
      ]
    } else if (people.length > 1) {
      const [first, second] = people.map(person => person.agent.name)
      dialogue = [
        dialogueFor(first, 'talking', breakCount),
        dialogueFor(second, 'resting', 1),
        dialogueFor(first, 'resting', 1),
        dialogueFor(second, 'resting', 1)
      ]
    } else {
      const visitor = people[0].agent.name
      dialogue = [dialogueFor(visitor, 'idle', breakCount), dialogueFor(visitor, 'resting', breakCount + 1)]
    }
    outing = {people, place, dialogue, phase: 'going', time: 0}
    nextVisitor = (nextVisitor + 1) % agents.length
    breakCount++
  }

  function returnFromBreak() {
    if (!outing || outing.phase === 'returning') return
    showNpcSpeech(outing.place, '')
    const atTable = outing.phase === 'rest'
    outing.phase = 'returning'
    for (const [i, person] of outing.people.entries()) {
      person.progress = Math.max(0, person.progress)
      person.agent.button.hidden = false
      person.delay = atTable ? i * 500 : 0
      setBreakStatus(person, 'Kembali')
    }
  }

  function animateBreak(elapsed) {
    if (!outing) {
      nextBreak -= elapsed
      if (nextBreak <= 0 && (!active || (active.step === 'work' && !active.task.parts))) beginBreak()
      return
    }
    const {people, phase, dialogue, place} = outing
    if (phase === 'going') {
      for (const person of people) {
        person.progress = Math.min(person.duration, person.progress + elapsed * 0.75)
        const speech = doorVisits[place]?.going || dialogueFor(person.agent.name, 'walking')
        walk(person.agent, person.path, Math.max(0, person.progress), speech)
      }
      if (people.every(p => p.progress === p.duration)) {
        const door = doorVisits[place]
        if (door) {
          const [visitor] = people
          outing.phase = 'away'
          visitor.agent.button.hidden = true
          setBreakStatus(visitor, door.away)
          return
        }
        outing.phase = 'rest'
        const status = NPC_STATIONS[place] || people.length === 2 ? 'Ngobrol' : place === 'pc' ? 'PC kanan' : place === 'lounge' ? 'Ngopi' : 'Santai'
        for (const person of people) setBreakStatus(person, status)
      }
      return
    }
    if (phase === 'away') {
      outing.time += elapsed
      if (outing.time >= doorVisits[place].duration) returnFromBreak()
      return
    }
    if (phase === 'rest') {
      outing.time += elapsed
      const turn = Math.floor(outing.time / 1650)
      if (NPC_STATIONS[place]) {
        const {agent, path} = people[0]
        const [x, y] = path.at(-1)
        const npcTurn = turn % 2 === 0
        const facingPose = x < NPC_STATIONS[place].x ? 'idleright' : 'idleleft'
        renderAgent(agent, x, y, npcTurn ? facingPose : 'talk', outing.time,
          npcTurn ? '' : dialogue[turn] || '')
        showNpcSpeech(place, npcTurn ? dialogue[turn] || '' : '')
        if (turn >= dialogue.length) returnFromBreak()
        return
      }
      for (const [i, person] of people.entries()) {
        const {agent, path} = person
        const chatting = people.length === 2 && turn < dialogue.length
        const talking = chatting && turn % 2 === i
        const pose = chatting
          ? (talking ? 'talk' : (i === 0 ? 'idleright' : 'idleleft'))
          : place === 'pc' ? 'idleup' : place === 'lounge' ? 'rest' : 'idledown'
        const speech = chatting
          ? (talking ? dialogue[turn] : '')
          : place === 'lounge' ? dialogueFor(agent.name, 'resting') : dialogueFor(agent.name, 'idle')
        if (place === 'lounge' && !chatting && agent.breakStatus !== 'Ngopi') setBreakStatus(person, 'Ngopi')
        renderAgent(agent, ...path.at(-1), pose, outing.time, speech)
      }
      const stay = NPC_STATIONS[place]
        ? dialogue.length * 1650 + 300
        : people.length === 1 ? 4800 : place === 'lounge' ? 10100 : 6600
      if (outing.time >= stay) returnFromBreak()
      return
    }
    for (const person of people) {
      if (person.delay > 0) {
        person.delay -= elapsed
        continue
      }
      person.progress = Math.max(0, person.progress - elapsed)
      walk(person.agent, person.back, person.duration - person.progress)
    }
    if (people.every(p => p.progress === 0)) {
      for (const person of people) setBreakStatus(person, '')
      outing = null
      nextBreak = requestedStation ? 0 : 2200 + Math.random() * 2800
      startNext()
      emit()
    }
  }

  function advance(step, phase, entry) {
    const {task} = active
    active.step = step
    active.elapsed = 0
    task.phase = phase
    recordLog(task, entry)
    emit()
  }

  async function getAnswer(job, action) {
    const {task} = job
    if (!IS_LIVE) {
      task.pendingResult = task.direct ? Handoff.roster : OFFLINE_EXAMPLES[task.agent]
      return
    }
    try {
      const reply = await requestTask(task, action)
      if (job !== active) return
      if (reply.error) job.error = reply.error
      else if (reply.result) {
        task.pendingResult = reply.result
        task.provider = reply.provider
        task.model = reply.model
        emit()
      } else job.timer = setTimeout(() => getAnswer(job, 'poll'), TASK_POLL_MS)
    } catch {
      if (job === active) job.error = 'Koneksi ke AI Office terputus. Jalankan Buka AI Office.cmd dan coba lagi.'
    }
  }

  async function runParallel(job, part, failures = 0) {
    const task = job.task
    const review = part === task
    const extra = {text: task.text, source: task.source}
    if (review) extra.reports = task.parts.map(p => ({name: agents[p.agent].name, result: p.answer}))
    else extra.team = task.parts.map(p => agents[p.agent].name)
    let reply
    if (IS_LIVE) {
      try {
        reply = await requestTask(part, part.accepted ? 'poll' : 'start', extra)
        if (active !== job) return
        part.accepted = true
        failures = 0
      } catch {
        if (active !== job) return
        failures++
        reply = failures >= 3 ? {error: 'Koneksi ke AI Office gagal. Periksa server lokal.'} : {}
      }
    } else reply = {result: groupExample(task, part)}
    if (reply.error) part.error = reply.error
    else if (reply.result) {
      part.answer = reply.result
      part.provider = reply.provider
      part.model = reply.model
    } else job.timers.set(part.id, setTimeout(() => runParallel(job, part, failures), GROUP_POLL_MS))
    emit()
  }

  function startGroup(task) {
    const participants = [manager, ...task.parts.map(p => agents[p.agent])]
    const members = participants.map((agent, index) => {
      const route = [[agent.x, agent.y], ...MEETING_PATHS[agent.name]]
      return {agent, part: task.parts[index - 1], route, back: route.toReversed(), seat: route.at(-1)}
    })
    active = {task, members, timers: new Map(), elapsed: 0, step: 'gather'}
    if (task.reviewStarted) {
      advance('review', 'Review', 'Vincent melanjutkan review.')
      runParallel(active, task)
    } else if (task.parts.some(p => p.submitted)) {
      advance('work', 'Bekerja', 'Tim melanjutkan tugas.')
      for (const part of task.parts) if (!part.answer && !part.error) runParallel(active, part)
    } else {
      advance('gather', 'Delegasi', 'Tim berkumpul di depan papan delegasi.')
    }
  }

  function startManagedGroup(task) {
    const members = [manager, ...task.parts.map(p => agents[p.agent])].map((agent, index) => {
      const route = [[agent.x, agent.y], ...MEETING_PATHS[agent.name]]
      return {agent, part: task.parts[index - 1], route, back: route.toReversed(), seat: route.at(-1)}
    })
    active = {task, members, step: 'gather', elapsed: 0, timers: new Map()}
    emit()
  }

  function finish() {
    active = null
    resetScene()
    startNext()
    emit()
  }

  function isPendingTask(item) {
    if (item.managed || item.telegram) {
      return !item.result && !item.error && !['Selesai', 'Gagal', 'Dibatalkan'].includes(item.phase)
    }
    return item.phase === 'Antrean'
  }

  function startNext() {
    if (!ready || active) return
    const tasks = getTasks()
    const task = tasks.findLast(isPendingTask)
    if (!task) return
    if (!task.managed && !task.telegram && task.dependsOn && !task.source) {
      const parent = tasks.find(t => t.id === task.dependsOn)
      const author = currentAgentName(task.dependsAuthor) || 'Marco'
      task.source = Handoff.outputs(parent).find(report => report.author === author)
      if (!task.source) {
        if (parent && !parent.error && !['Dibatalkan', 'Gagal'].includes(parent.phase)) return
        task.phase = 'Gagal'
        task.error = 'Tugas lanjutan terhenti karena hasil ' + author + ' belum tersedia.'
        recordLog(task, task.error)
        emit()
        startNext()
        return
      }
      recordLog(task, 'Vincent meneruskan hasil ' + author + ' kepada ' + agents[task.agent].name + '.')
    }
    const agent = agents[task.agent]
    if (agent.breakStatus || manager.breakStatus || (task.parts && outing)) {
      returnFromBreak()
      return
    }
    if (task.direct) {
      active = {task, agent: manager, step: 'direct', elapsed: 0}
      if (!task.telegram && !task.managed) {
        const resume = task.submitted
        task.submitted = true
        advance('direct', 'Bekerja', 'Vincent menyiapkan jawaban.')
        task.pendingResult ||= Handoff.officeAnswer(task.text)
        if (!task.pendingResult) getAnswer(active, resume ? 'poll' : 'start')
      } else emit()
      return
    }
    if (task.telegram || (task.managed && task.parts)) return startManagedGroup(task)
    if (task.parts) return startGroup(task)

    const path = OFFICE_PATHS[agent.name]
    const meet = MEETING_PATHS.Vincent.at(-1)
    const deliver = [13.3, manager.y]
    const outbound = [[manager.x, manager.y], ...MEETING_PATHS.Vincent]
    const audience = [[agent.x, agent.y], ...MEETING_PATHS[agent.name]]
    const inbound = [[agent.x, agent.y], ...path.toReversed(), deliver]
    active = {task, agent, audience, meet, deliver, outbound, inbound, elapsed: 0, step: 'out'}

    if (task.managed) {
      emit()
      return
    }
    if (task.pendingResult) advance('deliver', 'Mengantar', agent.name + ' mengantar hasil ke Vincent.')
    else if (task.submitted) {
      advance('work', 'Bekerja', agent.name + ' melanjutkan tugas.')
      getAnswer(active, 'poll')
    } else advance('out', 'Delegasi', 'Vincent menuju ' + agent.name + '.')
  }

  function animateManagedSingle() {
    const {agent, task, step, elapsed: t, meet, deliver, outbound, inbound} = active
    if (task.error || task.phase === 'Dibatalkan') {
      agent.button?.classList.remove('carrying')
      active.errorSince ??= performance.now()
      renderAgent(agent, agent.x, agent.y, 'error', t, dialogueFor(agent.name, 'error'))
      if (performance.now() - active.errorSince >= 950) finish()
      return
    }
    switch (step) {
      case 'out':
        if ([
          walk(manager, outbound, t, dialogueFor(manager.name, 'walking')),
          walk(agent, active.audience, t, dialogueFor(agent.name, 'walking'))
        ].every(Boolean)) {
          active.step = 'give'
          active.elapsed = 0
        }
        break
      case 'give':
        renderAgent(manager, ...meet, 'talk', t, dialogueFor(manager.name, 'talking'))
        {
          const surprised = t < 450
          const activity = surprised ? 'surprised' : 'thinking'
          renderAgent(agent, ...active.audience.at(-1), surprised ? 'surprised' : 'thinking', t,
            dialogueFor(agent.name, activity))
        }
        if (t >= 1100) {
          active.step = 'back'
          active.elapsed = 0
        }
        break
      case 'back':
        if ([walk(agent, active.audience.toReversed(), t), walk(manager, outbound.toReversed(), t)].every(Boolean)) {
          active.step = 'work'
          active.elapsed = 0
        }
        break
      case 'work':
        const thinking = t < 850
        renderAgent(agent, agent.x, agent.y, thinking ? 'thinking' : workPoseFor(agent.name), t,
          dialogueFor(agent.name, thinking ? 'thinking' : 'working'))
        if (task.result && t >= 500) {
          active.step = 'deliver'
          active.elapsed = 0
        }
        break
      case 'deliver':
        agent.button?.classList.add('carrying')
        if (walk(agent, inbound, t, dialogueFor(agent.name, 'walking'))) {
          active.step = 'hand'
          active.elapsed = 0
        }
        break
      case 'hand':
        renderAgent(manager, manager.x, manager.y, 'talk', t, dialogueFor(manager.name, 'working'))
        renderAgent(agent, ...deliver, 'talk', t, dialogueFor(agent.name, 'talking'))
        if (t >= 1100) {
          agent.button?.classList.remove('carrying')
          active.step = 'home'
          active.elapsed = 0
          emit()
        }
        break
      case 'home':
        renderAgent(manager, manager.x, manager.y, 'done', t, dialogueFor(manager.name, 'success'))
        if (walk(agent, inbound.toReversed(), t)) finish()
        break
    }
  }

  function animate() {
    if (active.task.direct) {
      const {task, elapsed, error} = active
      if (active.finishAt && !task.telegram && !task.managed) {
        const failed = Boolean(task.error)
        renderAgent(manager, manager.x, manager.y, failed ? 'error' : 'done', elapsed,
          dialogueFor(manager.name, failed ? 'error' : 'success'))
        if (performance.now() - active.finishAt >= 950) finish()
        return
      }
      const activity = task.telegram ? 'phone' : elapsed < 700 ? 'thinking' : 'talking'
      const pose = task.telegram ? 'phone' : elapsed < 700 ? 'thinking' : 'talk'
      renderAgent(manager, manager.x, manager.y, pose, elapsed, dialogueFor(manager.name, activity))
      if (task.telegram || task.managed) {
        if (task.result || task.error || task.phase === 'Dibatalkan') {
          active.finishAt ??= performance.now()
          const failed = Boolean(task.error || task.phase === 'Dibatalkan')
          renderAgent(manager, manager.x, manager.y, failed ? 'error' : 'done', elapsed,
            dialogueFor(manager.name, failed ? 'error' : 'success'))
          if (performance.now() - active.finishAt >= 950) finish()
        }
        return
      }
      if (error || task.pendingResult) {
        task.error = error
        task.result = task.pendingResult
        delete task.pendingResult
        advance('home', error ? 'Gagal' : 'Selesai', error || 'Vincent menjawab langsung.')
        active.finishAt ??= performance.now()
        renderAgent(manager, manager.x, manager.y, error ? 'error' : 'done', elapsed,
          dialogueFor(manager.name, error ? 'error' : 'success'))
        if (performance.now() - active.finishAt >= 950) finish()
      }
      return
    }
    if (active.task.telegram || (active.task.managed && active.task.parts)) {
      return animateManagedGroupStep({job: active, renderAgent, walk, emit, finish})
    }
    if (active.task.managed) {
      return animateManagedSingle()
    }
    if (active.task.parts) {
      return animateGroupStep({job: active, renderAgent, walk, advance, runParallel, recordLog, emit, finish})
    }
    const {agent, task, step, elapsed: t, meet, deliver, outbound, inbound} = active
    switch (step) {
      case 'out':
        if ([
          walk(manager, outbound, t, dialogueFor(manager.name, 'walking')),
          walk(agent, active.audience, t, dialogueFor(agent.name, 'walking'))
        ].every(Boolean)) {
          advance('give', 'Delegasi', 'Vincent menyerahkan tugas di papan kepada ' + agent.name + '.')
        }
        break
      case 'give':
        renderAgent(manager, ...meet, 'talk', t, dialogueFor(manager.name, 'talking'))
        {
          const surprised = t < 450
          const activity = surprised ? 'surprised' : 'thinking'
          renderAgent(agent, ...active.audience.at(-1), surprised ? 'surprised' : 'thinking', t,
            dialogueFor(agent.name, activity))
        }
        if (t >= 1300) {
          task.submitted = true
          advance('back', 'Bekerja', agent.name + ' mulai mengerjakan tugas.')
          getAnswer(active, 'start')
        }
        break
      case 'back':
        if ([walk(agent, active.audience.toReversed(), t), walk(manager, outbound.toReversed(), t)].every(Boolean)) {
          active.step = 'work'
          active.elapsed = 0
        }
        break
      case 'work':
        if (active.error) {
          active.errorSince ??= performance.now()
          renderAgent(agent, agent.x, agent.y, 'error', t, dialogueFor(agent.name, 'error'))
          if (performance.now() - active.errorSince >= 950) {
            task.error = active.error
            advance('failed', 'Gagal', task.error)
            finish()
          }
        } else if (task.pendingResult && t >= 650) {
          advance('deliver', 'Mengantar', agent.name + ' mengantar hasil ke Vincent.')
        } else {
          const thinking = t < 850
          renderAgent(agent, agent.x, agent.y, thinking ? 'thinking' : workPoseFor(agent.name), t,
            dialogueFor(agent.name, thinking ? 'thinking' : 'working'))
        }
        break
      case 'deliver':
        agent.button?.classList.add('carrying')
        if (walk(agent, inbound, t, dialogueFor(agent.name, 'walking'))) advance('hand', 'Mengantar', agent.name + ' menyerahkan hasil kepada Vincent.')
        break
      case 'hand':
        renderAgent(manager, manager.x, manager.y, 'talk', t, dialogueFor(manager.name, 'working'))
        renderAgent(agent, ...deliver, 'talk', t, dialogueFor(agent.name, 'talking'))
        if (t >= 1350) {
          agent.button?.classList.remove('carrying')
          task.result = task.pendingResult
          delete task.pendingResult
          advance('home', 'Selesai', 'Vincent menerima hasil dari ' + agent.name + '.')
        }
        break
      case 'home':
        renderAgent(manager, manager.x, manager.y, 'done', t, dialogueFor(manager.name, 'success'))
        if (walk(agent, inbound.toReversed(), t)) finish()
        break
    }
  }

  function animateStations(elapsed) {
    for (const [station, view] of npcViews) {
      const visiting = outing?.place === station && outing.phase === 'rest'
      if (!visiting && !reduced) npcClocks[station] += elapsed
      const pose = stationPose(npcClocks[station])
      const npc = NPC_STATIONS[station]
      if (visiting) {
        const [visitorX] = outing.people[0].path.at(-1)
        pose.facing = visitorX < npc.x + pose.x ? 'left' : 'right'
        pose.frame = 0
      }
      const left = (npc.x + pose.x) + '%'
      const top = (npc.y + pose.y) + '%'
      if (!visiting) {
        const offset = station === 'barista' ? 9000 : 0
        const idleWindow = (npcClocks[station] + offset) % 18000 < 2100
        showNpcSpeech(station, !reduced && idleWindow
          ? dialogueFor(npc.name, 'idle', Math.floor((npcClocks[station] + offset) / 18000))
          : '')
      }
      const row = {down: 0, left: 1, right: 2, up: 3}[pose.facing]
      const frame = (100 * pose.frame / 3) + '% ' + (100 * row / 3) + '%'
      if (view.button.style.left !== left) view.button.style.left = left
      if (view.button.style.top !== top) view.button.style.top = top
      if (view.frame !== frame) {
        view.sprite.style.backgroundPosition = frame
        view.frame = frame
      }
    }
  }

  function tick(now) {
    if (!running) return
    const elapsed = Math.min(100, now - last)
    last = now
    if (!paused && !document.hidden) {
      lines.clear()
      if (!active) doorCountdown -= elapsed
      if (!reduced || requestedStation || outing) animateBreak(elapsed)
      animateStations(elapsed)
      if (active) {
        active.elapsed += elapsed
        animate()
      }
      if (!reduced) {
        const idleCycle = now % 14000
        const idleSpeaker = Math.floor(now / 14000) % agents.length
        agents.forEach((agent, i) => {
          if (agent.breakStatus || isWorking(agent)) return
          const speech = !active && !outing && idleCycle < 2200 && idleSpeaker === i
            ? dialogueFor(agent.name, 'idle', Math.floor(now / 14000))
            : ''
          renderAgent(agent, agent.x, agent.y, 'idledown', now + i * 230, speech)
        })
      }
      displaySpeech(elapsed)
    }
    rafId = requestAnimationFrame(tick)
  }

  function attachActor(index, refs) {
    Object.assign(agents[index], refs)
  }

  function setPaused(value) {
    paused = value
  }

  function cancelTask(task) {
    if (active?.task !== task) return
    clearTimeout(active.timer)
    if (task.parts) {
      for (const timer of active.timers.values()) clearTimeout(timer)
      if (!task.managed) {
        for (const p of task.parts) {
          if (IS_LIVE && p.submitted && !p.answer) requestTask(p, 'cancel').catch(() => {})
        }
      }
    }
    if (!task.managed && IS_LIVE && task.submitted) requestTask(task, 'cancel').catch(() => {})
    delete task.pendingResult
    active = null
    resetScene()
    startNext()
    emit()
  }

  function isAgentWorking(index) {
    return isWorking(agents[index])
  }

  function ensureLoaded() {
    if (!loadPromise) {
      loadPromise = Promise.all(agents.map(async agent => {
        const loaded = await loadAgentSprites(agent.name)
        agent.poses = loaded.poses
        agent.avatar = loaded.avatar
      })).then(() => {
        ready = true
        onAvatarsReady(agents.map(a => a.avatar))
      }).catch(error => {
        loadPromise = null
        console.error(error)
        onLoadError('Karakter gagal dimuat. Coba muat ulang halaman.')
      })
    }
    return loadPromise
  }

  function start() {
    if (running) return
    running = true
    ensureLoaded().then(() => {
      if (!running || !ready) return
      resetScene()
      startNext()
      emit()
      last = performance.now()
      rafId = requestAnimationFrame(tick)
    })
  }

  function stop() {
    running = false
    cancelAnimationFrame(rafId)
    if (active) {
      clearTimeout(active.timer)
      if (active.timers) {
        for (const timer of active.timers.values()) clearTimeout(timer)
      }
    }
  }

  function attachBubble(node) {
    bubble = node
  }

  function attachNpc(station, button) {
    if (button) {
      npcViews.set(station, {button, sprite: button.querySelector('.npcSprite')})
    } else npcViews.delete(station)
  }

  return {attachActor, attachNpc, attachBubble, requestNpcVisit, setPaused, startNext, cancelTask, isAgentWorking, start, stop}
}
