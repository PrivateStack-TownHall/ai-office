const fs = require('node:fs')
const path = require('node:path')
const {randomBytes, randomUUID} = require('node:crypto')
const {spawnSync} = require('node:child_process')
const {setTimeout: delay} = require('node:timers/promises')

const Agents = require('../../../shared/agents.js')
const Handoff = require('../../../shared/handoff.js')
const agents = Agents.names
const {selectTeam} = Agents
const help = 'Kirim tugas dalam chat ini. Vincent akan membagi pekerjaan dan mengirim hasil review.\n\nContoh: Jacky dan Clarisa, buat konsep poster kopi pagi.\n\n/tugas [deskripsi] · /status · /bantuan'
const dataPath = path.resolve(__dirname, '../../.data')
const statePath = path.join(dataPath, 'telegram.json')

function providerNote(job) {
  if (!job?.provider) return ''
  const label = job.model ? job.provider + ' · ' + job.model : job.provider
  return job.fallbackFrom ? ' (fallback dari ' + job.fallbackFrom + ' ke ' + label + ')' : ' (' + label + ')'
}

// Only the Windows account running AI Office can decrypt the saved token.
function protect(value, encrypt) {
  const operation = encrypt ? 'Protect' : 'Unprotect'
  const script = [
    'Add-Type -AssemblyName System.Security',
    '$bytes = [Convert]::FromBase64String([Console]::In.ReadToEnd())',
    '$result = [Security.Cryptography.ProtectedData]::'+operation+'($bytes,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser)',
    '[Console]::Write([Convert]::ToBase64String($result))'
  ].join('; ')
  const exe = path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const result = spawnSync(exe,['-NoProfile','-NonInteractive','-Command',script],{
    input:encrypt?Buffer.from(value).toString('base64'):value,encoding:'utf8',windowsHide:true,timeout:15000
  })
  if(result.status!==0 || !result.stdout) throw new Error('Penyimpanan token Windows gagal.')
  return encrypt ? result.stdout : Buffer.from(result.stdout,'base64').toString('utf8')
}

function splitMessage(text) {
  const pieces=[]
  while(text.length>4000){
    let end=text.lastIndexOf('\n',4000)
    if(end<2000) end=4000
    if(/[\uD800-\uDBFF]/.test(text[end-1])) end--
    pieces.push(text.slice(0,end))
    text=text.slice(end)
  }
  return [...pieces,text]
}

async function telegramApi(token,method,body,signal) {
  const response=await fetch('https://api.telegram.org/bot'+token+'/'+method,{
    method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body),signal:AbortSignal.any([signal,AbortSignal.timeout(35000)])
  })
  const data=await response.json()
  if(!data.ok){
    const error=new Error('Telegram API')
    error.code=data.error_code
    error.delay=data.parameters?.retry_after
    throw error
  }
  return data.result
}

function problem(error) {
  if(error.code===401 || error.code===404) return 'Token bot tidak valid. Periksa token dari BotFather.'
  if(error.code===409) return 'Bot sedang dipakai oleh layanan lain atau memiliki webhook aktif.'
  if(error.code===403) return 'Telegram menolak pengiriman. Periksa apakah bot diblokir.'
  return 'Koneksi ke Telegram terganggu. Periksa internet dan coba lagi.'
}

