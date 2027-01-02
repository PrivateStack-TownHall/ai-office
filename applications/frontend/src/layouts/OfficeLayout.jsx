import {useEffect, useRef, useState} from 'react'
import {useOffice} from '../context/OfficeContext.jsx'
import {getUnreadTasks} from '../utils/taskHelpers.js'
import {useFullscreen} from '../hooks/useFullscreen.js'
import Header, {PanelTools} from '../components/Header.jsx'
import TaskNotifications from '../features/tasks/TaskNotifications.jsx'
import OfficeStage from '../office-engine/OfficeStage.jsx'
import TaskBoard from '../features/tasks/TaskBoard.jsx'
import TeamRoster from '../features/team/TeamRoster.jsx'
import ResultInbox from '../features/tasks/ResultInbox.jsx'

const compactScreen = '(max-width: 880px)'

export default function OfficeLayout({children}) {
  const {view, selectView, tasks, readingTask} = useOffice()
  const shell = useRef(null)
  const toggle = useRef(null)
  const [panelOpen, setPanelOpen] = useState(() => !matchMedia(compactScreen).matches)
  const fullscreen = useFullscreen(shell)
  const panelBeforeFullscreen = useRef(false)
  const unreadCount = getUnreadTasks(tasks).length

  useEffect(() => {
    const screen = matchMedia(compactScreen)
    const change = () => setPanelOpen(!screen.matches)
    screen.addEventListener('change', change)
    return () => screen.removeEventListener('change', change)
  }, [])

  useEffect(() => {
    if (fullscreen.active) {
      panelBeforeFullscreen.current = panelOpen
      setPanelOpen(false)
    } else if (panelBeforeFullscreen.current) {
      setPanelOpen(true)
      panelBeforeFullscreen.current = false
    }
  }, [fullscreen.active])

  useEffect(() => {
    if (readingTask) setPanelOpen(true)
  }, [readingTask])

  function closePanel() {
    setPanelOpen(false)
    toggle.current?.focus({preventScroll: true})
  }

  function handleKey(event) {
    if (event.key !== 'Escape' || event.target.closest('dialog')) return
    if (panelOpen && matchMedia(compactScreen).matches) closePanel()
  }

  return (
    <div className={fullscreen.active ? "officeShell expanded" : "officeShell"} ref={shell} onKeyDown={handleKey}>
      <Header panelOpen={panelOpen} toggleRef={toggle} onToggle={() => panelOpen ? closePanel() : setPanelOpen(true)} />
      <TaskNotifications />
      <main className={panelOpen ? 'panelOpen' : ''}>
        <OfficeStage fullscreen={fullscreen} />
        {panelOpen && <button className="panelBackdrop" tabIndex={-1} aria-label="Tutup panel kerja" onClick={closePanel} />}
        <aside id="panel" aria-label="Panel kerja" inert={!panelOpen}>
          <PanelTools />
          <nav id="tabs" aria-label="Panel kantor">
            <button type="button" aria-pressed={view === 'board'} onClick={() => selectView('board')}>
              Tugas aktif
            </button>
            <button type="button" aria-pressed={view === 'roster'} onClick={() => selectView('roster')}>
              Tim agen
            </button>
            <button type="button" aria-pressed={view === 'inbox'} onClick={() => selectView('inbox')}>
              Hasil {unreadCount > 0 && <span id="unread">{unreadCount}</span>}
            </button>
          </nav>
          <div className="panelContent" key={view}>
            {view === 'board' && <TaskBoard />}
            {view === 'roster' && <TeamRoster />}
            {view === 'inbox' && <ResultInbox />}
          </div>
        </aside>
      </main>
      {children}
    </div>
  )
}
