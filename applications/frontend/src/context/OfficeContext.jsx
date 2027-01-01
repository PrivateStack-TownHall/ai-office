import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react'
import Handoff from '../../../shared/handoff.js'
import {AGENT_DEFS, selectTeamIndices} from '../constants/agents.js'
import {IS_LIVE} from '../constants/config.js'
import {TASKS_STORAGE_KEY, TELEGRAM_READ_KEY} from '../constants/storageKeys.js'
import {useTelegram} from '../hooks/useTelegram.js'
import {createOfficeEngine} from '../office-engine/officeEngine.js'
import {readStorage, writeStorage} from '../services/storageService.js'
import {recordLog} from '../utils/taskHelpers.js'

const OfficeContext = createContext(null)

function loadInitialTasks() {
  const saved = readStorage(TASKS_STORAGE_KEY, [])
  if (!Array.isArray(saved)) return []
  const valid = saved.filter(t => !t.telegram && AGENT_DEFS[t.agent] && typeof t.text === 'string' && Array.isArray(t.log))
  for (const task of valid) {
    task.read ??= Boolean(task.result)
    if (['Delegasi', 'Bekerja', 'Mengantar', 'Review'].includes(task.phase)) {
      task.phase = 'Antrean'
      recordLog(task, 'Halaman dimuat ulang.')
    }
  }
  return valid
}

