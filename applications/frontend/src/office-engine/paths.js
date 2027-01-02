// Waypoints are foot positions in percentages of the widescreen floor plan.
const hallY = 56
const officeExits = {
  Vincent: [[16.4, 31], [16.4, 39], [30, 46], [31, hallY]],
  Jacky: [[29, 29], [31, 38], [31, hallY]],
  Clara: [[17.8, 88], [24, 88], [27, 81], [27, 65], [31, hallY]],
  Marco: [[84.8, 88], [76, 88], [73, 81], [73, 65], [69, hallY]],
  Nancy: [[83.7, 29], [83.7, 39], [70, 46], [69, hallY]]
}

// A visitor returns through the same doorway used to leave the host's office.
function visitOffice(visitor, host, destination) {
  return [...officeExits[visitor], ...officeExits[host].toReversed(), destination]
}

export const OFFICE_PATHS = Object.fromEntries(
  ['Jacky', 'Clara', 'Marco', 'Nancy'].map(name => [
    name, [...officeExits.Vincent, ...officeExits[name].toReversed()]
  ])
)

export const MEETING_PATHS = {
  Vincent: [...officeExits.Vincent.slice(0, 3), [31, 49], [36.5, 49], [40, 44.5], [50, 44.5]],
  Jacky: [...officeExits.Jacky.slice(0, 2), [31, 50], [38, 52], [40.95, 53.25]],
  Clara: [...officeExits.Clara, [45.5, hallY], [45.5, 62.1]],
  Marco: [...officeExits.Marco, [54.5, hallY], [54.5, 62.1]],
  Nancy: [...officeExits.Nancy.slice(0, 3), [69, 50], [62, 52], [59.05, 53.25]]
}

export const LOUNGE_PATHS = Object.fromEntries(
  Object.entries(officeExits).map(([name, exit]) => [
    name, [...exit, [exit.at(-1)[0], 67.5], [50, 67.5]]
  ])
)

export const PLAZA_PATHS = officeExits

// The passage below the meeting chairs connects the two side aisles.
export function doorRoute(agentName, doorX) {
  const exit = officeExits[agentName]
  const side = exit.at(-1)[0]
  const targetSide = doorX < 50 ? 31 : 69
  const crossing = side === targetSide ? [] : [[side, 69], [targetSide, 69]]
  return [...exit, ...crossing, [targetSide, 50], [doorX, 50]]
}

export const VISIT_PATHS = {
  Marco: visitOffice('Marco', 'Nancy', [84.2, 25.5]),
  Clara: visitOffice('Clara', 'Vincent', [13.3, 26]),
  Jacky: visitOffice('Jacky', 'Nancy', [84.2, 25.5]),
  Nancy: visitOffice('Nancy', 'Marco', [82.5, 80]),
  Vincent: visitOffice('Vincent', 'Clara', [15.4, 80])
}

export function briefingPose(agentName) {
  if (agentName === 'Vincent') return 'idledown'
  if (agentName === 'Jacky') return 'seatRight'
  if (agentName === 'Nancy') return 'seatLeft'
  return 'seatUp'
}

// Each waypoint marks the character's feet, as percentages of the 16:9 floor plan.
export function segmentTime([x, y], [endX, endY]) {
  return Math.hypot(endX - x, (endY - y) * 9 / 16) * 40
}
