const rooms=[
  ['Kantor Vincent',14,4],['Ruang riset',50,4],['Ruang QA',86,4],
  ['Studio desain',14,54],['Area santai',50,75],['Ruang developer',85,54]
]
rooms.forEach(([text,x,y])=>{
  const label=document.createElement('span')
  label.className='roomName'
  label.textContent=text
  label.style.left=x+'%'
  label.style.top=y+'%'
  $('scene').append(label)
})
const agentLayout={
  Vincent:{x:19,y:34,tint:'#634b32',example:'Cari pantun ABAB tentang kerja sama.'},
  Jacky:{x:35,y:31,tint:'#614637',example:'Cari pantun ab ab'},
  Clarisa:{x:21,y:72,tint:'#633a55',example:'Buat rancangan halaman utama toko online.'},
  Marco:{x:82,y:72,tint:'#374769',example:'Buat contoh kode validasi email dengan JavaScript.'},
  Leticia:{x:84,y:29,tint:'#54406d',example:'Buat skenario uji fitur checkout di perangkat seluler.'}
}
const agents=Agents.list.map(def=>({
  name:def.name,
  role:def.title,
  ...agentLayout[def.name]
}))
const manager=agents[0]
// Routes follow the visible room doors and pass around the briefing partitions.
const officePaths={
  Jacky:[[26,38],[29,40],[31,36],[31,32],[35,31]],
  Clarisa:[[26,38],[29,41],[30,68],[28,83],[22,74]],
  Marco:[[26,38],[30,41],[30,69],[70,69],[72,86],[80,74]],
  Leticia:[[26,38],[30,41],[30,69],[70,69],[70,45],[76,41],[80,33],[84,29]]
}

function renderAgent(agent,x,y,pose,time,speech=''){
  const frame=agent.poses[pose][Math.floor(time/(pose.startsWith('idle')?650:150))%4]
  if(agent.frame!==frame){
    agent.canvas.width=frame.width
    agent.canvas.height=frame.height
    agent.canvas.getContext('2d').drawImage(frame,0,0)
    agent.frame=frame
  }
  agent.button.style.left=x+'%'
  agent.button.style.top=y+'%'
  agent.button.style.zIndex=Math.round(y)
  agent.bubble.hidden=!speech
  agent.bubble.textContent=speech
  agent.button.classList.toggle('moving', ['left','right','up','down'].includes(pose))
  agent.button.classList.toggle('talking',pose==='idleleft' || pose==='idleright')
  if(agent===manager) agent.pointer.hidden=!!speech || !!active || !!agent.breakStatus
}
function resetScene(){
  for(const agent of agents){
    if(agent.breakStatus) continue
    agent.button.classList.remove('carrying')
    renderAgent(agent,agent.x,agent.y,'idledown',0)
  }
}
function portrait(agent){
  const img=new Image()
  img.src=agent.avatar
  img.alt=''
  img.style.setProperty('--tint',agent.tint)
  return img
}

// Each waypoint marks the character's feet, as percentages of the 3:2 floor plan.
function segmentTime([x,y],[endX,endY]){
  return Math.hypot(endX-x,(endY-y)/1.5)*40
}
function walk(actor,route,time){
  let remaining=time
  for(let i=1;i<route.length;i++){
    const [x,y]=route[i-1]
    const dx=route[i][0]-x
    const dy=route[i][1]-y
    const duration=segmentTime(route[i-1],route[i])
    if(remaining<duration){
      const p=remaining/duration
      const foot=y+dy*p
      const dir=dx ? (dx>0?'right':'left') : (dy>0?'down':'up')
      renderAgent(actor,x+dx*p,foot,dir,time)
      return false
    }
    remaining-=duration
  }
  renderAgent(actor,...route.at(-1),'idledown',time)
  return true
}

// A break uses the same paths in both directions. Keep progress per person so
// someone called back mid-walk can turn around on the exact same floor tile.
const loungePaths={
  Vincent:[[24,37],[28,41],[30,49],[30,68],[50,69]],
  Jacky:[[39,31],[40,43],[40,68],[50,69]],
  Clarisa:[[27,83],[29,73],[31,68],[50,69]],
  Marco:[[72,86],[70,69],[50,69]],
  Leticia:[[76,41],[72,45],[70,55],[70,69],[50,69]]
}
const plazaPaths={
  Vincent:[[24,37],[28,41],[30,49],[30,56],[39,56]],
  Jacky:[[39,31],[40,43],[40,58]],
  Clarisa:[[27,83],[29,73],[30,69],[38,64]],
  Marco:[[72,86],[70,69],[68,61],[61,58]],
  Leticia:[[76,41],[72,45],[70,54],[68,58]]
}
const visitPaths={
  Marco:[[72,86],[70,69],[70,45],[76,41],[80,33]],
  Clarisa:[[27,83],[29,73],[30,68],[30,48],[28,41],[26,38]],
  Jacky:[[39,31],[42,31],[70,31],[76,31]],
  Leticia:[[76,41],[72,45],[70,55],[70,69],[70,82]],
  Vincent:[[24,37],[29,41],[30,69],[28,83]]
}
const smallTalk=[
  ['Ngopi dulu?', 'Boleh!', 'Kopi susu?', 'Pas banget!'],
  ['Lihat senjanya!', 'Bagus ya!', 'Foto dulu?', 'Ayo!'],
  ['Mau camilan?', 'Ada apa?', 'Roti cokelat.', 'Makasih!'],
  ['Kopinya enak!', 'Racikan baru.', 'Bagi resep?', 'Tentu!']
]
let outing=null
let nextBreak=3200
let nextVisitor=2
let breakCount=0

