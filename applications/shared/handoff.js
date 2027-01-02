// Shared by the browser build and the backend/Telegram bridge.
const Handoff = (() => {
  const agentDefs = typeof Agents !== 'undefined' ? Agents : require('./agents.js')
  const {names, specialists, descriptions: roles, roster, selectTeam} = agentDefs

  function outputs(task) {
    if (!task || task.phase !== 'Selesai' || !task.result || task.error) return []
    const members = (task.parts || []).filter(part => part.delivered && part.answer)
    const report = (agent, result, reportId) => ({taskId: task.id, reportId, author: names[agent], brief: task.text, result})
    return [...members.map(part => report(part.agent, part.answer, part.id)), report(task.agent, task.result, task.id)]
  }

  function findFirstSpecialist(segment) {
    let best = null
    for (const name of specialists) {
      const match = new RegExp('\\b' + name + '\\b', 'i').exec(segment)
      if (match && (!best || match.index < best.index)) {
        best = {name, index: match.index}
      }
    }
    return best?.name || null
  }

  function sequence(text) {
    const steps = String(text || '').split(/\s*[,;]?\s+\b(?:lalu|kemudian|setelah itu|setelah selesai|setelahnya)\b\s*[,;]?\s*/i)
    if (steps.length !== 2) return null
    const from = findFirstSpecialist(steps[0])
    const to = findFirstSpecialist(steps[1])
    if (!from || !to || from === to) return null
    return {first: steps[0].trim(), second: steps[1].trim(), from, to}
  }

  function asksForSource(text) {
    const input = String(text || '')
    const actionPattern = /\b(?:cek|periksa|review|tinjau|uji|audit|evaluasi|lanjutkan|kembangkan|perbaiki|ubah|implementasikan|buatkan|buat|desain|gunakan|pakai)\b/i
    if (!actionPattern.test(input)) return null
    const author = specialists.find(name =>
      new RegExp('\\b(?:hasil|kode|codingan|pekerjaan|laporan|riset|desain|konsep|tulisan|artikel|skenario|usulan)\\b.{0,35}\\b' + name + '\\b', 'i').test(input) ||
      new RegExp('\\b' + name + '\\b.{0,35}\\b(?:tadi|sebelumnya)\\b', 'i').test(input)
    )
    if (!author) return null
    const explicitOther = specialists.find(name => name !== author && new RegExp('\\b' + name + '\\b', 'i').test(input))
    if (explicitOther) return {author, target: explicitOther}
    const inferred = selectTeam(input).find(name => name !== author)
    return {author, target: inferred || 'Leticia'}
  }

  function asksForMarco(text) {
    return asksForSource(text)?.author === 'Marco'
  }

  function latestOutput(tasks, author) {
    for (const task of tasks) {
      const result = outputs(task).find(report => report.author === author)
      if (result) return result
    }
    return undefined
  }

  function latestMarco(tasks) {
    return latestOutput(tasks, 'Marco')
  }

  function officeAnswer(text) {
    if (/^(?:vincent[, ]+)?(?:siapa(?: itu)?|apa (?:peran|tugas|keahlian)|apa yang bisa dikerjakan oleh)\s+(\w+)[?.!\s]*$/i.test(text.trim())) {
      const agent = Object.keys(roles).find(name => new RegExp('\\b' + name + '\\b', 'i').test(text))
      if (agent) return roles[agent]
    }
    if (/\b(buat|buatkan|desain|tulis|gambarkan|implementasikan|delegasikan|kode|poster|coding)\b/i.test(text)) return ''
    if (/\b(siapa|berapa|sebutkan|daftar|kenalkan|perkenalkan)\b/i.test(text) && /\b(karakter|agen|agent|anggota|tim|karyawan|staf|staff)\b/i.test(text)) return roster
    if (/^(hai|halo|hello|pagi|selamat pagi)[,!.\s]*(vincent)?[!.?\s]*$/i.test(text)) return 'Halo! Saya Vincent. Apa yang ingin kamu tanyakan atau tugaskan ke tim?'
    return ''
  }

  function directQuestion(text) {
    if (officeAnswer(text)) return true
    if (/\b(jacky|clarisa|marco|leticia|kode|coding|riset|desain|uji|review|analisis|pantun|debug|program|tes|poster|api|javascript|python)\b/i.test(text)) return false
    return /^(?:vincent[, ]+)?(?:apa|siapa|bagaimana|gimana|kenapa|mengapa|kapan|berapa|jelaskan)\b/i.test(text.trim()) || /^vincent[, ]+jawab\b/i.test(text.trim())
  }

  return {
    roster,
    officeAnswer,
    directQuestion,
    outputs,
    sequence,
    asksForSource,
    asksForMarco,
    latestOutput,
    latestMarco
  }
})()
if (typeof module !== 'undefined' && module.exports) module.exports = Handoff
