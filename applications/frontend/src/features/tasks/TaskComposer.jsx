import {useEffect, useMemo, useRef, useState} from 'react'
import Handoff from '../../../../shared/handoff.js'
import {AGENT_DEFS, SPECIALIST_DEFS} from '../../constants/agents.js'
import {IS_LIVE} from '../../constants/config.js'
import {useOffice} from '../../context/OfficeContext.jsx'
import AgentAvatar from '../../components/AgentAvatar.jsx'
import Modal from '../../components/Modal.jsx'

export default function TaskComposer() {
  const {tasks, composerState, closeComposer, submitTask} = useOffice()
  const [selected, setSelected] = useState([])
  const [brief, setBrief] = useState('')
  const [sourceIndex, setSourceIndex] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const briefRef = useRef(null)

  const sourceOptions = useMemo(
    () => (composerState.open ? tasks.flatMap(Handoff.outputs) : []),
    [composerState.open, tasks]
  )

  useEffect(() => {
    if (!composerState.open) return
    setSelected(composerState.initialAgents)
    setBrief(composerState.text || '')
    setSubmitting(false)
    if (composerState.initialSource) {
      const idx = sourceOptions.findIndex(
        s => s.taskId === composerState.initialSource.taskId && s.author === composerState.initialSource.author
      )
      setSourceIndex(idx >= 0 ? String(idx) : '')
    } else setSourceIndex('')
    if (briefRef.current) {
      briefRef.current.setCustomValidity('')
      setTimeout(() => briefRef.current?.focus(), 0)
    }
  }, [composerState, sourceOptions])

  const exampleText = selected.length > 1
    ? 'Buat rencana peluncuran aplikasi pemesanan kopi untuk kantin kantor.'
    : AGENT_DEFS[selected[0] || 0].example

  const selectionText = selected.length > 1
    ? selected.length + ' agen bekerja paralel, lalu Vincent meninjau hasilnya.'
    : selected.length
      ? 'Tugas langsung untuk ' + AGENT_DEFS[selected[0]].name + '.'
      : 'Otomatis · Vincent menjawab atau memilih agen sesuai tugas.'

  function toggleAgent(agentIndex) {
    setSelected(prev => prev.includes(agentIndex) ? prev.filter(i => i !== agentIndex) : [...prev, agentIndex])
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return
    const trimmed = brief.trim()
    if (!trimmed) {
      briefRef.current?.setCustomValidity('Isi deskripsi tugas terlebih dahulu.')
      briefRef.current?.reportValidity()
      return
    }
    setSubmitting(true)
    try {
      const chosenSource = sourceIndex === '' ? undefined : sourceOptions[Number(sourceIndex)]
      const result = await submitTask({text: trimmed, selectedIndices: selected, source: chosenSource})
      if (result?.error) {
        briefRef.current?.setCustomValidity(result.error)
        briefRef.current?.reportValidity()
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal id="composer" open={composerState.open} onClose={closeComposer} titleId="composeTitle">
      <form id="form" onSubmit={handleSubmit}>
        <div className="heading">
          <h2 id="composeTitle">Tugas baru</h2>
          <button type="button" className="close" aria-label="Tutup" onClick={closeComposer}>×</button>
        </div>
        <div className="pickerHeading">
          Pilih satu atau beberapa agen
          <button type="button" id="selectAll" onClick={() => setSelected(selected.length === 4 ? [] : [1, 2, 3, 4])}>
            {selected.length === 4 ? 'Kosongkan' : 'Pilih semua'}
          </button>
        </div>
        <div id="recipient" role="group" aria-label="Penerima tugas">
          {SPECIALIST_DEFS.map((agent, idx) => {
            const agentIndex = idx + 1
            return (
              <button
                key={agent.name}
                type="button"
                className="choice"
                aria-pressed={selected.includes(agentIndex)}
                onClick={() => toggleAgent(agentIndex)}
              >
                <AgentAvatar agentIndex={agentIndex} />
                <span className="details">
                  <b>{agent.name}</b>
                  <small>{agent.role}</small>
                </span>
              </button>
            )
          })}
        </div>
        <p id="selection" aria-live="polite">{selectionText}</p>
        <label htmlFor="sourceReport">Hasil yang diteruskan</label>
        <select
          id="sourceReport"
          value={sourceIndex}
          onChange={e => {
            setSourceIndex(e.target.value)
            briefRef.current?.setCustomValidity('')
          }}
        >
          <option value="">Tanpa lampiran</option>
          {sourceOptions.map((src, i) => (
            <option key={src.reportId + '-' + i} value={String(i)}>
              {src.author} · {src.brief}
            </option>
          ))}
        </select>
        <label htmlFor="brief">Deskripsi tugas</label>
        <textarea
          ref={briefRef}
          id="brief"
          required
          maxLength={500}
          rows={4}
          placeholder="Apa yang perlu dikerjakan?"
          value={brief}
          onChange={e => {
            setBrief(e.target.value)
            e.target.setCustomValidity('')
          }}
        />
        <button
          id="suggestion"
          type="button"
          onClick={() => {
            setBrief(exampleText)
            briefRef.current?.setCustomValidity('')
            briefRef.current?.focus()
          }}
        >
          Contoh: {exampleText}
        </button>
        <small id="onlineTip">
          {IS_LIVE
            ? 'Tugas berjalan di backend lokal (tetap lanjut meski tab ditutup) dengan fallback multi-provider AI.'
            : 'Demo offline memakai contoh tersimpan. Untuk jawaban AI, jalankan Buka AI Office.cmd.'}
        </small>
        <div className="actions">
          <button className="secondary" type="button" onClick={closeComposer}>Batal</button>
          <button className="primary" disabled={submitting}>{submitting ? 'Mengirim…' : 'Kirim tugas'}</button>
        </div>
      </form>
    </Modal>
  )
}
