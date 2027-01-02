import Agents from '../../../shared/agents.js'

const AGENT_LAYOUT = {
  Vincent: {x: 15.7, y: 26, tint: '#634b32', example: 'Cari pantun ABAB tentang kerja sama.'},
  Jacky: {x: 26.3, y: 29, tint: '#614637', example: 'Cari pantun ab ab'},
  Clara: {x: 17.8, y: 80, tint: '#633a55', example: 'Buat rancangan halaman utama toko online.'},
  Marco: {x: 85, y: 80, tint: '#374769', example: 'Buat contoh kode validasi email dengan JavaScript.'},
  Nancy: {x: 86.5, y: 25.5, tint: '#54406d', example: 'Buat skenario uji fitur checkout di perangkat seluler.'}
}

export const AGENT_DEFS = Agents.list.map(def => ({
  name: def.name,
  role: def.title,
  promptRole: def.role,
  ...AGENT_LAYOUT[def.name]
}))

export const currentAgentName = Agents.currentName
export const AGENT_NAMES = Agents.names
export const MANAGER_DEF = AGENT_DEFS[0]
export const SPECIALIST_DEFS = AGENT_DEFS.slice(1)
export const selectTeamIndices = text => Agents.selectTeam(text).map(name => Agents.names.indexOf(name))
