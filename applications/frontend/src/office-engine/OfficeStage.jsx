import {useEffect, useRef, useState} from 'react'
import {AGENT_DEFS} from '../constants/agents.js'
import {IDLE_MESSAGE} from '../constants/config.js'
import {useOffice} from '../context/OfficeContext.jsx'

import {ROOMS} from '../constants/rooms.js'
import {getAgentStatus, getLatestMessage, getUnreadTasks} from '../utils/taskHelpers.js'
import PixelIcon from '../components/PixelIcon.jsx'
import {NPC_STATIONS} from './npcStations.js'
import ActivityTimeline from '../features/tasks/ActivityTimeline.jsx'

export default function OfficeStage({fullscreen}) {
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

  const actorRefs = useRef(AGENT_DEFS.map(() => ({})))
  const [visitMessage, setVisitMessage] = useState('')
  const visitTimer = useRef(null)
  useEffect(() => () => clearTimeout(visitTimer.current), [])

  function visitNpc(station) {
    setVisitMessage(engine.requestNpcVisit(station))
    clearTimeout(visitTimer.current)
    visitTimer.current = setTimeout(() => setVisitMessage(''), 3200)
  }

  const [showRooms, setShowRooms] = useState(false)
  const [showTimeline, setShowTimeline] = useState(false)
  const {active: fullscreenActive, toggle: toggleFullscreen} = fullscreen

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
  const statusText = loadError || visitMessage || getLatestMessage(tasks, activeTask, paused, IDLE_MESSAGE)
  const fullscreenLabel = fullscreenActive ? 'Keluar dari layar penuh' : 'Layar penuh'

  return (
    <div className={'stage' + (paused ? ' paused' : '')} id="stage">
      <div className="mapFrame">
        <div className={'scene' + (showRooms ? ' showRooms' : '')} id="scene">
          <img
            className="room"
            alt="Denah kantor dengan Harbour Bridge di jendela kiri dan Opera House di kanan. Dua sofa tiga dudukan menghadap jendela. Papan delegasi di tengah dan pantry di bawahnya."
            src="/assets/floor-plans/briefing-sydney.png?v=2"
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
          {Object.entries(NPC_STATIONS).map(([station, npc]) => (
            <button key={station} type="button" className={'npc ' + station}
              ref={el => engine.attachNpc(station, el)}
              style={{left: npc.x + '%', top: npc.y + '%', zIndex: Math.round(npc.y)}}
              title={npc.role + ' · Ajak ngobrol ' + npc.name}
              aria-label={'Ajak ngobrol ' + npc.name + ', ' + npc.role}
              onClick={() => visitNpc(station)}>
              <span className="npcSprite" aria-hidden="true"
                style={{backgroundImage: 'url(/assets/sprites/' + npc.name.toLowerCase() + '.png)'}} />
              <span className="label">{npc.name} · {npc.role}</span>
            </button>
          ))}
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
              <canvas className="expression" aria-hidden="true"
                ref={el => { actorRefs.current[index].expressionCanvas = el }} />
              <PixelIcon name="mug" className="mug" aria-hidden="true" />
              <span className="label"><i className="dot" />{agent.name}</span>
              {index === 0 && (
                <span ref={el => { actorRefs.current[index].pointer = el }} className="pointer" />
              )}
            </button>
          ))}
          <span className="bubble" ref={engine.attachBubble} hidden />
        </div>
      </div>

      <div className="stagebar">
        <button
          type="button"
          className="info"
          id="activity"
          aria-haspopup="dialog"
          aria-label="Buka riwayat aktivitas"
          aria-controls="timeline"
          title={'Riwayat aktivitas · ' + statusText}
          onClick={() => setShowTimeline(true)}
        >
          <PixelIcon name="mail" aria-hidden="true" />
          <span id="message" role="status">{statusText}</span>
          <span className="chevron" aria-hidden="true">›</span>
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
            aria-pressed={fullscreenActive}
            onClick={toggleFullscreen}
          >
            <PixelIcon name={fullscreenActive ? 'shrink' : 'expand'} />
          </button>
        </div>
      </div>

      <ActivityTimeline open={showTimeline} onClose={() => setShowTimeline(false)} />
    </div>
  )
}
