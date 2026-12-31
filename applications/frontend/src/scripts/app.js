const historyKey='ai-office-tasks-v2'
let tasks=[]
try {
  const saved=JSON.parse(localStorage.getItem(historyKey))
  if(Array.isArray(saved)) tasks=saved.filter(t=>!t.telegram && agents[t.agent] && typeof t.text==='string' && Array.isArray(t.log))
  for(const task of tasks) task.read ??= !!task.result
} catch {}
let active=null
let currentDetail=null
let paused=false
let ready=false
const idleMessage='Klik karakter untuk memberi tugas'
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches

async function init(){
  await Promise.all(agents.map(loadSprites))
  agents.forEach((agent,i)=>{
    agent.avatar=agent.poses.idledown[0].toDataURL()
    const button=document.createElement('button')
    button.className='actor'
    button.setAttribute('aria-label','Beri tugas kepada '+agent.name)
    button.onclick=()=>isWorking(agent) ? openTask(active.task) : compose(i)
    button.innerHTML='<canvas></canvas><canvas class="mug" aria-hidden="true"></canvas><span class="label"><i class="dot"></i>'+agent.name+'</span><span class="bubble" hidden></span>'
    icon(button.querySelector('.mug'),'mug')
    agent.button=button
    agent.canvas=button.querySelector('canvas')
    agent.bubble=button.querySelector('.bubble')
    if(!i){
      agent.pointer=document.createElement('span')
      agent.pointer.className='pointer'
      button.append(agent.pointer)
    }
    $('scene').append(button)
    const member=document.createElement('button')
    member.className='member'
    member.onclick=button.onclick
    member.innerHTML='<span class="details"><b>'+agent.name+'</b><small>'+agent.role+'</small></span><span class="status"><i class="dot"></i><span>Siap</span></span>'
    member.prepend(portrait(agent))
    agent.member=member
    $('team').append(member)
    if(i===0){
      const crown=document.createElement('canvas')
      icon(crown,'crown')
      member.querySelector('b').append(crown)
    }else{
      const choice=document.createElement('button')
      choice.type='button'
      choice.className='choice'
      choice.append(portrait(agent),member.querySelector('.details').cloneNode(true))
      choice.onclick=()=>{
        if(selected.has(i)) selected.delete(i)
        else selected.add(i)
        updateExample()
      }
      $('recipient').append(choice)
    }
  })
  ready=true
  resetScene()
  refresh()
  requestAnimationFrame(tick)
}
function chooseAgents(text){
  return Agents.selectTeam(text).map(name=>Agents.names.indexOf(name))
}
function isWorking(agent){
  return active && (agent===manager || active.agent===agent || active.task.parts?.some(p=>agents[p.agent]===agent))
}
let selected=new Set()
let sourceOptions=[]
function compose(index=0,text='',initialSource){
  if(!ready) return
  selected=new Set(Array.isArray(index)?index:index?[index]:[])
  $('brief').setCustomValidity('')
  sourceOptions=tasks.flatMap(Handoff.outputs)
  const options=sourceOptions.map((source,i)=>new Option(source.author+' · '+source.brief,String(i)))
  $('sourceReport').replaceChildren(new Option('Tanpa lampiran',''),...options)
  if(initialSource){
    const i=sourceOptions.findIndex(s=>s.taskId===initialSource.taskId && s.author===initialSource.author)
    if(i>=0) $('sourceReport').value=String(i)
  }
  $('brief').value=text
  updateExample()
  $('composer').showModal()
  $('brief').focus()
}
function updateExample(){
  Array.from($('recipient').children).forEach((choice,i)=>choice.setAttribute('aria-pressed',String(selected.has(i+1))))
  $('selectAll').textContent=selected.size===4?'Kosongkan':'Pilih semua'
  $('selection').textContent=selected.size>1 ? selected.size+' agen bekerja paralel, lalu Vincent meninjau hasilnya.' :
    selected.size ? 'Tugas langsung untuk '+agents[[...selected][0]].name+'.' : 'Otomatis · Vincent menjawab atau memilih agen sesuai tugas.'
  $('suggestion').textContent='Contoh: '+exampleText()
}
function exampleText(){
  return selected.size>1?'Buat rencana peluncuran aplikasi pemesanan kopi untuk kantin kantor.':agents[[...selected][0] || 0].example
}
$('selectAll').onclick=()=>{
  selected=new Set(selected.size===4?[]:[1,2,3,4])
  updateExample()
}
$('suggestion').onclick=()=>{
  $('brief').value=exampleText()
  $('brief').setCustomValidity('')
  $('brief').focus()
}
$('new').onclick=()=>compose()
document.querySelectorAll('.close,#composer .secondary').forEach(button=>{
  button.onclick=()=>button.closest('dialog').close()
})
$('brief').oninput=()=>$('brief').setCustomValidity('')
$('form').onsubmit=e=>{
  e.preventDefault()
  const text=$('brief').value.trim()
  if(!text){
    $('brief').setCustomValidity('Isi deskripsi tugas terlebih dahulu.')
    $('brief').reportValidity()
    return
  }
  const stages=Handoff.sequence(text)
  const needsMarco=!stages && Handoff.asksForMarco(text)
  const source=$('sourceReport').value==='' ? (needsMarco ? Handoff.latestMarco(tasks) : undefined) : sourceOptions[Number($('sourceReport').value)]
  if(needsMarco && !source){
    $('brief').setCustomValidity('Belum ada hasil Marco yang selesai. Selesaikan tugas Marco dahulu atau pilih hasil lain.')
    $('brief').reportValidity()
    return
  }
  const direct=!selected.size && !source && !stages && Handoff.directQuestion(text)
  const team=direct?[0]:stages?[3]:selected.size?[...selected]:needsMarco?[4]:chooseAgents(text)
  const task={id:crypto.randomUUID(),agent:team.length>1?0:team[0],text,phase:'Antrean',log:[],read:false}
  task.direct=direct
  if(stages) task.text=stages.first
  if(source){task.source=source; record(task,'Lampiran dari '+source.author+' · '+source.brief)}
  record(task,'Vincent menerima tugas untuk '+team.map(i=>agents[i].name).join(', ')+'.')
  if(team.length>1) task.parts=team.map(agent=>({agent,id:crypto.randomUUID()}))
  tasks.unshift(task)
  if(stages){
    const review={id:crypto.randomUUID(),agent:4,text:stages.second,dependsOn:task.id,phase:'Antrean',log:[],read:false}
    record(review,'Leticia menunggu hasil Marco.')
    tasks.unshift(review)
  }
  showView('board')
  $('composer').close()
  if(paused) togglePause()
  startNext()
  refresh()
}
function startNext(){
  if(active) return
  const task=tasks.findLast(item=>item.phase==='Antrean' || item.telegram && !item.result && !item.error)
  if(!task) return
  if(task.dependsOn && !task.source){
    const parent=tasks.find(t=>t.id===task.dependsOn)
    task.source=Handoff.outputs(parent).find(report=>report.author==='Marco')
    if(!task.source){
      if(parent && !parent.error && !['Dibatalkan','Gagal'].includes(parent.phase)) return
      task.phase='Gagal'; task.error='Review terhenti karena hasil Marco belum tersedia.'
      record(task,task.error); refresh(); return startNext()
    }
    record(task,'Vincent meneruskan hasil Marco kepada Leticia.')
  }
  const agent=agents[task.agent]
  if(agent.breakStatus || manager.breakStatus || (task.parts && outing)){
    returnFromBreak()
    return
  }
  if(task.direct){
    active={task,agent:manager,step:'direct',elapsed:0}
    if(!task.telegram){
      const resume=task.submitted
      task.submitted=true
      advance('direct','Bekerja','Vincent menyiapkan jawaban.')
      task.pendingResult ||= Handoff.officeAnswer(task.text)
      if(!task.pendingResult) getAnswer(active,resume?'poll':'start')
    }
    return
  }
  if(task.telegram) return startTelegram(task)
  if(task.parts) return startGroup(task)
  const path=officePaths[agent.name]
  const meet=meetingPaths.Vincent.at(-1)
  const deliver=[22,manager.y]
  const outbound=[[manager.x,manager.y],...meetingPaths.Vincent]
  const audience=[[agent.x,agent.y],...meetingPaths[agent.name]]
  const inbound=[[agent.x,agent.y],...path.toReversed(),deliver]
  const faceAgent=meet[0]>agent.x?'idleleft':'idleright'
  const faceManager=meet[0]>agent.x?'idleright':'idleleft'
  active={task,agent,audience,meet,deliver,outbound,inbound,faceAgent,faceManager,elapsed:0}
  if(task.pendingResult) advance('deliver','Mengantar',agent.name+' mengantar hasil ke Vincent.')
  else if(task.submitted){
    advance('work','Bekerja',agent.name+' melanjutkan tugas.')
    getAnswer(active,'poll')
  }else advance('out','Delegasi','Vincent menuju '+agent.name+'.')
}
function advance(step,phase,entry){
  const {task}=active
  active.step=step
  active.elapsed=0
  task.phase=phase
  record(task,entry)
  if(task.result && $('detail').open && currentDetail===task) task.read=true
  refresh()
}
const examples=[
  '',
  'Ke pasar pagi membeli pita,\nSinggah sebentar membeli jamu.\nJika ingin meraih cita-cita,\nRajinlah menuntut ilmu.',
  'Halaman utama toko\n\nBagian atas berisi logo, pencarian, dan keranjang. Tampilkan satu foto produk unggulan dengan tombol “Lihat produk”. Susun produk populer dalam dua kolom di ponsel dan empat kolom di desktop.',
  'function emailValid(email) {\n  return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email.trim())\n}\n\nPemeriksaan ini hanya memeriksa bentuk dasar alamat.',
  '1. Buka keranjang di ponsel, pilih alamat dan bayar. Pastikan nomor pesanan muncul.\n2. Kosongkan alamat. Pastikan aplikasi meminta alamat sebelum pembayaran.\n3. Ketuk Bayar dua kali. Pastikan hanya satu pesanan tercatat.'
]
async function requestTask(task,action,extra={}){
  const response=await fetch('/tasks',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,id:task.id,name:agents[task.agent].name,text:task.text,source:action==='start'?task.source:undefined,...extra}),
    signal:AbortSignal.timeout(10000)
  })
  const reply=await response.json()
  if(!response.ok && !reply.error) throw new Error('Server tidak tersedia')
  return reply
}
async function getAnswer(job,action){
  const {task}=job
  if(!live){
    task.pendingResult=task.direct?Handoff.roster:examples[task.agent]
    return
  }
  try {
    const reply=await requestTask(task,action)
    if(job!==active) return
    if(reply.error) job.error=reply.error
    else if(reply.result){
      task.pendingResult=reply.result
      refresh()
    }else job.timer=setTimeout(()=>getAnswer(job,'poll'),800)
  }catch{
    if(job===active) job.error='Koneksi ke AI Office terputus. Jalankan Buka AI Office.cmd dan coba lagi.'
  }
}
function partStatus(part){
  if(part.error) return 'Gagal'
  if(part.delivered) return 'Diterima'
  if(part.answer) return 'Mengantar'
  if(part.submitted) return 'Bekerja'
  return 'Menunggu'
}
function openTask(task,part){
  currentDetail=task
  if(task.result && !task.read){
    task.read=true
    if(task.telegram) markTelegramRead(task)
    refresh()
  }
  $('reports').replaceChildren()
  $('events').open=!task.result && !task.error
  $('copy').textContent='Salin hasil'
  showDetail()
  $('detail').showModal()
  if(part && task.parts){
    const row=$('reports').children[task.parts.indexOf(part)]
    row.open=true
    row.scrollIntoView({block:'nearest'})
  }
}
function refresh(){
  updateTeam()
  updateMessage()
  updateMailbox()
  if(view==='board') showBoard()
  if(view==='inbox') showInbox()
  if(!$('timeline').hidden) showHistory()
  if($('detail').open) showDetail()
  try {localStorage.setItem(historyKey,JSON.stringify(tasks.filter(t=>!t.telegram)))} catch {}
}
function updateTeam(){
  for(const agent of agents){
    const busy=isWorking(agent)
    const waiting=tasks.some(t=>t.phase==='Antrean' && (agents[t.agent]===agent || t.parts?.some(p=>agents[p.agent]===agent)))
    let status=waiting?'Antrean':agent.breakStatus || 'Siap'
    if(busy){
      status=active.task.phase
      if(agent===manager && !active.task.direct && ['Bekerja','Mengantar'].includes(status)) status='Menunggu'
      if(agent!==manager && status==='Delegasi') status='Menunggu'
      if(active.task.parts && agent!==manager){
        status=partStatus(active.task.parts.find(p=>agents[p.agent]===agent))
      }
      if(active.step==='home') status=agent===manager?'Siap':'Kembali'
    }
    agent.member.querySelector('.status span').textContent=status
    for(const node of [agent.member,agent.button]){
      node.classList.toggle('busy',!!busy)
      node.classList.toggle('reported',status==='Diterima')
      node.classList.toggle('waiting',!busy && waiting)
      node.classList.toggle('onBreak',!!agent.breakStatus && !busy && !waiting)
    }
  }
}
function updateMessage(){
  const pending=tasks.some(task=>task.phase==='Antrean')
  const lastEvent=tasks.map(task=>({text:task.log.at(-1),time:task.times?.at(-1) || 0}))
    .reduce((last,event)=>event.time>0 && event.time>=last.time?event:last,{text:idleMessage,time:0})
  let text=active?active.task.log.at(-1):lastEvent.text
  if(!active && !lastEvent.time && tasks.length) text=tasks[0].log.at(-1)
  if(!active && pending) text='Agen kembali ke meja untuk menerima tugas.'
  $('message').textContent=paused?'Animasi dijeda':text
  $('activity').title='Riwayat aktivitas · '+text
}
function showDetail(){
  const agent=agents[currentDetail.agent]
  $('description').textContent=currentDetail.text
  $('name').textContent=agent.name
  $('role').textContent=agent.role
  $('avatar').src=agent.avatar
  $('avatar').style.setProperty('--tint',agent.tint)
  $('phase').textContent=currentDetail.phase
  $('log').replaceChildren(...currentDetail.log.map(text=>{
    const li=document.createElement('li')
    li.textContent=text
    return li
  }))
  $('resultBox').hidden=!currentDetail.result && !currentDetail.error
  $('resultTitle').textContent=currentDetail.error?'Kendala':live?(currentDetail.parts?.length?'Review Vincent':'Hasil dari '+agent.name):'Contoh offline · '+agent.name
  $('result').textContent=currentDetail.result || currentDetail.error || ''
  $('copy').hidden=!currentDetail.result
  currentDetail.parts?.forEach((part,i)=>{
    let row=$('reports').children[i]
    if(!row){
      row=document.createElement('details')
      row.innerHTML='<summary>'+agents[part.agent].name+'<span></span></summary><p></p>'
      $('reports').append(row)
    }
    const status=currentDetail.phase==='Dibatalkan' && !part.delivered?'Dibatalkan':partStatus(part)
    row.querySelector('span').textContent=status
    row.querySelector('p').textContent=part.error || (part.delivered?part.answer:status)
  })
  const finished=['Selesai','Dibatalkan','Gagal'].includes(currentDetail.phase)
  $('cancel').hidden=finished || !!currentDetail.telegram
  $('delegate').hidden=!currentDetail.result || currentDetail.phase!=='Selesai'
  $('repeat').hidden=!finished || !!currentDetail.telegram
  $('repeat').textContent=currentDetail.error?'Coba lagi':'Ulangi tugas'
}
$('copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText(currentDetail.result)
    $('copy').textContent='Tersalin'
  }catch{
    const range=document.createRange()
    range.selectNodeContents($('result'))
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    $('copy').textContent='Tekan Ctrl+C'
  }
}
$('cancel').onclick=()=>{
  currentDetail.phase='Dibatalkan'
  record(currentDetail,'Tugas dibatalkan.')
  if(active?.task===currentDetail){
    clearTimeout(active.timer)
    if(currentDetail.parts){
      for(const timer of active.timers.values()) clearTimeout(timer)
      for(const p of currentDetail.parts){
        if(live && p.submitted && !p.answer) requestTask(p,'cancel').catch(()=>{})
      }
    }
    if(live && currentDetail.submitted) requestTask(currentDetail,'cancel').catch(()=>{})
    delete currentDetail.pendingResult
    active=null
    resetScene()
    startNext()
  }
  $('detail').close()
  refresh()
}
$('sourceReport').onchange=()=>$('brief').setCustomValidity('')
$('delegate').onclick=()=>{
  const reports=Handoff.outputs(currentDetail)
  const source=reports.find(r=>r.author==='Marco') || reports.at(-1)
  if(!source) return
  $('detail').close()
  compose(source.author==='Marco'?4:0,'Tinjau hasil '+source.author+' sesuai brief awal dan berikan rekomendasi.',source)
}
$('repeat').onclick=()=>{
  $('detail').close()
  compose(currentDetail.parts?.map(p=>p.agent) ?? currentDetail.agent,currentDetail.text,currentDetail.source)
}
function togglePause(){
  paused=!paused
  $('stage').classList.toggle('paused',paused)
  const btn=$('pause')
  btn.title=paused?'Lanjutkan animasi':'Jeda animasi'
  btn.setAttribute('aria-label',btn.title)
  icon(btn.querySelector('canvas'),paused?'play':'pause')
  updateMessage()
}
$('pause').onclick=togglePause
$('pause').title='Jeda animasi'
$('fullscreen').title='Layar penuh'
$('fullscreen').hidden=!document.fullscreenEnabled
$('fullscreen').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('stage').requestFullscreen()
document.onfullscreenchange=()=>{
  const title=document.fullscreenElement?'Keluar dari layar penuh':'Layar penuh'
  $('fullscreen').title=title
  $('fullscreen').setAttribute('aria-label',title)
}
function finish(){
  active=null
  resetScene()
  startNext()
  refresh()
}
function animate(){
  if(active.task.direct){
    const {task,elapsed,error}=active
    renderAgent(manager,manager.x,manager.y,'talk',elapsed,'Menjawab…')
    if(task.telegram){if(task.result || task.error) finish();return}
    if(error || task.pendingResult){
      task.error=error; task.result=task.pendingResult; delete task.pendingResult
      advance('home',error?'Gagal':'Selesai',error || 'Vincent menjawab langsung.')
      finish()
    }
    return
  }
  if(active.task.telegram) return animateTelegram()
  if(active.task.parts) return animateGroup()
  const {agent,task,step,elapsed:t,meet,deliver,outbound,inbound,faceAgent,faceManager}=active
  switch(step){
    case 'out':
      if([walk(manager,outbound,t),walk(agent,active.audience,t)].every(Boolean)) advance('give','Delegasi','Vincent menyerahkan tugas di papan kepada '+agent.name+'.')
      break
    case 'give':
      renderAgent(manager,...meet,faceAgent,t,t<650?'Tugas!':'')
      renderAgent(agent,...active.audience.at(-1),briefingPose(agent),t,t>=650?'Siap!':'')
      if(t>=1300){
        task.submitted=true
        advance('back','Bekerja',agent.name+' mulai mengerjakan tugas.')
        getAnswer(active,'start')
      }
      break
    case 'back':
      if([walk(agent,active.audience.toReversed(),t),walk(manager,outbound.toReversed(),t)].every(Boolean)){
        active.step='work'
        active.elapsed=0
      }
      break
    case 'work':
      renderAgent(agent,agent.x,agent.y,'work',t,'Bekerja…')
      if(active.error){
        task.error=active.error
        advance('failed','Gagal',task.error)
        finish()
      }else if(task.pendingResult && t>=650){
        advance('deliver','Mengantar',agent.name+' mengantar hasil ke Vincent.')
      }
      break
    case 'deliver':
      agent.button.classList.add('carrying')
      if(walk(agent,inbound,t)) advance('hand','Mengantar',agent.name+' menyerahkan hasil kepada Vincent.')
      break
    case 'hand':
      renderAgent(manager,manager.x,manager.y,'idleright',t,t>=700?'Diterima!':'')
      renderAgent(agent,...deliver,'idleleft',t,t<700?'Hasilnya!':'')
      if(t>=1350){
        agent.button.classList.remove('carrying')
        task.result=task.pendingResult
        delete task.pendingResult
        advance('home','Selesai','Vincent menerima hasil dari '+agent.name+'.')
        if(currentDetail===task && $('detail').open) $('events').open=false
      }
      break
    case 'home':
      renderAgent(manager,manager.x,manager.y,'done',t)
      if(walk(agent,inbound.toReversed(),t)) finish()
      break
  }
}
let last=0
function tick(now){
  const elapsed=Math.min(100,now-last)
  last=now
  if(!paused && !document.hidden){
    if(!reduced) animateBreak(elapsed)
    if(active){
      active.elapsed+=elapsed
      animate()
    }
    if(!reduced) agents.forEach((agent,i)=>{
      if(agent.breakStatus || isWorking(agent)) return
      renderAgent(agent,agent.x,agent.y,'idledown',now+i*230)
    })
  }
  requestAnimationFrame(tick)
}
for(const task of tasks){
  if(['Delegasi','Bekerja','Mengantar','Review'].includes(task.phase)){
    task.phase='Antrean'
    record(task,'Halaman dimuat ulang.')
  }
}
init().then(()=>{
  startNext()
  if(live) syncTelegram()
}).catch(error=>{
  $('message').textContent='Karakter gagal dimuat. Coba muat ulang halaman.'
  console.error(error)
})
