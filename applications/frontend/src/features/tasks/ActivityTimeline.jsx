import {useOffice} from '../../context/OfficeContext.jsx'
import {formatEventClock, formatFullDateTime} from '../../utils/formatTime.js'
import {getTimelineEvents} from '../../utils/taskHelpers.js'
import Modal from '../../components/Modal.jsx'
import DialogHeading from '../../components/DialogHeading.jsx'
import EmptyState from '../../components/EmptyState.jsx'

export default function ActivityTimeline({open, onClose}) {
  const {tasks, openTask} = useOffice()
  const events = open ? getTimelineEvents(tasks) : []

  function showTask(task) {
    onClose()
    openTask(task)
  }

  return (
    <Modal id="timeline" open={open} onClose={onClose} titleId="timelineTitle">
      <DialogHeading title="Riwayat aktivitas" titleId="timelineTitle"
        closeLabel="Tutup riwayat aktivitas" onClose={onClose} />
      <div id="entries">
        {!events.length && <EmptyState text="Belum ada aktivitas tugas" />}
        {events.map((event, index) => (
          <button key={event.task.id + '-' + index} type="button" className="event" onClick={() => showTask(event.task)}>
            <time title={formatFullDateTime(event.time)}>{formatEventClock(event.time)}</time>
            <span>
              {event.text}
              <small>{event.task.text}</small>
            </span>
          </button>
        ))}
      </div>
    </Modal>
  )
}
