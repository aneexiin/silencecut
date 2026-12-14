const $ = id => document.getElementById(id)
const labels = {
  privacy:['Обработка на устройстве','Processed on device'],
  title:['Сократи паузы','Shorten pauses'],
  hint:['Перетащи озвучку сюда или попробуй на демозаписи.','Drop a recording here or try the demo below.'],
  open:['Выбрать аудио','Open audio'], before:['До','Before'],after:['После','After'],
  legend:['К удалению','To remove'],settings:['Настройки','Settings'],reset:['Сбросить','Reset'],
  gate:['Порог тишины','Silence threshold'], minimum:['Пауза от','Minimum pause'],
  keep:['Оставить в паузе','Retain per pause'], review:['Найденные паузы','Detected pauses'],
  reviewHint:['Сними галочку, чтобы оставить паузу целиком.','Uncheck a pause to keep it intact.'],
  result:['Результат','Result'],export:['Скачать WAV','Download WAV'],
  foot:['MP3, WAV, M4A и другие форматы браузера · До 10 минут · Моно и стерео','MP3, WAV, M4A and other browser formats · Up to 10 minutes · Mono and stereo'],
  drop:['Отпусти файл здесь','Drop audio here'],none:['Длинных пауз нет. Попробуй уменьшить длительность.','No long pauses. Try lowering the minimum.'],
  clear:['Снять все','Clear all'],all:['Выбрать все','Select all'],cut:['Склейка','Preview'],listen:['Послушать','Listen'],
  saved:['Сэкономлено','Saved'],seconds:['с','s'],ms:['мс','ms'], db:['дБ','dB'],
  loading:['Читаю аудио…','Reading audio…'],error:['Не удалось прочитать файл. Попробуй WAV или MP3.','Cannot read this file. Try WAV or MP3.'],
  limit:['Выбери моно или стерео до 10 минут и 100 МБ.','Choose mono or stereo up to 10 minutes and 100 MB.'],
  changed:['Настройки изменились. Проверь выбор пауз заново.','Settings changed. Review your selection again.']
}
let en = Number(!navigator.language.startsWith('ru'))
const t = key => labels[key][en]
const clock = seconds => {
  const ticks=Math.round(seconds*10)
  return Math.floor(ticks/600)+':'+String(Math.floor(ticks/10)%60).padStart(2,'0')+'.'+ticks%10
}
const wave=$('wave'), brush=wave.getContext('2d')
let source, analysis, edited, cuts=[], after=false, demo=true, filename='Studio demo.wav'
let context, player, offset=0, started=0, token=0, loading=false
const current=()=>after?edited:source
const selected=()=>cuts.filter(c=>c.on)
const position=()=>player?Math.min(current().duration,offset+context.currentTime-started):offset