export function OfficeProvider({children}) {
  const tasksRef = useRef(null)
  if (!tasksRef.current) tasksRef.current = loadInitialTasks()
  const seenTelegramRef = useRef(null)
  if (!seenTelegramRef.current) {
    const saved = readStorage(TELEGRAM_READ_KEY, [])
    seenTelegramRef.current = new Set(Array.isArray(saved) ? saved : [])
  }

  const [version, setVersion] = useState(0)
  const [avatars, setAvatars] = useState(() => AGENT_DEFS.map(() => ''))
  const [activeTask, setActiveTask] = useState(null)
  const [activeStep, setActiveStep] = useState('')
  const [breakStatuses, setBreakStatuses] = useState(() => AGENT_DEFS.map(() => ''))
  const [loadError, setLoadError] = useState('')
  const [paused, setPaused] = useState(false)
  const [view, setView] = useState('board')
  const [readingTask, setReadingTask] = useState(null)
  const [composerState, setComposerState] = useState({open: false, initialAgents: [], text: '', initialSource: undefined})
  const [detailState, setDetailState] = useState({open: false, task: null, expandPart: null})
  const [botDialogOpen, setBotDialogOpen] = useState(false)

  const detailRef = useRef(detailState)
  detailRef.current = detailState

  const markTelegramRead = useCallback(task => {
    seenTelegramRef.current.add(task.id)
    writeStorage(TELEGRAM_READ_KEY, [...seenTelegramRef.current])
  }, [])

  const persistAndRender = useCallback(() => {
    writeStorage(TASKS_STORAGE_KEY, tasksRef.current.filter(t => !t.telegram))
    setVersion(v => v + 1)
  }, [])

  const engineRef = useRef(null)
  if (!engineRef.current) {
    engineRef.current = createOfficeEngine({
      getTasks: () => tasksRef.current,
      onAvatarsReady: setAvatars,
      onLoadError: setLoadError,
      onEmit: snapshot => {
        const current = detailRef.current
        if (current.open && current.task?.result && !current.task.read) {
          current.task.read = true
          if (current.task.telegram) markTelegramRead(current.task)
        }
        setActiveTask(snapshot.activeTask)
        setActiveStep(snapshot.activeStep)
        setBreakStatuses(snapshot.breakStatuses)
        persistAndRender()
      }
    })
  }
  const engine = engineRef.current

  useEffect(() => {
    document.body.classList.toggle('live', IS_LIVE)
  }, [])

  const mergeRemoteTasks = useCallback(remoteTasks => {
    const tasks = tasksRef.current
    const current = detailRef.current
    for (const remote of remoteTasks.toReversed()) {
      // The bridge queues both stages, but QA starts only after the developer delivers.
      if (remote.sequence && !remote.parts[0].delivered) remote.parts[1].submitted = false
      const local = tasks.find(t => t.id === remote.id)
      if (local) {
        const parts = local.parts
        Object.assign(local, remote)
        local.parts = parts
        for (const part of parts) {
          const updated = remote.parts.find(p => p.id === part.id)
          if (updated) Object.assign(part, updated)
        }
        if (local.result && current.open && current.task === local) markTelegramRead(local)
        local.read = seenTelegramRef.current.has(local.id)
      } else {
        remote.read = seenTelegramRef.current.has(remote.id)
        const index = tasks.findIndex(t => (t.times?.[0] || 0) < (remote.times?.[0] || 0))
        tasks.splice(index < 0 ? tasks.length : index, 0, remote)
      }
    }
    if (remoteTasks.length) {
      engine.startNext()
      persistAndRender()
    }
  }, [engine, markTelegramRead, persistAndRender])

  const telegram = useTelegram({onRemoteTasks: mergeRemoteTasks})

  const openComposer = useCallback((initialAgents = [], text = '', initialSource) => {
    const normalized = Array.isArray(initialAgents) ? initialAgents : initialAgents ? [initialAgents] : []
    setComposerState({open: true, initialAgents: normalized, text, initialSource})
  }, [])

  const closeComposer = useCallback(() => {
    setComposerState(prev => ({...prev, open: false}))
  }, [])

  const openTask = useCallback((task, part = null) => {
    if (!task) return
    if (task.result && !task.read) {
      task.read = true
      if (task.telegram) markTelegramRead(task)
      persistAndRender()
    }
    setDetailState({open: true, task, expandPart: part})
  }, [markTelegramRead, persistAndRender])

  const closeDetail = useCallback(() => {
    setDetailState(prev => ({...prev, open: false, expandPart: null}))
  }, [])

  const readResult = useCallback(task => {
    task.read = true
    if (task.telegram) markTelegramRead(task)
    setReadingTask(task)
    setView('inbox')
    persistAndRender()
    if (document.fullscreenElement) document.exitFullscreen()
    if (matchMedia('(max-width:880px)').matches) {
      document.getElementById('panel')?.scrollIntoView({block: 'start'})
    }
  }, [markTelegramRead, persistAndRender])

  const openLatestUnread = useCallback(() => {
    const first = tasksRef.current.find(t => t.result && !t.read)
    if (first) readResult(first)
  }, [readResult])

  const togglePause = useCallback(() => {
    setPaused(prev => {
      const next = !prev
      engine.setPaused(next)
      return next
    })
  }, [engine])

  const handleAgentClick = useCallback(index => {
    if (engine.isAgentWorking(index) && activeTask) openTask(activeTask)
    else openComposer(index)
  }, [engine, activeTask, openTask, openComposer])

  const submitTask = useCallback(({text, selectedIndices, source}) => {
    const tasks = tasksRef.current
    const stages = Handoff.sequence(text)
    const needsMarco = !stages && Handoff.asksForMarco(text)
    const resolvedSource = source || (needsMarco ? Handoff.latestMarco(tasks) : undefined)
    if (needsMarco && !resolvedSource) {
      return {error: 'Belum ada hasil Marco yang selesai. Selesaikan tugas Marco dahulu atau pilih hasil lain.'}
    }
    const direct = !selectedIndices.length && !resolvedSource && !stages && Handoff.directQuestion(text)
    const team = direct ? [0] : stages ? [3] : selectedIndices.length ? [...selectedIndices] : needsMarco ? [4] : selectTeamIndices(text)
    const task = {id: crypto.randomUUID(), agent: team.length > 1 ? 0 : team[0], text, phase: 'Antrean', log: [], read: false, direct}
    if (stages) task.text = stages.first
    if (resolvedSource) {
      task.source = resolvedSource
      recordLog(task, 'Lampiran dari ' + resolvedSource.author + ' · ' + resolvedSource.brief)
    }
    recordLog(task, 'Vincent menerima tugas untuk ' + team.map(i => AGENT_DEFS[i].name).join(', ') + '.')
    if (team.length > 1) task.parts = team.map(agent => ({agent, id: crypto.randomUUID()}))
    tasks.unshift(task)
    if (stages) {
      const review = {id: crypto.randomUUID(), agent: 4, text: stages.second, dependsOn: task.id, phase: 'Antrean', log: [], read: false}
      recordLog(review, 'Leticia menunggu hasil Marco.')
      tasks.unshift(review)
    }
    setView('board')
    setReadingTask(null)
    closeComposer()
    if (paused) {
      setPaused(false)
      engine.setPaused(false)
    }
    engine.startNext()
    persistAndRender()
    return {ok: true}
  }, [closeComposer, engine, paused, persistAndRender])

  const cancelTask = useCallback(task => {
    task.phase = 'Dibatalkan'
    recordLog(task, 'Tugas dibatalkan.')
    engine.cancelTask(task)
    closeDetail()
    persistAndRender()
  }, [closeDetail, engine, persistAndRender])

  const selectView = useCallback(next => {
    setReadingTask(null)
    setView(next)
  }, [])

  const value = useMemo(() => ({
    engine,
    tasks: tasksRef.current,
    version,
    avatars,
    activeTask,
    activeStep,
    breakStatuses,
    loadError,
    paused,
    view,
    readingTask,
    setReadingTask,
    composerState,
    detailState,
    botDialogOpen,
    setBotDialogOpen,
    telegram,
    selectView,
    openComposer,
    closeComposer,
    openTask,
    closeDetail,
    readResult,
    openLatestUnread,
    togglePause,
    handleAgentClick,
    submitTask,
    cancelTask
  }), [
    engine, version, avatars, activeTask, activeStep, breakStatuses, loadError,
    paused, view, readingTask, composerState, detailState, botDialogOpen,
    telegram, selectView, openComposer, closeComposer, openTask, closeDetail,
    readResult, openLatestUnread, togglePause, handleAgentClick, submitTask, cancelTask
  ])

  return <OfficeContext.Provider value={value}>{children}</OfficeContext.Provider>
}

export function useOffice() {
  const ctx = useContext(OfficeContext)
  if (!ctx) throw new Error('useOffice must be used inside OfficeProvider')
  return ctx
}