function setBreakStatus(person,status){
  person.agent.breakStatus=status
  person.agent.button.classList.toggle('coffee',status==='Ngopi')
  updateTeam()
}
function beginBreak(){
  const free=agents.filter(agent=>
    !isWorking(agent) && !tasks.some(task=>task.phase==='Antrean' &&
      (agents[task.agent]===agent || task.parts?.some(p=>agents[p.agent]===agent))))
  if(!free.length) return
  let place=['plaza','pc','lounge','visit','plaza','lounge','visit','pc'][breakCount%8]
  let first=free.includes(agents[nextVisitor])?agents[nextVisitor]:free[0]
  const guests=[]
  if(place==='pc' && free.includes(agents[1])) first=agents[1]
  else if(place==='pc') place='plaza'
  if(place==='visit'){
    const visits=[[3,4],[2,0],[1,4],[4,3],[0,2]].filter(pair=>pair.every(i=>free.includes(agents[i])))
    if(visits.length){
      const pair=visits[Math.floor(Math.random()*visits.length)]
      guests.push(...pair.map(i=>agents[i]))
    }else place='plaza'
  }
  if(!guests.length) guests.push(first)
  if(place==='plaza' || (place==='lounge' && breakCount%2===0)){
    const others=free.filter(a=>(a.x>50)!==(first.x>50))
    if(others.length) guests.push(others[Math.floor(Math.random()*others.length)])
    guests.sort((a,b)=>a.x-b.x)
  }
  const people=guests.map((agent,index)=>{
    const path=[[agent.x,agent.y]]
    if(place==='pc') path.push([41,31],[51,31],[66,31])
    else if(place==='visit'){
      if(index===0) path.push(...visitPaths[agent.name])
    }else{
      path.push(...(place==='plaza'?plazaPaths:loungePaths)[agent.name])
      if(place==='plaza') path.push([agent.x>50?60:40,58])
      else path.push([50,70],[50,89],[guests.length===1?54:index===0?45:55,89])
    }
    let duration=0
    for(let i=1;i<path.length;i++) duration+=segmentTime(path[i-1],path[i])
    return {agent,path,back:path.toReversed(),duration,progress:0}
  })
  // Stagger the shared doorway, even when the two walks have different lengths.
  people.sort((a,b)=>a.path.at(-1)[0]-b.path.at(-1)[0])
  const arrival=Math.max(...people.map(p=>p.duration))
  for(const [i,person] of people.entries()){
    person.progress=person.duration-arrival-(place==='lounge'?i*610:0)
    setBreakStatus(person,{lounge:'Ke pantri',plaza:'Ke tengah',pc:'PC kanan',visit:person.duration?'Berkunjung':'Menunggu'}[place])
  }
  let dialogue=smallTalk[Math.floor(Math.random()*smallTalk.length)]
  if(place==='visit') dialogue=['Ada ide baru?', 'Ada sketsa!', 'Boleh lihat?', 'Yuk, sini.']
  if(place==='plaza') dialogue=['Lihat papan tugasnya!', 'Sudah siap.', 'Ngopi dulu?', 'Ayo!']
  outing={people,place,dialogue,phase:'going',time:0}
  nextVisitor=(nextVisitor+1)%agents.length
  breakCount++
}
function returnFromBreak(){
  if(!outing || outing.phase==='returning') return
  const atTable=outing.phase==='rest'
  outing.phase='returning'
  for(const [i,person] of outing.people.entries()){
    person.progress=Math.max(0,person.progress)
    person.delay=atTable?i*500:0
    setBreakStatus(person,'Kembali')
  }
}
function animateBreak(elapsed){
  if(!outing){
    nextBreak-=elapsed
    if(nextBreak<=0 && (!active || (active.step==='work' && !active.task.parts))) beginBreak()
    return
  }
  const {people,phase,dialogue,place}=outing
  if(phase==='going'){
    for(const person of people){
      person.progress=Math.min(person.duration,person.progress+elapsed*.75)
      walk(person.agent,person.path,Math.max(0,person.progress))
    }
    if(people.every(p=>p.progress===p.duration)){
      outing.phase='rest'
      const status=people.length===2?'Ngobrol':place==='pc'?'PC kanan':place==='lounge'?'Ngopi':'Santai'
      for(const person of people) setBreakStatus(person,status)
    }
    return
  }
  if(phase==='rest'){
    outing.time+=elapsed
    const turn=Math.floor(outing.time/1650)
    for(const [i,person] of people.entries()){
      const {agent,path}=person
      const chatting=people.length===2 && turn<dialogue.length
      const talking=chatting && turn%2===i
      const pose=chatting ? (i===0?'idleright':'idleleft') : place==='pc'?'idleup':'idledown'
      const speech=talking ? dialogue[turn] : ''
      if(place==='lounge' && !chatting && agent.breakStatus!=='Ngopi') setBreakStatus(person,'Ngopi')
      renderAgent(agent,...path.at(-1),pose,outing.time,speech)
    }
    const stay=people.length===1?4800:place==='lounge'?10100:6600
    if(outing.time>=stay) returnFromBreak()
    return
  }
  for(const person of people){
    if(person.delay>0){
      person.delay-=elapsed
      continue
    }
    person.progress=Math.max(0,person.progress-elapsed)
    walk(person.agent,person.back,person.duration-person.progress)
  }
  if(people.every(p=>p.progress===0)){
    for(const person of people) setBreakStatus(person,'')
    outing=null
    nextBreak=2200+Math.random()*2800
    startNext()
    updateMessage()
  }
}
