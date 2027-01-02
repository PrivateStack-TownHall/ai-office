import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState} from 'react'
import Handoff from '../../../shared/handoff.js'
import {AGENT_DEFS, AGENT_NAMES, selectTeamIndices} from '../constants/agents.js'
import {IS_LIVE} from '../constants/config.js'
import {TASKS_STORAGE_KEY, TELEGRAM_READ_KEY} from '../constants/storageKeys.js'
import {useBackendEvents} from '../hooks/useBackendEvents.js'
import {useTelegram} from '../hooks/useTelegram.js'
import {createOfficeEngine} from '../office-engine/officeEngine.js'
import {readStorage, writeStorage} from '../services/storageService.js'
import {cancelBackendTask, createBackendTask, markBackendTaskRead} from '../services/taskService.js'
import {recordLog} from '../utils/taskHelpers.js'

const OfficeContext = createContext(null)

function loadInitialTasks() {
  if (IS_LIVE) return []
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

  const reviewed = useRef(null)
  if (!reviewed.current) {
    const ids = readStorage('ai-office-reviewed', [])
    reviewed.current = new Set(Array.isArray(ids) ? ids : [])
    for (const task of tasksRef.current) task.acknowledged = reviewed.current.has(task.id)
  }

  const [version, setVersion] = useState(0)
  const [avatars, setAvatars] = useState(() => AGENT_DEFS.map(() => ''))
  const [providersInfo, setProvidersInfo] = useState(null)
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
    if (!IS_LIVE) {
      writeStorage(TASKS_STORAGE_KEY, tasksRef.current.filter(t => !t.telegram))
    }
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
          else if (IS_LIVE && current.task.managed) void markBackendTaskRead(current.task.id).catch(() => {})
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

  const mergeTaskList = useCallback((remoteTasks, isTelegram) => {
    const tasks = tasksRef.current
    const current = detailRef.current
    for (const remote of remoteTasks.toReversed()) {
      if (isTelegram && remote.sequence && remote.parts?.length >= 2 && !remote.parts[0].delivered) {
        remote.parts[1].submitted = false
      }
      remote.acknowledged = reviewed.current.has(remote.id)
      const local = tasks.find(t => t.id === remote.id)
      if (local) {
        const parts = local.parts
        Object.assign(local, remote)
        if (Array.isArray(parts) && Array.isArray(remote.parts)) {
          local.parts = parts
          for (const part of parts) {
            const updated = remote.parts.find(p => p.id === part.id)
            if (updated) Object.assign(part, updated)
          }
        }
        if (isTelegram) {
          if (local.result && current.open && current.task === local) markTelegramRead(local)
          local.read = seenTelegramRef.current.has(local.id)
        } else if (local.result && current.open && current.task === local && !local.read) {
          local.read = true
          void markBackendTaskRead(local.id).catch(() => {})
        }
      } else {
        if (isTelegram) remote.read = seenTelegramRef.current.has(remote.id)
        const remoteTime = remote.times?.[0] || remote.createdAt || 0
        const index = tasks.findIndex(t => (t.times?.[0] || t.createdAt || 0) < remoteTime)
        tasks.splice(index < 0 ? tasks.length : index, 0, remote)
      }
    }
    if (remoteTasks.length) {
      engine.startNext()
      persistAndRender()
    }
  }, [engine, markTelegramRead, persistAndRender])

  const mergeRemoteTasks = useCallback(remoteTasks => mergeTaskList(remoteTasks, true), [mergeTaskList])
  const mergeWebTasks = useCallback(webTasks => mergeTaskList(webTasks, false), [mergeTaskList])

  const telegram = useTelegram({onRemoteTasks: mergeRemoteTasks})

  useBackendEvents({
    onWebTasks: mergeWebTasks,
    onTelegramSnapshot: telegram.applyExternalStatus,
    onProviders: setProvidersInfo
  })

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
      else if (IS_LIVE && task.managed) void markBackendTaskRead(task.id).catch(() => {})
      persistAndRender()
    }
    setDetailState({open: true, task, expandPart: part})
  }, [markTelegramRead, persistAndRender])

  const closeDetail = useCallback(() => {
    setDetailState(prev => ({...prev, open: false, expandPart: null}))
  }, [])

  const acknowledgeTask = useCallback(task => {
    if (task.result && task.phase === 'Selesai') {
      task.acknowledged = true
      reviewed.current.add(task.id)
      writeStorage('ai-office-reviewed', [...reviewed.current].slice(-200))
      persistAndRender()
    }
    closeDetail()
  }, [closeDetail, persistAndRender])

  const readResult = useCallback(task => {
    task.read = true
    if (task.telegram) markTelegramRead(task)
    else if (IS_LIVE && task.managed) void markBackendTaskRead(task.id).catch(() => {})
    setReadingTask(task)
    setView('inbox')
    persistAndRender()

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

  const submitTask = useCallback(async ({text, selectedIndices, source}) => {
    if (IS_LIVE) {
      const response = await createBackendTask({text, selectedIndices, source})
      if (response.error) return {error: response.error}
      if (Array.isArray(response.created)) mergeWebTasks(response.created)
      else if (response.task) mergeWebTasks([response.task])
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
    }

    const tasks = tasksRef.current
    const stages = Handoff.sequence(text)
    const sourceReq = !stages ? Handoff.asksForSource(text) : null
    const resolvedSource = source || (sourceReq ? Handoff.latestOutput(tasks, sourceReq.author) : undefined)
    if (sourceReq && !resolvedSource) {
      return {
        error: 'Belum ada hasil ' + sourceReq.author + ' yang selesai. Selesaikan tugas ' + sourceReq.author + ' dahulu atau pilih hasil lain.'
      }
    }
    const direct = !selectedIndices.length && !resolvedSource && !stages && Handoff.directQuestion(text)
    const team = direct
      ? [0]
      : stages
        ? [AGENT_NAMES.indexOf(stages.from)]
        : selectedIndices.length
          ? [...selectedIndices]
          : sourceReq
            ? [AGENT_NAMES.indexOf(sourceReq.target)]
            : selectTeamIndices(text)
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
      const review = {
        id: crypto.randomUUID(),
        agent: AGENT_NAMES.indexOf(stages.to),
        text: stages.second,
        dependsOn: task.id,
        dependsAuthor: stages.from,
        phase: 'Antrean',
        log: [],
        read: false
      }
      recordLog(review, stages.to + ' menunggu hasil ' + stages.from + '.')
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
  }, [closeComposer, engine, mergeWebTasks, paused, persistAndRender])

  const cancelTask = useCallback(task => {
    task.phase = 'Dibatalkan'
    if (IS_LIVE && task.managed) {
      void cancelBackendTask(task.id).catch(() => {})
    } else {
      recordLog(task, 'Tugas dibatalkan.')
    }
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
    providersInfo,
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
    acknowledgeTask,
    readResult,
    openLatestUnread,
    togglePause,
    handleAgentClick,
    submitTask,
    cancelTask
  }), [
    engine, version, avatars, providersInfo, activeTask, activeStep, breakStatuses, loadError,
    paused, view, readingTask, composerState, detailState, botDialogOpen,
    telegram, selectView, openComposer, closeComposer, openTask, closeDetail,
    acknowledgeTask, readResult, openLatestUnread, togglePause, handleAgentClick, submitTask, cancelTask
  ])

  return <OfficeContext.Provider value={value}>{children}</OfficeContext.Provider>
}

export function useOffice() {
  const ctx = useContext(OfficeContext)
  if (!ctx) throw new Error('useOffice must be used inside OfficeProvider')
  return ctx
}
