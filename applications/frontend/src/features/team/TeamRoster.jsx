import {AGENT_DEFS} from '../../constants/agents.js'
import {useOffice} from '../../context/OfficeContext.jsx'
import {getAgentStatus} from '../../utils/taskHelpers.js'
import AgentAvatar from '../../components/AgentAvatar.jsx'
import PixelIcon from '../../components/PixelIcon.jsx'

export default function TeamRoster() {
  const {activeTask, activeStep, tasks, breakStatuses, handleAgentClick} = useOffice()

  return (
    <section id="roster">
      <div id="team">
        {AGENT_DEFS.map((agent, index) => {
          const st = getAgentStatus(index, {
            activeTask,
            activeStep,
            tasks,
            breakStatus: breakStatuses[index]
          })
          const className = [
            'member',
            st.busy && 'busy',
            st.reported && 'reported',
            st.waiting && 'waiting',
            st.onBreak && 'onBreak'
          ].filter(Boolean).join(' ')
          return (
            <button key={agent.name} type="button" className={className} onClick={() => handleAgentClick(index)}>
              <AgentAvatar agentIndex={index} />
              <span className="details">
                <b>
                  {agent.name}
                  {index === 0 && <PixelIcon name="crown" />}
                </b>
                <small>{agent.role}</small>
              </span>
              <span className="status">
                <i className="dot" />
                <span>{st.label}</span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
