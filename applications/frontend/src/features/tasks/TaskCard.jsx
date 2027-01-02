import {AGENT_DEFS} from '../../constants/agents.js'
import {useOffice} from '../../context/OfficeContext.jsx'
import AgentAvatar from '../../components/AgentAvatar.jsx'

export default function TaskCard({task}) {
  const {readResult, openTask} = useOffice()
  const agent = AGENT_DEFS[task.agent]
  const unread = Boolean(task.result && !task.read)

  return (
    <button
      type="button"
      className={'task' + (unread ? ' unread' : '')}
      onClick={() => task.result ? readResult(task) : openTask(task)}
    >
      <AgentAvatar agentIndex={task.agent} />
      <span className="details">
        <b>{task.text}</b>
        <small>{(task.telegram ? 'Telegram · ' : '') + agent.name + ' · ' + (task.acknowledged ? 'Sudah diperiksa' : task.phase)}</small>
      </span>
      {unread && <span className="read">Baru</span>}
    </button>
  )
}
