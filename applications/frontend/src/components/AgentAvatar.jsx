import {AGENT_DEFS} from '../constants/agents.js'
import {useOffice} from '../context/OfficeContext.jsx'

export default function AgentAvatar({agentIndex, id}) {
  const {avatars} = useOffice()
  const agent = AGENT_DEFS[agentIndex]
  return (
    <img
      id={id}
      src={avatars[agentIndex] || undefined}
      alt=""
      style={{'--tint': agent.tint}}
    />
  )
}
