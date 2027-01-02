import {useEffect, useRef, useState} from 'react'
import {useOffice} from '../../context/OfficeContext.jsx'
import {AGENT_DEFS} from '../../constants/agents.js'

export default function TaskNotifications() {
  const {tasks, version, openTask, detailState, composerState, botDialogOpen} = useOffice()
  const started = useRef(Date.now())
  const seen = useRef(new Set())
  const [queue, setQueue] = useState([])
  const current = queue[0]
  const blocked = detailState.open || composerState.open || botDialogOpen

  useEffect(() => {
    const notices = []
    for (const task of tasks.toReversed()) {
      const failed = task.phase === 'Gagal'
      if (!failed && !(task.phase === 'Selesai' && task.result)) continue
      if (seen.current.has(task.id)) continue
      seen.current.add(task.id)
      // A first snapshot includes old reports. Only announce new completions.
      const completedAt = task.times?.at(-1) || task.updatedAt || 0
      if (completedAt < started.current || task.read || task.acknowledged) continue
      notices.push({task, failed})
    }
    if (notices.length) setQueue(previous => [...previous, ...notices])
  }, [tasks, version])

  useEffect(() => {
    if (!current || blocked) return
    const timer = setTimeout(() => setQueue(previous => previous.slice(1)), 6500)
    return () => clearTimeout(timer)
  }, [current, blocked])

  if (!current || blocked) return null
  const {task, failed} = current
  const dismiss = () => setQueue(previous => previous.slice(1))
  return (
    <div className={'taskNotice' + (failed ? ' failed' : '')} role="status">
      <button type="button" className="noticeBody" onClick={() => { dismiss(); openTask(task) }}>
        <span className="noticeMark" aria-hidden="true">{failed ? '!' : '✓'}</span>
        <span>
          <strong>{failed ? 'Tugas gagal' : 'Tugas selesai'} · {task.telegram ? 'Telegram' : AGENT_DEFS[task.agent].name}</strong>
          <small>{task.text}</small>
        </span>
      </button>
      <button type="button" className="close" aria-label="Tutup notifikasi" onClick={dismiss}>×</button>
    </div>
  )
}
