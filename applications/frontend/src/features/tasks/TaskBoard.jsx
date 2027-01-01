import {AGENT_DEFS} from '../../constants/agents.js'
import {useOffice} from '../../context/OfficeContext.jsx'
import {partStatus} from '../../utils/taskHelpers.js'
import AgentAvatar from '../../components/AgentAvatar.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import TaskCard from './TaskCard.jsx'

export default function TaskBoard() {
  const {tasks, activeTask, openTask, readResult} = useOffice()
  const waiting = tasks.filter(task => task !== activeTask && (task.phase === 'Antrean' || (task.telegram && !task.result && !task.error)))
  const recent = !activeTask ? tasks.find(t => t.result || t.error) : null

  const parts = activeTask && !activeTask.direct
    ? (activeTask.parts || [{agent: activeTask.agent, delivered: Boolean(activeTask.result)}])
    : []
  const received = parts.filter(p => p.delivered).length
  const waitingFor = parts.filter(p => !p.delivered && !p.error).map(p => AGENT_DEFS[p.agent].name)
  const managerNote = activeTask && !activeTask.direct
    ? (activeTask.phase === 'Bekerja' && waitingFor.length
      ? 'Menunggu ' + new Intl.ListFormat('id').format(waitingFor)
      : (activeTask.log.at(-1) || '').replace(/^Vincent /, ''))
    : ''

  return (
    <section id="board">
      <div id="focusTask">
        {!activeTask ? (
          <>
            {!waiting.length && <EmptyState text="Belum ada tugas aktif" />}
            {recent && (
              <>
                <h2 id="latest">Hasil terakhir</h2>
                <TaskCard task={recent} />
              </>
            )}
          </>
        ) : (
          <>
            <div className="phase">
              {activeTask.direct
                ? 'Vincent menjawab'
                : (activeTask.telegram ? 'Telegram · ' : '') +
                  (activeTask.phase === 'Bekerja' ? 'Tim sedang bekerja' : activeTask.phase === 'Review' ? 'Vincent sedang meninjau' : activeTask.phase)}
            </div>
            <h2>{activeTask.text}</h2>
            {activeTask.direct ? (
              <button type="button" onClick={() => openTask(activeTask)}>Detail pertanyaan</button>
            ) : (
              <>
                <div className="line">
                  <strong>Laporan masuk</strong>
                  <span>{received} dari {parts.length}</span>
                </div>
                <div className="track" aria-hidden="true">
                  {parts.map((part, idx) => (
                    <i key={part.id || idx} className={part.delivered ? 'done' : ''} />
                  ))}
                </div>
                {parts.map((part, idx) => {
                  const agent = AGENT_DEFS[part.agent]
                  const state = activeTask.parts ? partStatus(part) : (part.delivered ? 'Diterima' : activeTask.phase)
                  return (
                    <button
                      key={part.id || idx}
                      type="button"
                      className={'member' + (part.delivered ? ' reported' : '')}
                      onClick={() => openTask(activeTask, part)}
                    >
                      <AgentAvatar agentIndex={part.agent} />
                      <span className="details">
                        <b>{agent.name}</b>
                        <small>{agent.role}</small>
                      </span>
                      <span className="status">
                        <i className="dot" />
                        <span>{state}</span>
                      </span>
                    </button>
                  )
                })}
                <div className="manager">
                  <AgentAvatar agentIndex={0} />
                  <div>
                    <b>Vincent</b>
                    {managerNote}
                  </div>
                </div>
                <button
                  type="button"
                  className="secondary wide"
                  onClick={() => activeTask.result ? readResult(activeTask) : openTask(activeTask)}
                >
                  {activeTask.result ? 'Buka hasil →' : activeTask.parts ? 'Buka laporan tim →' : 'Detail tugas →'}
                </button>
              </>
            )}
          </>
        )}
      </div>

      {waiting.length > 0 && (
        <>
          <h2 id="queueTitle">Antrean</h2>
          <div id="list">
            {waiting.toReversed().map(task => <TaskCard key={task.id} task={task} />)}
          </div>
        </>
      )}
    </section>
  )
}
