import {useRef, useState} from 'react'
import {useOffice} from '../../context/OfficeContext.jsx'
import Modal from '../../components/Modal.jsx'

export default function TelegramDialog() {
  const {botDialogOpen, setBotDialogOpen, telegram} = useOffice()
  const {botState, botError, submitting, submitToken, renewLink} = telegram
  const [replacing, setReplacing] = useState(false)
  const [token, setToken] = useState('')
  const tokenRef = useRef(null)

  const showForm = !botState.username || replacing
  const address = botState.username ? 'https://t.me/' + botState.username : ''
  const statusText = botState.username
    ? (botState.connected
      ? '@' + botState.username + ' terhubung ke Vincent.'
      : botState.link
        ? 'Buka @' + botState.username + ' dan tekan Start untuk memasangkan akun. Tautan berlaku 10 menit.'
        : 'Tautan kedaluwarsa. Buat tautan baru untuk melanjutkan.')
    : ''

  function handleClose() {
    setToken('')
    setReplacing(false)
    setBotDialogOpen(false)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const ok = await submitToken(token, replacing)
    if (ok) {
      setToken('')
      if (replacing) setReplacing(false)
    }
  }

  return (
    <Modal id="botDialog" open={botDialogOpen} onClose={handleClose} titleId="botTitle">
      <div className="heading">
        <h2 id="botTitle">Telegram</h2>
        <button type="button" className="close" aria-label="Tutup" onClick={handleClose}>×</button>
      </div>

      {showForm ? (
        <form id="botForm" onSubmit={handleSubmit}>
          {!replacing ? (
            <p id="createBotHint">
              Buat bot khusus AI Office lewat{' '}
              <a href="https://t.me/BotFather" target="_blank" rel="noopener noreferrer">@BotFather</a>{' '}
              dengan perintah <b>/newbot</b>.
            </p>
          ) : (
            <p id="replaceBotHint">Masukkan token baru untuk @{botState.username}.</p>
          )}
          <label htmlFor="botToken">Token bot</label>
          <input
            ref={tokenRef}
            type="password"
            id="botToken"
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="Tempel token dari BotFather"
            value={token}
            onChange={e => setToken(e.target.value)}
          />
          <small>Token disimpan terenkripsi di komputer ini.</small>
          <div className="actions">
            {replacing && (
              <button
                type="button"
                id="cancelReplace"
                className="secondary"
                onClick={() => { setToken(''); setReplacing(false) }}
              >
                Batal
              </button>
            )}
            <button id="connectBot" className="primary" disabled={submitting}>
              {replacing ? 'Simpan token baru' : 'Hubungkan bot'}
            </button>
          </div>
        </form>
      ) : (
        <div id="botInfo">
          <p id="botStatus">{statusText}</p>
          {(botState.connected || botState.link) && (
            <a id="botLink" className="primary" href={botState.link || address} target="_blank" rel="noopener noreferrer">
              Buka Telegram
            </a>
          )}
          {!botState.connected && (
            <button type="button" id="renewLink" className="secondary" onClick={renewLink}>
              Buat tautan baru
            </button>
          )}
          {botState.connected && (
            <button
              type="button"
              id="replaceBot"
              className="secondary"
              onClick={() => {
                setToken('')
                setReplacing(true)
                setTimeout(() => tokenRef.current?.focus(), 0)
              }}
            >
              Ganti token
            </button>
          )}
          {botState.connected && (
            <p id="botExample">
              Kirim pesan pribadi ke bot untuk memberi tugas. Contoh “Jacky dan Clarisa, buat konsep poster kopi pagi.”
            </p>
          )}
        </div>
      )}

      <p id="botError" role="status">{botError}</p>
    </Modal>
  )
}
