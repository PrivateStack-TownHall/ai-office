import {LOUNGE_PATHS, PLAZA_PATHS} from './paths.js'

export const NPC_STATIONS = {
  admin: {
    name: 'Zukky', role: 'Admin', x: 50, y: 26.1
  },
  barista: {
    name: 'Tommy', role: 'Barista', x: 61, y: 91.7
  }
}

// Offsets are percentages of the map. Each loop stays within the counter or pantry.
const stationSteps = [
  {until: 4300, x: 0, y: 0, facing: 'down'},
  {until: 5100, x: 1.1, y: 0, facing: 'right'},
  {until: 5900, x: 1.1, y: -0.65, facing: 'up'},
  {until: 8100, x: 1.1, y: -0.65, facing: 'up'},
  {until: 8900, x: 0, y: -0.65, facing: 'left'},
  {until: 9700, x: 0, y: 0, facing: 'down'}
]

export function stationPose(elapsed) {
  const t = elapsed % stationSteps.at(-1).until
  const index = stationSteps.findIndex(step => t < step.until)
  const step = stationSteps[index]
  const prev = stationSteps[index - 1] || {x: 0, y: 0, until: 0}
  const progress = (t - prev.until) / (step.until - prev.until)
  const walking = prev.x !== step.x || prev.y !== step.y
  return {
    x: prev.x + (step.x - prev.x) * progress,
    y: prev.y + (step.y - prev.y) * progress,
    facing: step.facing,
    frame: walking ? (1 + Math.floor((t - prev.until) / 150)) % 4 : 0
  }
}

export function stationRoute(agent, station) {
  if (station === 'barista') {
    return [...LOUNGE_PATHS[agent.name], [50, 88], [56.5, 91]]
  }
  const east = agent.x > 50
  return [...PLAZA_PATHS[agent.name], [east ? 69 : 31, 28], [east ? 58 : 42, 28], [east ? 57.7 : 42.3, 24.8]]
}
