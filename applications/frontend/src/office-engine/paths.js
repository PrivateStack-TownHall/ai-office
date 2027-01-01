// Routes follow the visible room doors and pass around the briefing partitions.
export const OFFICE_PATHS = {
  Jacky: [[26, 38], [29, 40], [31, 36], [31, 32], [35, 31]],
  Clarisa: [[26, 38], [29, 41], [30, 68], [28, 83], [22, 74]],
  Marco: [[26, 38], [30, 41], [30, 69], [70, 69], [72, 86], [80, 74]],
  Leticia: [[26, 38], [30, 41], [30, 69], [70, 69], [70, 45], [76, 41], [80, 33], [84, 29]]
}

export const MEETING_PATHS = {
  Vincent: [[24, 37], [28, 41], [30, 49], [30, 56], [39, 56], [43, 51]],
  Jacky: [[39, 31], [40, 43], [40, 58]],
  Clarisa: [[27, 83], [29, 73], [31, 68], [38, 68], [43, 68]],
  Marco: [[72, 86], [70, 69], [68, 61], [62, 68], [57, 68]],
  Leticia: [[76, 41], [72, 45], [70, 54], [68, 57], [61, 58]]
}

export const LOUNGE_PATHS = {
  Vincent: [[24, 37], [28, 41], [30, 49], [30, 68], [50, 69]],
  Jacky: [[39, 31], [40, 43], [40, 68], [50, 69]],
  Clarisa: [[27, 83], [29, 73], [31, 68], [50, 69]],
  Marco: [[72, 86], [70, 69], [50, 69]],
  Leticia: [[76, 41], [72, 45], [70, 55], [70, 69], [50, 69]]
}

export const PLAZA_PATHS = {
  Vincent: [[24, 37], [28, 41], [30, 49], [30, 56], [39, 56]],
  Jacky: [[39, 31], [40, 43], [40, 58]],
  Clarisa: [[27, 83], [29, 73], [30, 69], [38, 64]],
  Marco: [[72, 86], [70, 69], [68, 61], [61, 58]],
  Leticia: [[76, 41], [72, 45], [70, 54], [68, 58]]
}

export const VISIT_PATHS = {
  Marco: [[72, 86], [70, 69], [70, 45], [76, 41], [80, 33]],
  Clarisa: [[27, 83], [29, 73], [30, 68], [30, 48], [28, 41], [26, 38]],
  Jacky: [[39, 31], [42, 31], [70, 31], [76, 31]],
  Leticia: [[76, 41], [72, 45], [70, 55], [70, 69], [70, 82]],
  Vincent: [[24, 37], [29, 41], [30, 69], [28, 83]]
}

export const SMALL_TALK = [
  ['Ngopi dulu?', 'Boleh!', 'Kopi susu?', 'Pas banget!'],
  ['Lihat senjanya!', 'Bagus ya!', 'Foto dulu?', 'Ayo!'],
  ['Mau camilan?', 'Ada apa?', 'Roti cokelat.', 'Makasih!'],
  ['Kopinya enak!', 'Racikan baru.', 'Bagi resep?', 'Tentu!']
]

export function briefingPose(agentName) {
  if (agentName === 'Jacky') return 'idleright'
  if (agentName === 'Leticia') return 'idleleft'
  return 'idleup'
}

// Each waypoint marks the character's feet, as percentages of the 3:2 floor plan.
export function segmentTime([x, y], [endX, endY]) {
  return Math.hypot(endX - x, (endY - y) / 1.5) * 40
}
