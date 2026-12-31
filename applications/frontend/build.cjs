const fs = require('node:fs')
const path = require('node:path')
const Agents = require('../shared/agents.js')

const app = __dirname
const legacyAssets = process.env.AI_OFFICE_ASSETS
const designs = path.join(app, '..', '..', 'designs')
const sprites = legacyAssets ? path.join(legacyAssets, 'ai-office-vincent-character-sprites-v1') : path.join(designs, 'character-sprites')
const floorPlan = legacyAssets ? path.join(legacyAssets, 'owl.png') : path.join(designs, 'floor-plans', 'briefing.png')
const read = name => fs.readFileSync(path.join(app, 'src', name), 'utf8')
const png = file => 'data:image/png;base64,' + fs.readFileSync(file).toString('base64')

const sheets = Object.fromEntries(Agents.names.map(name => [
  name, png(path.join(sprites, name.toLowerCase() + ' sprites.png'))
]))
const page = read('index.html')
  .replace(/<link rel="stylesheet" href="(styles\/[\w.-]+)">/g, (_, file) => '<style>\n' + read(file) + '\n</style>')
  .replace('OFFICE_IMG', () => png(floorPlan))
  .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
    const assets = file === 'scripts/sprites.js' ? 'const sheets=' + JSON.stringify(sheets) + ';\n' : ''
    return '<script>\n' + assets + read(file) + '\n</script>'
  })
const output = path.join(app, 'public', 'AI-Office.html')
fs.mkdirSync(path.dirname(output), {recursive: true})
fs.writeFileSync(output, page)
console.log('Built ' + path.relative(path.join(app, '..', '..'), output))
