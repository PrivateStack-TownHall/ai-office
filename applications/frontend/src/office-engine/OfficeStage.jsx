import {useEffect, useRef, useState} from 'react'
import {AGENT_DEFS} from '../constants/agents.js'
import {IDLE_MESSAGE} from '../constants/config.js'
import {useOffice} from '../context/OfficeContext.jsx'
import {useFullscreen} from '../hooks/useFullscreen.js'
import {ROOMS} from '../constants/rooms.js'
import {getAgentStatus, getLatestMessage, getUnreadTasks} from '../utils/taskHelpers.js'
import PixelIcon from '../components/PixelIcon.jsx'
import ActivityTimeline from '../features/tasks/ActivityTimeline.jsx'

export default function OfficeStage() {
  const {
    engine,
    tasks,
    activeTask,
    activeStep,
    breakStatuses,
    paused,
    togglePause,
    loadError,
    handleAgentClick,
    openLatestUnread
  } = useOffice()
  const stageRef = useRef(null)
  const actorRefs = useRef(AGENT_DEFS.map(() => ({})))
  const [showRooms, setShowRooms] = useState(false)
  const [showTimeline, setShowTimeline] = useState(false)
  const {enabled: fullscreenEnabled, active: fullscreenActive, toggle: toggleFullscreen} = useFullscreen(stageRef)

  useEffect(() => {
    AGENT_DEFS.forEach((agent, index) => {
      const refs = actorRefs.current[index]
      if (refs.button) {
        refs.button.style.left = agent.x + '%'
        refs.button.style.top = agent.y + '%'
        refs.button.style.zIndex = String(Math.round(agent.y))
      }
      engine.attachActor(index, refs)
    })
    engine.start()
    return () => engine.stop()
  }, [engine])

  // Toggle status classes imperatively so React re-renders never wipe engine classes (moving/talking/carrying/coffee).
  useEffect(() => {
    AGENT_DEFS.forEach((_, index) => {
      const button = actorRefs.current[index].button
      if (!button) return
      const st = getAgentStatus(index, {
        activeTask,
        activeStep,
        tasks,
        breakStatus: breakStatuses[index]
      })
      button.classList.toggle('busy', st.busy)
      button.classList.toggle('reported', st.reported)
      button.classList.toggle('waiting', st.waiting)
      button.classList.toggle('onBreak', st.onBreak)
    })
  }, [activeTask, activeStep, tasks, breakStatuses])

  const unreadCount = getUnreadTasks(tasks).length
  const statusText = loadError || getLatestMessage(tasks, activeTask, paused, IDLE_MESSAGE)
  const fullscreenLabel = fullscreenActive ? 'Keluar dari layar penuh' : 'Layar penuh'

  return (
    <div ref={stageRef} className={'stage' + (paused ? ' paused' : '')} id="stage">
      <div className={'scene' + (showRooms ? ' showRooms' : '')} id="scene">
        <img
          className="room"
          alt="Denah kantor pixel art dengan kantor Vincent di kiri atas, papan delegasi di tengah, dan ruang kerja agen di sekelilingnya"
          src="/assets/floor-plans/briefing.png"
        />
        {ROOMS.map(([text, x, y]) => (
          <span key={text} className="roomName" style={{left: x + '%', top: y + '%'}}>
            {text}
          </span>
        ))}
        <button
          id="mailbox"
          hidden={unreadCount === 0}
          title={unreadCount + ' hasil belum dibaca. Buka hasil terbaru.'}
          aria-label={unreadCount + ' hasil belum dibaca. Buka hasil terbaru.'}
          onClick={openLatestUnread}
        >
          <PixelIcon name="mail" />
          <span id="mailCount">{unreadCount}</span>
        </button>
        {AGENT_DEFS.map((agent, index) => (
          <button
            key={agent.name}
            type="button"
            ref={el => { actorRefs.current[index].button = el }}
            className="actor"
            aria-label={'Beri tugas kepada ' + agent.name}
            onClick={() => handleAgentClick(index)}
          >
            <canvas ref={el => { actorRefs.current[index].canvas = el }} />
            <PixelIcon name="mug" className="mug" aria-hidden="true" />
            <span className="label"><i className="dot" />{agent.name}</span>
            <span ref={el => { actorRefs.current[index].bubble = el }} className="bubble" hidden />
            {index === 0 && (
              <span ref={el => { actorRefs.current[index].pointer = el }} className="pointer" />
            )}
          </button>
        ))}
      </div>

      <div className="stagebar">
        <button
          type="button"
          className="info"
          id="activity"
          aria-expanded={showTimeline}
          aria-controls="timeline"
          title={'Riwayat aktivitas · ' + statusText}
          onClick={() => setShowTimeline(v => !v)}
        >
          <PixelIcon name="mail" aria-hidden="true" />
          <span id="message" role="status">{statusText}</span>
          <span className="chevron" aria-hidden="true">⌄</span>
        </button>
        <div className="controls">
          <button
            type="button"
            id="roomToggle"
            className="control"
            aria-label="Nama ruang"
            title="Nama ruang"
            aria-pressed={showRooms}
            onClick={() => setShowRooms(v => !v)}
          >
            <PixelIcon name="plan" />
            <span>Nama ruang</span>
          </button>
          <button
            type="button"
            id="pause"
            className="control"
            aria-label={paused ? 'Lanjutkan animasi' : 'Jeda animasi'}
            title={paused ? 'Lanjutkan animasi' : 'Jeda animasi'}
            onClick={togglePause}
          >
            <PixelIcon name={paused ? 'play' : 'pause'} />
          </button>
          <button
            type="button"
            id="fullscreen"
            className="control"
            aria-label={fullscreenLabel}
            title={fullscreenLabel}
            hidden={!fullscreenEnabled}
            onClick={toggleFullscreen}
          >
            <PixelIcon name="expand" />
          </button>
        </div>
      </div>

      {showTimeline && <ActivityTimeline />}
    </div>
  )
}
