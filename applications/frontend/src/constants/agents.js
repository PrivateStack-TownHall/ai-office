import Agents from '../../../shared/agents.js'

const AGENT_LAYOUT = {
  Vincent: {x: 19, y: 34, tint: '#634b32', example: 'Cari pantun ABAB tentang kerja sama.'},
  Jacky: {x: 35, y: 31, tint: '#614637', example: 'Cari pantun ab ab'},
  Clarisa: {x: 21, y: 72, tint: '#633a55', example: 'Buat rancangan halaman utama toko online.'},
  Marco: {x: 82, y: 72, tint: '#374769', example: 'Buat contoh kode validasi email dengan JavaScript.'},
  Leticia: {x: 84, y: 29, tint: '#54406d', example: 'Buat skenario uji fitur checkout di perangkat seluler.'}
}

export const AGENT_DEFS = Agents.list.map(def => ({
  name: def.name,
  role: def.title,
  promptRole: def.role,
  ...AGENT_LAYOUT[def.name]
}))

export const AGENT_NAMES = Agents.names
export const MANAGER_DEF = AGENT_DEFS[0]
export const SPECIALIST_DEFS = AGENT_DEFS.slice(1)
export const selectTeamIndices = text => Agents.selectTeam(text).map(name => Agents.names.indexOf(name))
