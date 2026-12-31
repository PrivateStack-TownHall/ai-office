let view='board'
let reading=null
let inboxRenderKey=null
const clockFormat=new Intl.DateTimeFormat('id-ID',{hour:'2-digit',minute:'2-digit',second:'2-digit'})
function record(task,text){
  task.log.push(text)
  task.times ??= []
  task.times[task.log.length-1]=Date.now()
}
function showView(name){
  view=name
  for(const button of $('tabs').children){
    const selected=button.dataset.view===name
    button.setAttribute('aria-pressed',String(selected))
    $(button.dataset.view).hidden=!selected
  }
  if(name!=='inbox') reading=null
  if(name==='board') showBoard()
  if(name==='inbox') showInbox()
}
$('tabs').onclick=e=>{
  const button=e.target.closest('button')
  if(!button) return
  reading=null
  showView(button.dataset.view)
}
function emptyState(parent,text){
  const box=document.createElement('div')
  box.className='empty'
  const canvas=document.createElement('canvas')
  icon(canvas,'inbox')
  box.append(canvas,text)
  parent.append(box)
}
function taskCard(task){
  const button=document.createElement('button')
  button.className='task'
  const agent=agents[task.agent]
  const details=document.createElement('span')
  details.className='details'
  const title=document.createElement('b')
  title.textContent=task.text
  const status=document.createElement('small')
  status.textContent=(task.telegram?'Telegram · ':'')+agent.name+' · '+task.phase
  details.append(title,status)
  button.append(portrait(agent),details)
  if(task.result && !task.read){
    button.classList.add('unread')
    const badge=document.createElement('span')
    badge.className='read'
    badge.textContent='Baru'
    button.append(badge)
  }
  button.onclick=()=>task.result?readResult(task):openTask(task)
  return button
}
function showBoard(){
  const panel=$('focusTask')
  const queue=$('list')
  panel.replaceChildren()
  queue.replaceChildren()
  const running=active?.task
  const waiting=tasks.filter(task=>task!==running && (task.phase==='Antrean' || task.telegram && !task.result && !task.error))
  $('queueTitle').hidden=!waiting.length
  for(const task of waiting.toReversed()) queue.append(taskCard(task))
  if(!running){
    if(!waiting.length) emptyState(panel,'Belum ada tugas aktif')
    const recent=tasks.find(t=>t.result || t.error)
    if(recent){
      const heading=document.createElement('h2')
      heading.id='latest'
      heading.textContent='Hasil terakhir'
      panel.append(heading,taskCard(recent))
    }
    return
  }
  const phase=document.createElement('div')
  phase.className='phase'
  phase.textContent=(running.telegram?'Telegram · ':'')+(running.phase==='Bekerja'?'Tim sedang bekerja':running.phase==='Review'?'Vincent sedang meninjau':running.phase)
  const title=document.createElement('h2')
  title.textContent=running.text
  panel.append(phase,title)
  if(running.direct){
    phase.textContent='Vincent menjawab'
    const details=document.createElement('button')
    details.textContent='Detail pertanyaan'
    details.onclick=()=>openTask(running)
    panel.append(details)
    return
  }
  const parts=running.parts || [{agent:running.agent,delivered:!!running.result}]
  const received=parts.filter(p=>p.delivered).length
  const line=document.createElement('div')
  line.className='line'
  line.innerHTML='<strong>Laporan masuk</strong><span>'+received+' dari '+parts.length+'</span>'
  const track=document.createElement('div')
  track.className='track'
  track.setAttribute('aria-hidden','true')
  panel.append(line,track)
  for(const part of parts){
    const bar=document.createElement('i')
    bar.classList.toggle('done',!!part.delivered)
    track.append(bar)
    const agent=agents[part.agent]
    const row=agent.member.cloneNode(true)
    const state=running.parts?partStatus(part):part.delivered?'Diterima':running.phase
    row.querySelector('.status span').textContent=state
    row.classList.toggle('reported',!!part.delivered)
    row.onclick=()=>openTask(running,part)
    panel.append(row)
  }
  const summary=document.createElement('div')
  summary.className='manager'
  const note=document.createElement('div')
  const waitingFor=parts.filter(p=>!p.delivered && !p.error).map(p=>agents[p.agent].name)
  const description=running.phase==='Bekerja' && waitingFor.length ?
    'Menunggu '+new Intl.ListFormat('id').format(waitingFor) : running.log.at(-1).replace(/^Vincent /,'')
  note.innerHTML='<b>Vincent</b>'
  note.append(description)
  summary.append(portrait(manager),note)
  const details=document.createElement('button')
  details.className='secondary wide'
  details.textContent=running.result?'Buka hasil →':running.parts?'Buka laporan tim →':'Detail tugas →'
  details.onclick=()=>running.result?readResult(running):openTask(running)
  panel.append(summary,details)
}
function showInbox(){
  $('reading').hidden=!reading
  $('results').hidden=!!reading
  if(reading){
    $('subject').textContent=reading.text
    $('author').textContent=live?(reading.parts?.length?'Review Vincent':'Hasil dari '+agents[reading.agent].name):'Contoh offline · '+agents[reading.agent].name
    $('answer').textContent=reading.result
    return
  }
  const results=$('results')
  const finished=tasks.filter(t=>t.result || t.error || t.phase==='Dibatalkan')
  const renderKey=finished.map(task=>[
    task.id,task.phase,task.read?'1':'0',task.result?.length||0,
    task.error||'',task.times?.at(-1)||0
  ].join('\u0000')).join('\u0001')
  if(renderKey===inboxRenderKey) return
  inboxRenderKey=renderKey
  results.replaceChildren()
  if(!finished.length) emptyState(results,'Belum ada hasil')
  for(const task of finished) results.append(taskCard(task))
}
function readResult(task){
  task.read=true
  if(task.telegram) markTelegramRead(task)
  reading=task
  showView('inbox')
  $('answer').scrollTop=0
  refresh()
  if(document.fullscreenElement) document.exitFullscreen()
  if(matchMedia('(max-width:880px)').matches) $('panel').scrollIntoView({block:'start'})
}
$('back').onclick=()=>{reading=null;showInbox()}
$('fullResult').onclick=()=>openTask(reading)
$('mailbox').onclick=()=>{
  const first=tasks.find(t=>t.result && !t.read)
  if(first) readResult(first)
}
function updateMailbox(){
  const unread=tasks.filter(task=>task.result && !task.read).length
  $('unread').hidden=$('mailbox').hidden=unread===0
  $('unread').textContent=$('mailCount').textContent=unread
  const label=unread+' hasil belum dibaca. Buka hasil terbaru.'
  $('mailbox').title=label
  $('mailbox').setAttribute('aria-label',label)
}
$('activity').onclick=()=>{
  const open=$('timeline').hidden
  $('timeline').hidden=!open
  $('activity').setAttribute('aria-expanded',String(open))
  if(open) showHistory()
}
function showHistory(){
  const entries=$('entries')
  entries.replaceChildren()
  const events=tasks.flatMap(task=>task.log.map((text,i)=>({text,task,time:task.times?.[i]})).reverse())
  events.sort((a,b)=>(b.time||0)-(a.time||0))
  if(!events.length) emptyState(entries,'Belum ada aktivitas tugas')
  for(const event of events){
    const row=document.createElement('button')
    row.className='event'
    const time=document.createElement('time')
    time.textContent=event.time?clockFormat.format(event.time).replaceAll('.',':'):'—'
    if(!event.time) time.title='Waktu tidak tercatat'
    if(event.time) time.title=new Date(event.time).toLocaleString('id-ID')
    const message=document.createElement('span')
    message.textContent=event.text
    const title=document.createElement('small')
    title.textContent=event.task.text
    message.append(title)
    row.append(time,message)
    row.onclick=()=>openTask(event.task)
    entries.append(row)
  }
}
