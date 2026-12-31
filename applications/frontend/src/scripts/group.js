// Enter through the side aisles and gather around the briefing board.
const meetingPaths={
  Vincent:[[24,37],[28,41],[30,49],[30,56],[39,56],[43,51]],
  Jacky:[[39,31],[40,43],[40,58]],
  Clarisa:[[27,83],[29,73],[31,68],[38,68],[43,68]],
  Marco:[[72,86],[70,69],[68,61],[62,68],[57,68]],
  Leticia:[[76,41],[72,45],[70,54],[68,57],[61,58]]
}
function briefingPose(agent){
  if(agent.name==='Jacky') return 'idleright'
  if(agent.name==='Leticia') return 'idleleft'
  return 'idleup'
}
function startGroup(task){
  const participants=[manager,...task.parts.map(p=>agents[p.agent])]
  const members=participants.map((agent,index)=>{
    const route=[[agent.x,agent.y],...meetingPaths[agent.name]]
    return {agent,part:task.parts[index-1],route,back:route.toReversed(),seat:route.at(-1)}
  })
  active={task,members,timers:new Map(),elapsed:0,step:'gather'}
  if(task.reviewStarted){
    advance('review','Review','Vincent melanjutkan review.')
    runParallel(active,task)
  }else if(task.parts.some(p=>p.submitted)){
    advance('work','Bekerja','Tim melanjutkan tugas.')
    for(const part of task.parts) if(!part.answer && !part.error) runParallel(active,part)
  }else{
    advance('gather','Delegasi','Tim berkumpul di depan papan delegasi.')
  }
}

function groupExample(task,part){
  if(part===task) return 'Contoh review Vincent\n\n'+task.parts.map(p=>agents[p.agent].name+' — '+p.answer.split('\n')[0]).join('\n')+'\n\nPeriksa kesesuaian tiap usulan dengan kebutuhan pengguna sebelum melanjutkan.'
  return examples[part.agent]
}

async function runParallel(job,part,failures=0){
  const task=job.task
  const review=part===task
  const extra={text:task.text,source:task.source}
  if(review) extra.reports=task.parts.map(p=>({name:agents[p.agent].name,result:p.answer}))
  else extra.team=task.parts.map(p=>agents[p.agent].name)
  let reply
  if(live){
    try{
      // Each UUID identifies a single server job, including across refreshes.
      reply=await requestTask(part,part.accepted?'poll':'start',extra)
      if(active!==job) return
      part.accepted=true
      failures=0
    }catch{
      if(active!==job) return
      failures++
      reply=failures>=3?{error:'Koneksi ke AI Office gagal. Periksa server lokal.'}:{}
    }
  }else reply={result:groupExample(task,part)}
  if(reply.error) part.error=reply.error
  else if(reply.result) part.answer=reply.result
  else job.timers.set(part.id,setTimeout(()=>runParallel(job,part,failures),900))
  refresh()
}

function moveGroup(members,returning,time){
  let arrived=true
  for(const member of members){
    const route=returning?member.back:member.route
    if(!walk(member.agent,route,time)) arrived=false
  }
  return arrived
}

function animateGroup(){
  const job=active
  const {task,members,elapsed:t}=job
  switch(job.step){
    case 'gather':
      if(moveGroup(members,false,t)) advance('brief','Delegasi','Vincent membagi tugas sesuai peran.')
      break
    case 'brief':
      for(const m of members){
        if(m.agent===manager) renderAgent(manager,...m.seat,'talk',t,'Kerja tim!')
        else renderAgent(m.agent,...m.seat,briefingPose(m.agent),t)
      }
      if(t>=1250){
        for(const p of task.parts) p.submitted=true
        advance('depart','Bekerja','Tim mulai bekerja secara paralel.')
        for(const p of task.parts) runParallel(job,p)
      }
      break
    case 'depart':
      renderAgent(manager,...members[0].seat,'idledown',t)
      if(moveGroup(members.slice(1),true,t)) advance('work','Bekerja','Vincent menunggu laporan tim.')
      break
    case 'work':
      renderAgent(manager,...members[0].seat,'idledown',t)
      for(const m of members.slice(1)){
        const {part,agent}=m
        if(part.error){
          renderAgent(agent,agent.x,agent.y,'idledown',t,'Kendala')
        }else if(part.delivered){
          renderAgent(agent,...m.seat,'idleup',t)
        }else if(!part.answer || t<1700){
          const actions={Jacky:'Riset…',Clarisa:'Desain…',Marco:'Pengembangan…',Leticia:'Pemeriksaan…'}
          const speech=task.parts.filter(p=>!p.delivered && !p.error).indexOf(part)<2?actions[agent.name]:''
          renderAgent(agent,agent.x,agent.y,'work',t,speech)
        }else{
          if(m.started===undefined) m.started=t
          agent.button.classList.add('carrying')
          if(walk(agent,m.route,t-m.started)){
            agent.button.classList.remove('carrying')
            part.delivered=true
            record(task,'Vincent menerima laporan '+agent.name+'.')
            refresh()
          }
        }
      }
      if(task.parts.every(p=>p.delivered || p.error)){
        if(task.parts.some(p=>p.error)){
          task.error='Sebagian laporan gagal. Laporan yang diterima dapat dibuka di bawah.'
          advance('failed','Gagal',task.error)
          finish()
          return
        }
        task.reviewStarted=true
        task.submitted=true
        advance('review','Review','Semua laporan diterima. Vincent meninjau hasil tim.')
        runParallel(job,task)
      }
      break
    case 'review':
      renderAgent(manager,...members[0].seat,'work',t,'Review…')
      for(const m of members.slice(1)) renderAgent(m.agent,...m.seat,'idleup',t)
      if(task.error){
        advance('failed','Gagal',task.error)
        finish()
      }else if(task.answer && t>=1600){
        task.result=task.answer
        delete task.answer
        advance('home','Selesai','Vincent menyelesaikan review tim.')
        if(currentDetail===task) $('events').open=false
      }
      break
    case 'home':
      if(t<850) renderAgent(manager,...members[0].seat,'done',t,'Selesai!')
      else if(moveGroup(members,true,t-850)) finish()
      break
  }
}
