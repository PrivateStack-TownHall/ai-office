let botRevision
const seenTelegram=new Set()
try {
  for(const id of JSON.parse(localStorage.getItem('ai-office-telegram-read') || '[]')) seenTelegram.add(id)
} catch {}
function markTelegramRead(task){
  seenTelegram.add(task.id)
  try{localStorage.setItem('ai-office-telegram-read',JSON.stringify([...seenTelegram]))}catch{}
}

let replacingToken=false
function updateBot(data){
  $('telegram').classList.toggle('connected',data.connected)
  $('botForm').hidden=!!data.username && !replacingToken
  $('botInfo').hidden=!data.username || replacingToken
  $('replaceBot').hidden=!data.connected
  $('botExample').hidden=!data.connected
  $('botError').textContent=data.warning || ''
  if(data.username){
    const address='https://t.me/'+data.username
    $('botStatus').textContent=data.connected?'@'+data.username+' terhubung ke Vincent.':
      data.link?'Buka @'+data.username+' dan tekan Start untuk memasangkan akun. Tautan berlaku 10 menit.':'Tautan kedaluwarsa. Buat tautan baru untuk melanjutkan.'
    $('botLink').hidden=!data.connected && !data.link
    $('botLink').href=data.link || address
    $('renewLink').hidden=data.connected
  }
  if(!data.tasks || data.revision===botRevision) return
  botRevision=data.revision
  for(const remote of data.tasks.toReversed()){
    // The bridge queues both stages, but QA starts only after the developer delivers.
    if(remote.sequence && !remote.parts[0].delivered) remote.parts[1].submitted=false
    const local=tasks.find(t=>t.id===remote.id)
    if(local){
      const parts=local.parts
      Object.assign(local,remote)
      local.parts=parts
      for(const part of parts) Object.assign(part,remote.parts.find(p=>p.id===part.id))
      if(local.result && currentDetail===local && $('detail').open) markTelegramRead(local)
      local.read=seenTelegram.has(local.id)
    }else{
      remote.read=seenTelegram.has(remote.id)
      const index=tasks.findIndex(t=>(t.times?.[0]||0)<remote.times[0])
      tasks.splice(index<0?tasks.length:index,0,remote)
    }
  }
  if(data.tasks.length){
    startNext()
    refresh()
  }
}
async function botRequest(action,extra={}){
  const response=await fetch('/telegram',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,revision:botRevision,...extra}),
    signal:AbortSignal.timeout(42000)
  })
  const data=await response.json()
  if(!response.ok) throw new Error(data.error || 'Telegram belum tersedia.')
  updateBot(data)
}
async function syncTelegram(){
  $('telegram').hidden=false
  try{
    if(!$('connectBot').disabled) await botRequest('status')
  }catch{
    $('botError').textContent='Koneksi ke server AI Office terputus.'
  }finally{
    setTimeout(syncTelegram,1600)
  }
}
$('telegram').onclick=()=>$('botDialog').showModal()
function showTokenForm(replace){
  replacingToken=replace
  $('botToken').value=''
  $('botForm').hidden=!replace
  $('botInfo').hidden=replace
  $('createBotHint').hidden=replace
  $('replaceBotHint').hidden=!replace
  $('replaceBotHint').textContent='Masukkan token baru untuk '+$('botStatus').textContent.split(' ')[0]+'.'
  $('cancelReplace').hidden=!replace
  $('connectBot').textContent=replace?'Simpan token baru':'Hubungkan bot'
  if(replace) $('botToken').focus()
}
$('replaceBot').onclick=()=>showTokenForm(true)
$('cancelReplace').onclick=()=>showTokenForm(false)
$('botDialog').onclose=()=>{
  $('botToken').value=''
  if(replacingToken) showTokenForm(false)
}
$('botForm').onsubmit=async event=>{
  event.preventDefault()
  $('connectBot').disabled=true
  $('botError').textContent='Memeriksa bot…'
  try{
    await botRequest(replacingToken?'replace':'connect',{token:$('botToken').value.trim()})
    if(replacingToken) showTokenForm(false)
    $('botToken').value=''
  }catch(error){$('botError').textContent=error.message}
  finally{$('connectBot').disabled=false}
}
$('renewLink').onclick=()=>botRequest('renew').catch(()=>{$('botError').textContent='Tautan gagal diperbarui.'})

// Telegram work runs on the server. The browser only animates observed changes.
function startTelegram(task){
  const members=[manager,...task.parts.map(p=>agents[p.agent])].map((agent,index)=>{
    const route=[[agent.x,agent.y],...meetingPaths[agent.name]]
    return {agent,part:task.parts[index-1],route,back:route.toReversed(),seat:route.at(-1)}
  })
  active={task,members,step:'gather',elapsed:0,timers:new Map()}
}
function animateTelegram(){
  const {task,members,elapsed:t}=active
  const lead=members[0]
  const specialists=members.slice(1)
  if(task.result || task.error){
    if(active.step!=='home'){
      active.step='home'
      active.elapsed=0
      for(const member of members) member.agent.button.classList.remove('carrying')
      refresh()
    }
    if(active.elapsed<1000) renderAgent(manager,...lead.seat,task.error?'idledown':'done',t,task.error?'Kendala':'Selesai!')
    else if(moveGroup(members,true,active.elapsed-1000)) finish()
    return
  }
  if(active.step==='gather'){
    if(moveGroup(members,false,t)){
      active.step='brief'
      active.elapsed=0
    }
    return
  }
  if(active.step==='brief'){
    renderAgent(manager,...lead.seat,'talk',t,'Dari Telegram!')
    for(const member of specialists) renderAgent(member.agent,...member.seat,briefingPose(member.agent),t)
    if(t>1000){
      active.step='depart'
      active.elapsed=0
    }
    return
  }
  if(active.step==='depart'){
    renderAgent(manager,...lead.seat,'idledown',t)
    if(moveGroup(specialists,true,t)){
      active.step='work'
      active.elapsed=0
    }
    return
  }
  const reviewing=task.phase==='Review'
  renderAgent(manager,...lead.seat,reviewing?'work':'idledown',t,reviewing?'Review…':'')
  for(const m of specialists){
    const {part,agent}=m
    if(part.delivered){
      m.start ??= t
      const done=walk(agent,m.route,t-m.start)
      agent.button.classList.toggle('carrying',!done)
      if(done) renderAgent(agent,...m.seat,'idleup',t)
    }else if(part.error) renderAgent(agent,agent.x,agent.y,'idledown',t,'Kendala')
    else if(!part.submitted) renderAgent(agent,agent.x,agent.y,'idledown',t,'Menunggu…')
    else renderAgent(agent,agent.x,agent.y,'work',t,'Bekerja…')
  }
}
