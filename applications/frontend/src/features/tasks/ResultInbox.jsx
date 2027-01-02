import {useEffect, useRef} from 'react'
import {IS_LIVE} from '../../constants/config.js'
import {useOffice} from '../../context/OfficeContext.jsx'
import {getResultTitle} from '../../utils/taskHelpers.js'
import EmptyState from '../../components/EmptyState.jsx'
import TaskCard from './TaskCard.jsx'

export default function ResultInbox() {
  const {tasks, readingTask, setReadingTask, openTask} = useOffice()
  const answerRef = useRef(null)

  useEffect(() => {
    if (readingTask && answerRef.current) answerRef.current.scrollTop = 0
  }, [readingTask])

  const finished = tasks.filter(t => t.result || t.error || t.phase === 'Dibatalkan')
  const providerMeta = readingTask?.provider
    ? (readingTask.model ? readingTask.provider + ' · ' + readingTask.model : readingTask.provider)
    : ''

  return (
    <section id="inbox">
      {readingTask ? (
        <div id="reading">
          <button type="button" id="back" onClick={() => setReadingTask(null)}>← Semua hasil</button>
          <h2 id="subject">{readingTask.text}</h2>
          <div className="preview">
            <strong id="author">
              {getResultTitle(readingTask, IS_LIVE)}
              {providerMeta && <span className="providerTag">{providerMeta}</span>}
            </strong>
            <p ref={answerRef} id="answer">{readingTask.result}</p>
          </div>
          <button type="button" className="secondary wide" id="fullResult" onClick={() => openTask(readingTask)}>
            Detail tugas →
          </button>
        </div>
      ) : (
        <div id="results">
          {!finished.length && <EmptyState text="Belum ada hasil" />}
          {finished.map(task => <TaskCard key={task.id} task={task} />)}
        </div>
      )}
    </section>
  )
}
