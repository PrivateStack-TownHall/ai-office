import {useOffice} from '../../context/OfficeContext.jsx'
import {formatEventClock, formatFullDateTime} from '../../utils/formatTime.js'
import {getTimelineEvents} from '../../utils/taskHelpers.js'
import EmptyState from '../../components/EmptyState.jsx'

export default function ActivityTimeline() {
  const {tasks, openTask} = useOffice()
  const events = getTimelineEvents(tasks)

  return (
    <div id="timeline">
      <h2>Riwayat aktivitas</h2>
      <div id="entries">
        {!events.length && <EmptyState text="Belum ada aktivitas tugas" />}
        {events.map((event, index) => (
          <button key={event.task.id + '-' + index} type="button" className="event" onClick={() => openTask(event.task)}>
            <time title={formatFullDateTime(event.time)}>{formatEventClock(event.time)}</time>
            <span>
              {event.text}
              <small>{event.task.text}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
