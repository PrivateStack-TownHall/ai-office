const $ = id => document.getElementById(id)
const colors = {d:'#141329',w:'#fff6e5',a:'#ffcf64',b:'#ff9755',p:'#b19dff',v:'#7766c9',g:'#70dfb8',s:'#dde1f8',t:'#53587b'}
const icons = {
  mail:['aaaaaaaaaaaaa','awwwwwwwwwwwa','abwwwwwwwwwba','aabwwwwwwwbaa','aaabwwwwwbaaa','aaaabwwwbaaaa','aaaaabbbaaaaa','aaaaaaaaaaaaa','bbbbbbbbbbbbb'],
  crown:['a....a....a','aa..aaa..aa','aaaawaaaaaa','.aaaaaaaaa.','.bbbbbbbbb.','.aaawaaaaa.'],
  mug:['...w..w......','..w..w.......','...w..w......','.............','.ddddddddd...','.dwwwwwwwddd.','.dwbbbbbbdwd.','.dwwwwwwwdwd.','.dwwwwwwwddd.','.dswwwwwwd...','..dsssssd....','...ddddd.....'],
  plan:['sssssssssss','s...s.....s','s...s.....s','s.........s','sss....ssss','s.........s','s.....s...s','s.....s...s','sssssssssss'],
  office:[
    '......dddd......','.....daaaad.....','....daaaabbd....','...daaaabbbbd...',
    '..ddddd.dddddd..','..dppppdpppppd..','..dpddpdppddpd..','..dpawpdppawpd..',
    '..dppppdpppppd..','..dvvvvdvvvvvd..','..dpddpdppddpd..','..dpawpdppawpd..',
    '.ddppppdpppppdd.','.dvvvdddddvvvvd.','.dvvvdawwdvvvvd.','dddddddddddddddd'
  ],
  team:['....ppp......','...ppppp..gg.','...ppppp.gggg','...vvvvv.gggg','....vvv...gg.','..........gg.','...ppppp.....','..pppppppggg.','.pppppppppggg','.pppppppppggg','.vvvvvvvvvggg'],
  board:['....aaaa....','..aaaaaaaa..','.bbaaaabbbb.','.bwwwwwwwwb.','.bwtttttwwb.','.bwwwwwwwwb.','.bwtttttwwb.','.bwwwwwwwwb.','.bwtttttwwb.','.bwwwwwwwwb.','.bbbbbbbbbb.'],
  cursor:['dd...........','dwd..........','dwwd.........','dwwwd........','dwwwwd.......','dwwwwwd......','dwwwwwwd.....','dwwwwwwwd....','dwwwwwdddd...','dwwdwwd......','dwd.dwwd.....','dd..dwwd.....','.....dd......'],
  pause:['.........','.sss.sss.','.sss.sss.','.sss.sss.','.sss.sss.','.sss.sss.','.sss.sss.','.sss.sss.','.........'],
  play:['.........','..s......','..sss....','..sssss..','..ssssss.','..sssss..','..sss....','..s......','.........'],
  expand:['ssss...ssss','s.........s','s.........s','s.........s','...........','...........','...........','s.........s','s.........s','s.........s','ssss...ssss'],
  inbox:['....ttttt....','...tsssstt...','..tssssssst..','.tsssssssstt.','ttttttttttttt','tpppppppppppt','tpppppppppppt','tpvvvvvvvvvpt','tvvvvvvvvvvvt','ttttttttttttt']
}
function icon(canvas, name) {
  const rows=icons[name]
  canvas.width=rows[0].length
  canvas.height=rows.length
  const ctx=canvas.getContext('2d')
  rows.forEach((row,y)=>[...row].forEach((pixel,x)=>{
    if(colors[pixel]){
      ctx.fillStyle=colors[pixel]
      ctx.fillRect(x,y,1,1)
    }
  }))
}
document.querySelectorAll('[data-icon]').forEach(c=>icon(c,c.dataset.icon))
const updateClock=()=>{
  $('clock').textContent=new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}).replace('.',':')
}
updateClock()
setInterval(updateClock,10000)

const live=location.origin==='http://127.0.0.1:42817'
if(live){
  document.body.classList.add('live')
  $('mode').textContent='AI · Codex'
  $('liveLink').hidden=true
  $('onlineTip').textContent='Jawaban teks menggunakan sesi Codex di komputer ini.'
}
$('roomToggle').onclick=()=>{
  const shown=$('scene').classList.toggle('showRooms')
  $('roomToggle').setAttribute('aria-pressed',String(shown))
}