function createBridge(submit, options={}) {
  const file=options.path || statePath
  const api=options.api || telegramApi
  const encrypt=options.protect || protect
  const onUpdate=options.onUpdate || (() => {})
  const taskStore=options.taskStore || null
  const db=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{tasks:[],outbox:[]}
  let token, pairing, controller, warning, connecting=false, sending=false
  let working=false
  let revision=randomUUID()

  function save(changedTask){
    fs.mkdirSync(path.dirname(file),{recursive:true})
    const temp=file+'.tmp'
    fs.writeFileSync(temp, JSON.stringify(db), {mode:0o600})
    fs.renameSync(temp,file)
    revision=randomUUID()
    if(changedTask && taskStore){
      const {chatId, messageId, replyIds, ...publicTask} = changedTask
      taskStore.save({...publicTask, channel:'telegram'})
    }
    onUpdate(revision)
  }
  function event(task,phase,text){
    task.phase=phase
    task.log.push(text)
    task.times.push(Date.now())
    save(task)
  }
  function pairLink(){
    pairing={key:randomBytes(24).toString('base64url'),expires:Date.now()+600000}
  }
  function status(previous) {
    const link=pairing && pairing.expires>Date.now()?'https://t.me/'+db.username+'?start='+pairing.key:null
    return {username:db.username,connected:!!db.owner,link,warning,revision,
      tasks:revision===previous?undefined:db.tasks.map(({chatId,messageId,...task})=>task)}
  }
  function enqueue(chatId,text,replyTo,taskId) {
    for(const part of splitMessage(text)) db.outbox.push({chatId,text:part,replyTo,taskId})
  }
  async function flush(){
    if(sending || !controller || !token) return
    sending=true
    const signal=controller.signal
    try{
      while(db.outbox.length && !signal.aborted){
        const item=db.outbox[0]
        try{
          const sent=await api(token,'sendMessage',{chat_id:item.chatId,text:item.text,
            link_preview_options:{is_disabled:true},
            reply_parameters:item.replyTo?{message_id:item.replyTo,allow_sending_without_reply:true}:undefined},signal)
          db.outbox.shift()
          const delivered=db.tasks.find(task=>task.id===item.taskId)
          if(delivered && sent?.message_id) (delivered.replyIds ??= []).push(sent.message_id)
          if(item.taskId && !db.outbox.some(m=>m.taskId===item.taskId)){
            const task=db.tasks.find(t=>t.id===item.taskId)
            if(task) event(task,task.phase,task.error?'Pemberitahuan kegagalan dikirim ke Telegram.':'Hasil dikirim ke Telegram.')
            else save()
          }else save()
        }catch(error){
          if(signal.aborted) return
          warning=problem(error)
          if(error.code===403 || error.code===400){
            db.outbox.shift()
            if(item.taskId){
              const task=db.tasks.find(t=>t.id===item.taskId)
              db.outbox=db.outbox.filter(m=>m.taskId!==item.taskId)
              if(task) event(task,task.phase,'Telegram menolak pengiriman. Buka hasil di AI Office.')
              else save()
            }else save()
          }else await delay((error.delay || 5)*1000,undefined,{signal})
        }
      }
    }catch(error){
      if(!signal.aborted) warning=problem(error)
    }finally{sending=false}
  }

  function accept(update){
    const msg=update.message
    const text=msg?.text?.trim()
    if(!text || msg.chat?.type!=='private' || msg.from?.is_bot || msg.chat.id!==msg.from?.id) return
    const chat=msg.chat.id
    if(!db.owner){
      if(pairing && Date.now()<pairing.expires && text==='/start '+pairing.key){
        db.owner=chat
        pairing=null
        enqueue(chat,'AI Office terhubung. '+help)
      }
      return
    }
    if(chat!==db.owner) return
    if(/^\/(start|help|bantuan)(?:\s|$)/i.test(text)) return enqueue(chat,help)
    if(/^\/status(?:@\w+)?(?:\s|$)/i.test(text)){
      const current=db.tasks.find(t=>!t.result && !t.error) || db.tasks[0]
      return enqueue(chat,current?current.phase+' · '+current.text:'Belum ada tugas dari Telegram.')
    }
    const brief=text.replace(/^\/tugas(?:\s|$)/i,'').trim()
    if(!brief || brief.startsWith('/') || brief.length>500) return enqueue(chat,'Kirim deskripsi tugas maksimal 500 karakter. Ketik /bantuan untuk contoh.')
    if(db.tasks.some(t=>t.chatId===chat && t.messageId===msg.message_id)) return
    const sequence=Handoff.sequence(brief)
    const replyId=msg.reply_to_message?.message_id
    const parent=replyId && db.tasks.find(t=>t.chatId===chat && (t.messageId===replyId || t.replyIds?.includes(replyId)))
    const sourceReq=!sequence ? Handoff.asksForSource(brief) : null
    const reports=Handoff.outputs(parent)
    const source=sourceReq
      ? (replyId ? reports.find(r=>r.author===sourceReq.author) : Handoff.latestOutput(db.tasks.filter(t=>t.chatId===chat), sourceReq.author))
      : (parent?.parts?.length===1 ? reports[0] : reports.at(-1))
    if((sourceReq || replyId) && !source) return enqueue(chat,'Hasil sumber belum tersedia. Balas pesan tugas yang sudah selesai atau review terbaru dari Vincent.',msg.message_id)
    const direct=!source && !sequence && Handoff.directQuestion(brief)
    const team=direct ? [] : sequence ? [sequence.from, sequence.to] : sourceReq ? [sourceReq.target] : selectTeam(brief)
    const task={id:randomUUID(),agent:0,telegram:true,chatId:chat,messageId:msg.message_id,text:brief,source,sequence,
      log:[],times:[],read:false,phase:'Antrean',
      parts:team.map(name=>({agent:agents.indexOf(name),id:randomUUID()}))}
    task.direct=direct
    db.tasks.unshift(task)
    if(direct){event(task,'Antrean','Vincent menerima pertanyaan.');return}
    if(source) event(task,'Antrean','Lampiran dari '+source.author+' · '+source.brief)
    enqueue(chat,'Vincent menerima tugas. Tim: '+team.join(', ')+'. Saya akan mengirim review setelah laporan masuk.',msg.message_id)
    event(task,'Antrean','Vincent menerima tugas dari Telegram untuk '+team.join(', ')+'.')
  }

  async function processTask(task){
    if(task.direct){
      event(task,'Bekerja','Vincent menyiapkan jawaban.')
      const instant=Handoff.officeAnswer(task.text)
      if(instant){
        task.result=instant
        task.provider='local'
        task.model='office-faq'
        enqueue(task.chatId,'Vincent\n\n'+task.result,task.messageId,task.id)
        event(task,'Selesai','Vincent menjawab langsung.')
        return
      }
      const directJob={id:task.id,name:'Vincent',text:task.text,channel:'telegram'}
      task.result=await submit(directJob)
      task.provider=directJob.provider
      task.model=directJob.model
      enqueue(task.chatId,'Vincent\n\n'+task.result,task.messageId,task.id)
      event(task,'Selesai','Vincent menjawab langsung'+providerNote(directJob)+'.')
      return
    }
    const team=task.parts.map(p=>agents[p.agent])
    if(!task.parts.every(p=>p.delivered)){
      for(const part of task.parts) part.submitted=true
      event(task,'Bekerja','Vincent membagi tugas kepada '+team.join(', ')+'.')
      async function runPart(part,brief,source){
        if(part.delivered || part.error) return
        const name=agents[part.agent]
        const partJob={id:part.id,name,text:brief,source,team:team.length>1 && !task.sequence?team:undefined,channel:'telegram'}
        try{
          part.answer=await submit(partJob)
          part.delivered=true
          part.provider=partJob.provider
          part.model=partJob.model
          event(task,'Bekerja','Vincent menerima laporan '+name+providerNote(partJob)+'.')
        }catch{
          part.error='Gagal memproses tugas.'
          event(task,'Bekerja','Laporan '+name+' gagal diproses.')
        }
      }
      if(task.sequence){
        const [firstPart,secondPart]=task.parts
        const firstAuthor=task.sequence.from || agents[firstPart.agent]
        await runPart(firstPart,task.sequence.first,task.source)
        if(firstPart.delivered){
          await runPart(secondPart,task.sequence.second,{taskId:task.id,reportId:firstPart.id,author:firstAuthor,brief:task.sequence.first,result:firstPart.answer})
        }
      }else{
        await Promise.all(task.parts.map(part=>runPart(part,task.text,task.source)))
      }
    }
    if(task.parts.some(p=>p.error)) throw new Error('Gagal')
    task.reviewStarted=true
    event(task,'Review','Semua laporan diterima. Vincent meninjau hasil tim.')
    const reports=task.parts.map(p=>({name:agents[p.agent],result:p.answer}))
    const reviewJob={id:task.id,name:'Vincent',text:task.text,reports,channel:'telegram'}
    task.result=await submit(reviewJob)
    task.provider=reviewJob.provider
    task.model=reviewJob.model
    enqueue(task.chatId,'Review Vincent\n\n'+task.result,task.messageId,task.id)
    event(task,'Selesai','Vincent menyelesaikan review tim'+providerNote(reviewJob)+'.')
  }
  async function drain(){
    if(working || !db.owner) return
    working=true
    try{
      let task
      while((task=db.tasks.findLast(t=>!t.result && !t.error))){
        try{await processTask(task)}
        catch{
          task.error='Tugas gagal diproses. Periksa koneksi dan konfigurasi AI, lalu kirim ulang tugas.'
          enqueue(task.chatId,task.error,task.messageId,task.id)
          event(task,'Gagal',task.error)
        }
        void flush()
      }
    }finally{working=false}
  }

  async function listen(signal){
    while(!signal.aborted){
      try{
        const updates=await api(token,'getUpdates',{offset:db.offset,timeout:20,allowed_updates:['message']},signal)
        if(signal.aborted) return
        warning=undefined
        for(const update of updates){
          if(update.update_id<(db.offset||0)) continue
          db.offset=update.update_id+1
          accept(update)
          save()
        }
        void flush()
        void drain()
      }catch(error){
        if(signal.aborted) return
        warning=problem(error)
        await delay((error.delay||5)*1000)
      }
    }
  }
  function start(){
    controller=new AbortController()
    if(!db.owner) pairLink()
    void listen(controller.signal)
    void flush()
    void drain()
  }
  async function connect(value,replace=false){
    if(connecting || (db.owner && !replace)) throw new Error('Bot sudah terhubung atau sedang dipasangkan.')
    if(replace && !db.owner) throw new Error('Bot belum dipasangkan.')
    if(!/^\d+:[\w-]{20,100}$/.test(value)) throw new Error('Masukkan token bot dari BotFather.')
    connecting=true
    try{
      const signal=AbortSignal.timeout(20000)
      const bot=await api(value,'getMe',{},signal)
      if(replace && (bot.username!==db.username || String(bot.id)!==token?.split(':')[0])){
        throw new Error('Token harus berasal dari bot yang sama.')
      }
      const hook=await api(value,'getWebhookInfo',{},signal)
      if(hook.url) throw new Error('Bot memiliki webhook aktif. Gunakan bot khusus AI Office.')
      if(!bot.is_bot || !/^\w+$/.test(bot.username)) throw new Error('Identitas bot tidak valid.')
      const encrypted=encrypt(value,true)
      if(db.username!==bot.username) delete db.offset
      db.username=bot.username
      const previous=db.token
      db.token=encrypted
      try {save()} catch {
        db.token=previous
        throw new Error('Penyimpanan token gagal. Periksa akses folder data.')
      }
      controller?.abort()
      token=value
      warning=undefined
      start()
    }catch(error){
      if(error.message.startsWith('Bot ') || error.message.startsWith('Token ') || error.message.startsWith('Penyimpanan ') || error.message.startsWith('Identitas ')) throw error
      throw new Error(problem(error))
    }finally{connecting=false}
  }
  if(db.token){
    try{token=encrypt(db.token,false);start()}
    catch{warning='Token tidak bisa dibuka oleh akun Windows ini.'}
  }else if(options.bootstrapToken){
    void connect(options.bootstrapToken.trim()).catch(error=>{warning=error.message})
  }
  return {status,connect,renew(){if(token && !db.owner) pairLink()},stop(){controller?.abort()}}
}
module.exports={createBridge,splitMessage,selectTeam,protect}
