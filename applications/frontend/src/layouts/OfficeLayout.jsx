import {useOffice} from '../context/OfficeContext.jsx'
import {getUnreadTasks} from '../utils/taskHelpers.js'
import Header from '../components/Header.jsx'
import OfficeStage from '../office-engine/OfficeStage.jsx'
import TaskBoard from '../features/tasks/TaskBoard.jsx'
import TeamRoster from '../features/team/TeamRoster.jsx'
import ResultInbox from '../features/tasks/ResultInbox.jsx'

export default function OfficeLayout({children}) {
  const {view, selectView, tasks} = useOffice()
  const unreadCount = getUnreadTasks(tasks).length

  return (
    <>
      <Header />
      <main>
        <OfficeStage />
        <aside id="panel">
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
          {view === 'board' && <TaskBoard />}
          {view === 'roster' && <TeamRoster />}
          {view === 'inbox' && <ResultInbox />}
        </aside>
      </main>
      {children}
    </>
  )
}
