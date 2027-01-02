import {IS_LIVE, LIVE_ORIGIN} from '../constants/config.js'
import {useOffice} from '../context/OfficeContext.jsx'
import {useClock} from '../hooks/useClock.js'
import PixelIcon from './PixelIcon.jsx'

const PROVIDER_LABELS = {
  codex: 'Codex',
  gemini: 'Gemini',
  'openai-compatible': 'OpenAI'
}

function formatModeLabel(providersInfo) {
  if (!IS_LIVE) return 'Demo offline'
  const active = providersInfo?.active || []
  if (!active.length) return 'AI · Codex'
  return 'AI · ' + active.map(name => PROVIDER_LABELS[name] || name).join(' + ')
}

export default function Header({panelOpen, toggleRef, onToggle}) {
  const label = panelOpen ? 'Tutup panel kerja' : 'Buka panel kerja'
  return (
    <header>
      <div className="brand">
        <PixelIcon name="office" aria-hidden="true" />
        <h1>AI <span>Office</span></h1>
      </div>
      <button ref={toggleRef} className="panelToggle" type="button" aria-controls="panel"
        aria-expanded={panelOpen} onClick={onToggle} aria-label={label} title={label}>
        <PixelIcon name="panel" aria-hidden="true" />
        <span>Panel kerja</span>
        <span className="panelArrow" aria-hidden="true">›</span>
      </button>
    </header>
  )
}

export function PanelTools() {
  const clock = useClock()
  const {telegram, providersInfo, setBotDialogOpen, openComposer} = useOffice()
  return (
    <div className="panelTools">
      <div className="tools">
        {!IS_LIVE && <a id="liveLink" href={LIVE_ORIGIN + '/'}>Buka versi AI</a>}
        <span className="mode" id="mode">{formatModeLabel(providersInfo)}</span>
        <time id="clock">{clock}</time>
        {IS_LIVE && (
          <button type="button" id="telegram" className={telegram.botState.connected ? 'connected' : ''}
            onClick={() => setBotDialogOpen(true)}>
            <span className="dot" />Telegram
          </button>
        )}
      </div>
      <button type="button" className="primary" id="new" onClick={() => openComposer()}>
        <span className="plus">+</span> Tugas baru
      </button>
    </div>
  )
}
