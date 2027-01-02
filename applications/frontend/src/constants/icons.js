export const COLORS = {
  d: '#141329',
  w: '#fff6e5',
  a: '#ffcf64',
  b: '#ff9755',
  p: '#b19dff',
  v: '#7766c9',
  g: '#70dfb8',
  s: '#dde1f8',
  t: '#53587b'
}

export const ICONS = {
  mail: ['aaaaaaaaaaaaa','awwwwwwwwwwwa','abwwwwwwwwwba','aabwwwwwwwbaa','aaabwwwwwbaaa','aaaabwwwbaaaa','aaaaabbbaaaaa','aaaaaaaaaaaaa','bbbbbbbbbbbbb'],
  crown: ['a....a....a','aa..aaa..aa','aaaawaaaaaa','.aaaaaaaaa.','.bbbbbbbbb.','.aaawaaaaa.'],
  mug: ['...w..w......','..w..w.......','...w..w......','.............','.ddddddddd...','.dwwwwwwwddd.','.dwbbbbbbdwd.','.dwwwwwwwdwd.','.dwwwwwwwddd.','.dswwwwwwd...','..dsssssd....','...ddddd.....'],
  plan: ['sssssssssss','s...s.....s','s...s.....s','s.........s','sss....ssss','s.........s','s.....s...s','s.....s...s','sssssssssss'],
  office: [
    '......dddd......','.....daaaad.....','....daaaabbd....','...daaaabbbbd...',
    '..ddddd.dddddd..','..dppppdpppppd..','..dpddpdppddpd..','..dpawpdppawpd..',
    '..dppppdpppppd..','..dvvvvdvvvvvd..','..dpddpdppddpd..','..dpawpdppawpd..',
    '.ddppppdpppppdd.','.dvvvdddddvvvvd.','.dvvvdawwdvvvvd.','dddddddddddddddd'
  ],
  pause: ['.........','.sss.sss.','.sss.sss.','.sss.sss.','.sss.sss.','.sss.sss.','.sss.sss.','.sss.sss.','.........'],
  play: ['.........','..s......','..sss....','..sssss..','..ssssss.','..sssss..','..sss....','..s......','.........'],
  panel: ['sssssssssss','s.....s...s','s.....s...s','s.....s.s.s','s.....s...s','s.....s.s.s','s.....s...s','s.....s...s','sssssssssss'],
  shrink: ['...s...s...','...s...s...','...s...s...','ssss...ssss','...........','...........','ssss...ssss','...s...s...','...s...s...','...s...s...'],
  expand: ['ssss...ssss','s.........s','s.........s','s.........s','...........','...........','...........','s.........s','s.........s','s.........s','ssss...ssss'],
  inbox: ['....ttttt....','...tsssstt...','..tssssssst..','.tsssssssstt.','ttttttttttttt','tpppppppppppt','tpppppppppppt','tpvvvvvvvvvpt','tvvvvvvvvvvvt','ttttttttttttt']
}

export function drawIcon(canvas, name) {
  const rows = ICONS[name]
  if (!canvas || !rows) return
  canvas.width = rows[0].length
  canvas.height = rows.length
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = COLORS[row[x]]
      if (color) {
        ctx.fillStyle = color
        ctx.fillRect(x, y, 1, 1)
      }
    }
  })
}