function demoAudio(){
  const sr=44100
  const buffer=new AudioBuffer({sampleRate:sr,numberOfChannels:1,length:sr*14})
  const data=buffer.getChannelData(0)
  let time=.16,k=0
  for(const [count,gap] of [[7,1.3],[6,.85],[8,1.72],[5,1.02],[4,0]]){
    for(let i=0;i<count;i++){
      const hz=[220,330,415,494,370,330,247,277,220,415][k++%10]
      const duration=.19+.12*Math.sin(k*7)**2
      for(let j=0;j<duration*sr;j++){
        const s=j/sr, phase=Math.PI*2*hz*s
        data[Math.floor(time*sr)+j]=(.14+.24*Math.cos(k*11)**2)*Math.sin(Math.PI*s/duration)**.68*
          (Math.sin(phase)+.42*Math.sin(2*phase)+.17*Math.sin(3*phase))
      }
      time+=duration+.035
    }
    time+=gap
  }
  return buffer
}
const channels=buffer=>Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i))
function setSource(buffer,name,isDemo){
  stop()
  source=buffer;filename=name;demo=isDemo;after=false
  analysis=Silence.analyze(channels(buffer),buffer.sampleRate)
  $('name').textContent=name
  $('demo').hidden=!demo
  detect()
}
function detect(){
  stop()
  const keep=$('keep')
  keep.max=Math.min(500,Number($('min').value)-20)
  for(const id of ['db','min','keep']) $(id+'Val').value=$(id).value+' '+t(id==='db'?'db':'ms')
  cuts=Silence.pauses(analysis,+$('db').value,+$('min').value,+keep.value).map(c=>({...c,on:true}))
  rebuild()
}
function rebuild(){
  stop()
  const active=selected()
  if(!active.length) edited=source
  else{
    const length=source.length-active.reduce((n,c)=>n+c.b-c.a,0)
    edited=new AudioBuffer({length,sampleRate:source.sampleRate,numberOfChannels:source.numberOfChannels})
    channels(source).forEach((data,i)=>edited.copyToChannel(Silence.render(data,active,source.sampleRate),i))
  }
  $('original').textContent=clock(source.duration)
  $('short').textContent=clock(edited.duration)
  $('savings').textContent=t('saved')+' '+(source.duration-edited.duration).toFixed(2)+' '+t('seconds')+' · '+Math.round(100*(1-edited.duration/source.duration))+'%'
  renderRows();refresh()
}
function renderRows(){
  const rows=$('rows'), scroll=rows.scrollTop, rate=source.sampleRate
  rows.replaceChildren()
  $('count').textContent=cuts.length
  $('all').disabled=!cuts.length
  $('all').textContent=cuts.every(c=>c.on)?t('clear'):t('all')
  if(!cuts.length)rows.textContent=t('none')
  let removed=0
  for(const [i,c] of cuts.entries()){
    const row=document.createElement('div'),check=document.createElement('input')
    const stamp=document.createElement('b'),delta=document.createElement('span'),play=document.createElement('button')
    row.className='pause'; check.type='checkbox';check.checked=c.on
    check.setAttribute('aria-label',(en?'Shorten pause ':'Сократить паузу ')+(i+1))
    stamp.textContent=clock(c.a/rate)+' – '+clock(c.b/rate)
    delta.textContent=c.on?'−'+((c.b-c.a)/rate).toFixed(2)+' '+t('seconds'):''
    check.onchange=()=>{c.on=check.checked;rebuild();rows.children[i].firstChild.focus({preventScroll:true})}
    const cutAt=(c.a-removed)/rate
    play.textContent='▶ '+t(c.on?'cut':'listen')
    play.onclick=()=>{
      stop();after=c.on;refresh()
      const a=c.on?cutAt:c.a/rate,b=c.on?cutAt:c.b/rate
      start(Math.max(0,a-.8),Math.min(current().duration,b+.8))
    }
    if(c.on)removed+=c.b-c.a
    row.append(check,stamp,delta,play);rows.append(row)
  }
  rows.scrollTop=scroll
}
function draw(){
  const w=wave.width,h=wave.height,pixel=wave.width/wave.clientWidth
  if(!w||!current())return
  const mid=.43*h,buffer=current(),arrays=channels(buffer),bars=Math.max(1,Math.floor(w/(4*pixel)))
  brush.clearRect(0,0,w,h)
  brush.fillStyle='#ffffff15'
  for(let i=0;i<=10;i++)brush.fillRect(w*i/10,0,1,h*.84)
  const spans=after?[]:selected()
  brush.fillStyle='#ffa07433'
  for(const c of spans)brush.fillRect(w*c.a/buffer.length,0,w*(c.b-c.a)/buffer.length,h*.84)
  let index=0
  for(let i=0;i<bars;i++){
    const a=buffer.length*i/bars,b=buffer.length*(i+1)/bars
    let peak=0
    for(const arr of arrays)for(let j=Math.floor(a);j<b;j+=Math.max(1,Math.floor((b-a)/1200)))peak=Math.max(peak,Math.abs(arr[j]))
    while(index<spans.length&&spans[index].b<=a)index++
    const cut=spans[index]&&spans[index].a<=a
    const y=Math.max(1.7*pixel,Math.sqrt(peak)*h*.39)
    brush.fillStyle=cut?'#ffad78':'#a2edbf'
    brush.fillRect(i*w/bars,mid-y,w/bars*.65,y*2)
  }
  brush.font=12*pixel+'px Arial';brush.fillStyle='#c2d4ce'
  const ticks=wave.clientWidth<450?4:6
  for(let i=0;i<=ticks;i++){
    brush.textAlign=i===0?'left':i===ticks?'right':'center'
    brush.fillText(clock(buffer.duration*i/ticks),i*w/ticks,h-2)
  }
  updateClock()
}
function updateClock(){
  const seconds=position()
  $('time').textContent=clock(seconds)+' / '+clock(current().duration)
  wave.setAttribute('aria-valuenow',seconds.toFixed(2))
  wave.style.background='linear-gradient(to right,transparent 0,transparent calc('+seconds/current().duration*100+'% - 1px),white calc('+seconds/current().duration*100+'% - 1px),white calc('+seconds/current().duration*100+'% + 1px),transparent calc('+seconds/current().duration*100+'% + 1px)) 0 0/100% 84% no-repeat'
}
function refresh(){
  $('before').setAttribute('aria-pressed',String(!after))
  $('after').setAttribute('aria-pressed',String(after))
  document.querySelector('small').style.visibility=after?'hidden':'visible'
  wave.setAttribute('aria-valuemax',current().duration.toFixed(2))
  draw()
}
function stop(at=0){
  if(player){player.onended=null;player.stop();player.disconnect();player=null}
  offset=at;$('play').textContent='▶';$('play').setAttribute('aria-label','Play')
  if(source)updateClock()
}
function start(at,end=current().duration){
  context??=new AudioContext()
  context.resume()
  stop(at>=current().duration?0:at)
  const node=context.createBufferSource()
  node.buffer=current();node.connect(context.destination)
  player=node;started=context.currentTime
  node.onended=()=>{if(player===node)stop()}
  node.start(0,offset,end-offset)
  $('play').textContent='Ⅱ';$('play').setAttribute('aria-label','Pause')
  function tick(){if(node===player){updateClock();requestAnimationFrame(tick)}}
  tick()
}
$('play').onclick=()=>player?stop(position()):start(offset)
$('rewind').onclick=()=>stop()
function seek(at){
  const wasPlaying=!!player
  stop(Math.min(current().duration,Math.max(0,at)))
  if(wasPlaying)start(offset)
}
wave.onpointerdown=e=>seek(current().duration*e.offsetX/wave.clientWidth)
wave.onkeydown=e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();seek(position()+(e.key==='ArrowRight'?1:-1))}
}
function switchTrack(next){
  if(next===after)return
  let frame=position()*source.sampleRate, skipped=0
  for(const {a,b} of selected()){
    if(after){
      if(frame<a)break
      frame+=b-a
    }else{
      if(frame<a)break
      skipped+=Math.min(frame,b)-a
    }
  }
  const running=!!player
  stop();after=next;offset=(frame-skipped)/source.sampleRate;refresh()
  if(running)start(offset)
}
$('before').onclick=()=>switchTrack(false)
$('after').onclick=()=>switchTrack(true)
$('all').onclick=()=>{const on=cuts.some(c=>!c.on);cuts.forEach(c=>c.on=on);rebuild()}
$('reset').onclick=()=>{
  for(const id of ['db','min','keep'])$(id).value=$(id).defaultValue
  $('notice').textContent='';detect()
}
for(const id of ['db','min','keep']){
  $(id).oninput=()=>{
    $(id+'Val').value=$(id).value+' '+t(id==='db'?'db':'ms')
    if(id==='min'){$('keep').max=Math.min(500,+$('min').value-20);$('keepVal').value=$('keep').value+' '+t('ms')}
  }
  $(id).onchange=()=>{
    if(cuts.some(c=>!c.on))$('notice').textContent=t('changed')
    detect()
  }
}
function translate(){
  document.documentElement.lang=en?'en':'ru'
  $('lang').textContent=en?'RU':'EN'
  document.body.dataset.drop=t('drop')
  document.querySelectorAll('[data-text]').forEach(el=>el.textContent=t(el.dataset.text))
  if(source){for(const id of ['min','db','keep'])$(id).oninput();rebuild()}
}
$('lang').onclick=()=>{en=1-en;translate()}
$('open').onclick=()=>$('file').click()
$('file').onchange=e=>{loadAudio(e.target.files[0]);e.target.value=''}
async function loadAudio(file){
  if(!file)return
  const job=++token
  stop()
  loading=true;$('save').disabled=true;$('notice').textContent=t('loading')
  try{
    if(file.size>100000000)throw RangeError()
    context??=new AudioContext()
    const audio=await context.decodeAudioData(await file.arrayBuffer())
    if(job!==token)return
    if(audio.duration>600||audio.numberOfChannels>2)throw RangeError()
    setSource(audio,file.name,false);$('notice').textContent=''
  }catch(e){
    if(job===token)$('notice').textContent=t(e instanceof RangeError?'limit':'error')
  }finally{if(job===token){loading=false;$('save').disabled=false}}
}
window.addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('drag')})
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('drag')})
window.addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('drag');loadAudio(e.dataTransfer.files[0])})
$('save').onclick=()=>{
  if(loading)return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([Silence.wav(channels(edited),edited.sampleRate)],{type:'audio/wav'}))
  link.download=filename.replace(/\.[^.]*$/,'')+'-cut.wav'
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
new ResizeObserver(()=>{
  wave.width=Math.round(wave.clientWidth*devicePixelRatio)
  wave.height=Math.round(wave.clientHeight*devicePixelRatio)
  draw()
}).observe(wave)
translate();setSource(demoAudio(),'Studio demo.wav',true)

