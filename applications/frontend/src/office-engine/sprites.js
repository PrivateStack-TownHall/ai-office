// Each animation uses a row of four poses in the supplied sprite sheets.
export async function loadAgentSprites(agentName) {
  const sheet = new Image()
  sheet.src = encodeURI('/assets/sprites/' + agentName.toLowerCase() + ' sprites.png')
  await sheet.decode()
  const source = document.createElement('canvas')
  source.width = sheet.width
  source.height = sheet.height
  const ctx = source.getContext('2d', {willReadFrequently: true})
  ctx.drawImage(sheet, 0, 0)
  const data = ctx.getImageData(0, 0, source.width, source.height).data

  // Key the near-white sheet background while keeping light details inside each pose.
  function frame(x, y, width, height) {
    const pose = document.createElement('canvas')
    pose.width = width
    pose.height = height
    const cx = pose.getContext('2d')
    const picture = cx.createImageData(width, height)
    const rgba = picture.data
    const queue = []
    function visit(i) {
      if (rgba[i * 4 + 3] && Math.min(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2]) > 194) {
        rgba[i * 4 + 3] = 0
        queue.push(i)
      }
    }
    for (let row = 0; row < height; row++) {
      const offset = ((y + row) * source.width + x) * 4
      rgba.set(data.subarray(offset, offset + width * 4), row * width * 4)
    }
    for (let i = 0; i < width; i++) {
      visit(i)
      visit(width * (height - 1) + i)
    }
    for (let i = 0; i < height; i++) {
      visit(i * width)
      visit(i * width + width - 1)
    }
    for (let j = 0; j < queue.length; j++) {
      const i = queue[j]
      if (i % width) visit(i - 1)
      if (i % width < width - 1) visit(i + 1)
      if (i >= width) visit(i - width)
      if (i < width * (height - 1)) visit(i + width)
    }
    cx.putImageData(picture, 0, 0)
    return pose
  }

  const clips = (x, y, width, height, step = width) =>
    Array.from({length: 4}, (_, i) => frame(Math.round(x + step * i), y, width, height))
  const poses = {}
  const starts = [256, 573, 889, 1213]
  const ends = [561, 879, 1204, 1525]
  for (const [d, dir] of ['down', 'left', 'right', 'up'].entries()) {
    for (const walking of [false, true]) {
      const step = (ends[d] - starts[d]) / 4
      const key = walking ? dir : 'idle' + dir
      poses[key] = Array.from({length: 4}, (_, i) => {
        const x = Math.round(starts[d] + step * i)
        return frame(x, walking ? 250 : 47, Math.round(step), walking ? 124 : 122)
      })
    }
  }

  const jacky = agentName === 'Jacky'
  const talkX = jacky ? 1218 : 902
  const thinkX = jacky ? 902 : 604
  const talkStep = 76
  const thinkStep = jacky ? 76 : 72
  poses.talk = clips(talkX, 470, 76, 130, talkStep)
  poses.thinking = clips(thinkX, 470, thinkStep, 130, thinkStep)

  const workFrames = jacky
    ? clips(604, 470, 72, 130, 72)
    : clips(258, 470, 83, 130, 83)
  poses.work = workFrames
  poses.research = jacky ? clips(14, 470, 110, 132, 116) : clips(1218, 470, 76, 130, 76)
  poses.design = agentName === 'Clara' ? workFrames : clips(258, 470, 83, 130, 83)
  poses.review = clips(13, 676, 90, 136, 90)
  poses.done = clips(395, 676, 90, 136, 90)
  poses.success = poses.done
  poses.error = clips(773, 676, 90, 136, 90)
  poses.phone = clips(1158, 676, 90, 136, 90)
  poses.rest = clips(758, 883, 112, 110, 113)
  const expressionNames = ['normal', 'happy', 'laugh', 'thinking', 'surprised', 'sad', 'angry', 'confused']
  poses.expressions = Object.fromEntries(expressionNames.map((name, index) => [
    name,
    [frame(13 + index * 92, 887, 86, 86)]
  ]))

  return {
    poses,
    avatar: poses.idledown[0].toDataURL()
  }
}
