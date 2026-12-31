// Shared by the browser build and the Telegram bridge.
const Handoff = (() => {
  const agentDefs = typeof Agents !== 'undefined' ? Agents : require('./agents.js')
  const {names, descriptions: roles, roster} = agentDefs

  function outputs(task) {
    if (!task || task.phase !== 'Selesai' || !task.result || task.error) return []
    const members = (task.parts || []).filter(part => part.delivered && part.answer)
    const report = (agent, result, reportId) => ({taskId:task.id, reportId, author:names[agent], brief:task.text, result})
    return [...members.map(part => report(part.agent, part.answer, part.id)), report(task.agent, task.result, task.id)]
  }

  function sequence(text) {
    const steps = text.split(/\s*[,;]?\s+\b(?:lalu|kemudian|setelah itu|setelah selesai|setelahnya)\b\s*[,;]?\s*/i)
    if (steps.length !== 2 || !/\bMarco\b/i.test(steps[0]) || !/\bLeticia\b/i.test(steps[1])) return null
    return {first:steps[0], second:steps[1]}
  }

  function asksForMarco(text) {
    return /\b(?:cek|periksa|review|tinjau|uji|audit|evaluasi)\b/i.test(text) &&
      (/\b(?:hasil|kode|codingan|pekerjaan|laporan)\b.{0,35}\bMarco\b/i.test(text) ||
       /\bMarco\b.{0,35}\b(?:tadi|sebelumnya)\b/i.test(text))
  }

  function latestMarco(tasks) {
    for (const task of tasks) {
      const result = outputs(task).find(report => report.author === 'Marco')
      if (result) return result
    }
  }

  function officeAnswer(text){
    if(/^(?:vincent[, ]+)?(?:siapa(?: itu)?|apa (?:peran|tugas|keahlian)|apa yang bisa dikerjakan oleh)\s+(\w+)[?.!\s]*$/i.test(text.trim())){
      const agent=Object.keys(roles).find(name=>new RegExp('\\b'+name+'\\b','i').test(text))
      if(agent) return roles[agent]
    }
    if(/\b(buat|buatkan|desain|tulis|gambarkan|implementasikan|delegasikan|kode|poster|coding)\b/i.test(text)) return ''
    if(/\b(siapa|berapa|sebutkan|daftar|kenalkan|perkenalkan)\b/i.test(text) && /\b(karakter|agen|agent|anggota|tim|karyawan|staf|staff)\b/i.test(text)) return roster
    if(/^(hai|halo|hello|pagi|selamat pagi)[,!.\s]*(vincent)?[!.?\s]*$/i.test(text)) return 'Halo! Saya Vincent. Apa yang ingin kamu tanyakan atau tugaskan ke tim?'
    return ''
  }
  function directQuestion(text){
    if(officeAnswer(text)) return true
    if(/\b(jacky|clarisa|marco|leticia|kode|coding|riset|desain|uji|review|analisis|pantun|debug|program|tes|poster|api|javascript|python)\b/i.test(text)) return false
    return /^(?:vincent[, ]+)?(?:apa|siapa|bagaimana|gimana|kenapa|mengapa|kapan|berapa|jelaskan)\b/i.test(text.trim()) || /^vincent[, ]+jawab\b/i.test(text.trim())
  }
  return {roster, officeAnswer, directQuestion, outputs, sequence, asksForMarco, latestMarco}
})()
if (typeof module !== 'undefined' && module.exports) module.exports = Handoff
