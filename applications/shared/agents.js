// Shared domain metadata and routing rules for browser and Node.js.
const Agents = (() => {
  const list = [
    {
      name: 'Vincent',
      title: 'Office Manager',
      role: 'manajer dan peninjau hasil tim',
      description: 'Saya memimpin kantor, menjawab pertanyaan, memilih agen dan meninjau hasil tim.'
    },
    {
      name: 'Jacky',
      title: 'Researcher',
      role: 'peneliti dan penulis',
      description: 'Jacky meneliti dan menulis konten.'
    },
    {
      name: 'Clarisa',
      title: 'Designer',
      role: 'desainer visual dan antarmuka',
      description: 'Clarisa menyusun konsep visual dan desain antarmuka.'
    },
    {
      name: 'Marco',
      title: 'Developer',
      role: 'pengembang perangkat lunak',
      description: 'Marco mengembangkan perangkat lunak dan menulis kode.'
    },
    {
      name: 'Leticia',
      title: 'QA & QC',
      role: 'analis pengujian dan kualitas',
      description: 'Leticia memeriksa kualitas hasil kerja dan menyusun kasus uji.'
    }
  ]

  const names = list.map(agent => agent.name)
  const specialists = names.slice(1)
  const roles = Object.fromEntries(list.map(agent => [agent.name, agent.role]))
  const descriptions = Object.fromEntries(list.map(agent => [agent.name, agent.description]))
  const roster = 'Ada lima karakter di AI Office. Saya Vincent, manajer kantor. Jacky menangani riset dan penulisan, Clarisa desain, Marco pengembangan perangkat lunak, dan Leticia QA serta pemeriksaan hasil.'

  const teamRules = [
    ['Jacky', /riset|penelitian|pantun|referensi|analisis|slogan|tulis|artikel|konten/i],
    ['Clarisa', /desain|design|logo|poster|\bui\b|\bux\b|mockup|warna|\bikon\b|banner|rancangan|visual|tampilan|layout/i],
    ['Marco', /kode|coding|\bcode\b|\bapi\b|program|database|backend|frontend|login|integrasi|implementasi|developer|javascript|python|fitur|aplikasi/i],
    ['Leticia', /uji|\btes\b|\btest\b|testing|\bqa\b|\bqc\b|\bbug\b|validasi|\bcek\b|periksa|audit|quality/i]
  ]

  const isValidAgent = name => Object.hasOwn(roles, name)
  const isSpecialist = name => name !== 'Vincent' && isValidAgent(name)

  function selectTeam(text) {
    const input = String(text || '')
    const explicit = specialists.filter(name => new RegExp('\\b' + name + '\\b', 'i').test(input))
    if (explicit.length) return explicit
    if (/semua agen|seluruh tim|semua anggota/i.test(input)) return [...specialists]
    const matched = teamRules.filter(([, pattern]) => pattern.test(input)).map(([name]) => name)
    return matched.length ? matched : ['Jacky']
  }

  return {list, names, specialists, roles, descriptions, roster, isValidAgent, isSpecialist, selectTeam}
})()
if (typeof module !== 'undefined' && module.exports) module.exports = Agents
