import {useEffect, useRef, useState} from 'react'
import Handoff from '../../../../shared/handoff.js'
import {AGENT_DEFS} from '../../constants/agents.js'
import {IS_LIVE} from '../../constants/config.js'
import {useOffice} from '../../context/OfficeContext.jsx'
import {copyText} from '../../utils/clipboard.js'
import {getResultTitle, isFinishedPhase, partStatus} from '../../utils/taskHelpers.js'
import AgentAvatar from '../../components/AgentAvatar.jsx'
import Modal from '../../components/Modal.jsx'

export default function TaskDetailModal() {
  const {detailState, closeDetail, cancelTask, openComposer} = useOffice()
  const {open, task, expandPart} = detailState
  const [copyLabel, setCopyLabel] = useState('Salin hasil')
  const [eventsOpen, setEventsOpen] = useState(false)
  const resultRef = useRef(null)
  const partRefs = useRef([])

  useEffect(() => {
    if (!open || !task) return
    setCopyLabel('Salin hasil')
    setEventsOpen(!task.result && !task.error)
    if (expandPart && task.parts) {
      const idx = task.parts.indexOf(expandPart)
      const row = partRefs.current[idx]
      if (row) {
        row.open = true
        row.scrollIntoView({block: 'nearest'})
      }
    }
  }, [open, task, expandPart])

  useEffect(() => {
    if (open && task?.result && !task.parts) setEventsOpen(false)
  }, [open, task?.result])

  const agent = task ? AGENT_DEFS[task.agent] : null
  const finished = task ? isFinishedPhase(task.phase) : false

  function handleDelegate() {
    const reports = Handoff.outputs(task)
    const source = reports.find(r => r.author === 'Marco') || reports.at(-1)
    if (!source) return
    closeDetail()
    openComposer(
      source.author === 'Marco' ? 4 : 0,
      'Tinjau hasil ' + source.author + ' sesuai brief awal dan berikan rekomendasi.',
      source
    )
  }

  function handleRepeat() {
    closeDetail()
    openComposer(task.parts?.map(p => p.agent) ?? task.agent, task.text, task.source)
  }

  return (
    <Modal id="detail" open={open && Boolean(task)} onClose={closeDetail} titleId="detailTitle">
      {task && agent && (
        <>
          <div className="heading">
            <h2 id="detailTitle">Detail tugas</h2>
            <button type="button" className="close" aria-label="Tutup" onClick={closeDetail}>×</button>
          </div>
          <div id="description">{task.text}</div>
          <div className="profile">
            <AgentAvatar agentIndex={task.agent} id="avatar" />
            <div className="details">
              <b id="name">{agent.name}</b>
              <small id="role">{agent.role}</small>
            </div>
            <span id="phase" className="status">{task.phase}</span>
          </div>
          {(task.result || task.error) && (
            <div id="resultBox">
              <div className="heading">
                <strong id="resultTitle">{getResultTitle(task, IS_LIVE)}</strong>
                {task.result && (
                  <button
                    type="button"
                    id="copy"
                    onClick={async () => setCopyLabel(await copyText(task.result, resultRef.current))}
                  >
                    {copyLabel}
                  </button>
                )}
              </div>
              <div ref={resultRef} id="result" role="status">{task.result || task.error || ''}</div>
            </div>
          )}
          <div id="reports">
            {task.parts?.map((part, i) => {
              const status = task.phase === 'Dibatalkan' && !part.delivered ? 'Dibatalkan' : partStatus(part)
              return (
                <details key={part.id || i} ref={el => { partRefs.current[i] = el }}>
                  <summary>
                    {AGENT_DEFS[part.agent].name}
                    <span>{status}</span>
                  </summary>
                  <p>{part.error || (part.delivered ? part.answer : status)}</p>
                </details>
              )
            })}
          </div>
          <details id="events" open={eventsOpen} onToggle={e => setEventsOpen(e.currentTarget.open)}>
            <summary>Riwayat tugas</summary>
            <ol id="log">
              {task.log.map((text, idx) => <li key={idx}>{text}</li>)}
            </ol>
          </details>
          <div className="actions">
            {!finished && !task.telegram && (
              <button type="button" className="secondary" id="cancel" onClick={() => cancelTask(task)}>
                Batalkan tugas
              </button>
            )}
            {task.result && task.phase === 'Selesai' && (
              <button type="button" className="primary" id="delegate" onClick={handleDelegate}>
                Delegasikan hasil
              </button>
            )}
            {finished && !task.telegram && (
              <button type="button" className="secondary" id="repeat" onClick={handleRepeat}>
                {task.error ? 'Coba lagi' : 'Ulangi tugas'}
              </button>
            )}
          </div>
        </>
      )}
    </Modal>
  )
}
