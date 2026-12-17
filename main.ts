import {normalize,Round} from './game.ts'
import {makeScene} from './scene.ts'
import {setupHome} from './home.ts'
import {setupOnline} from './online.ts'
import {route,suggested,type Village} from './neighborhood.ts'

const el=(q:string)=>document.querySelector<HTMLElement>(q)!
const button=document.querySelector<HTMLButtonElement>('#start')!
const ctx=document.querySelector<HTMLCanvasElement>('#map')!.getContext('2d')!
let audio:AudioContext|undefined,muted=false
function note(hz:number,duration=.24,delay=0){
 if(!audio||muted)return
 const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+delay
 osc.frequency.value=hz
 gain.gain.setValueAtTime(.09,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
 osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+duration)
}

async function boot(){
 const farm=new URLSearchParams(location.search).get('map')!=='denver'
 const id=farm?'farmington':'denver'
 document.title='Santa Run · '+(farm?'Farmington':'Denver')
 el('nav a[href="?map='+id+'"]').setAttribute('aria-current','page')
 el('#street').textContent=farm?'Secretariat Way':'East Dakota Avenue'
 if(!farm&&location.hash==='#fallback')el('#notice').textContent='Farmington unavailable. Denver is ready instead.'
 let map=normalize(await (await fetch('./'+id+'.geojson')).json())
 console.info('Skipped features',map.skipped)
 let game=new Round(map.roofs)
 const summary=el('#summary')
 const original=summary.innerHTML
 let home:string|undefined
 let render=makeScene(map)
 let custom=false
 function selectHome(id?:string,next?:Village){
  if(next&&id){
   const routed=route(next,id)
   const replacement=makeScene(routed)
   try{replacement(new Round(routed.roofs,id),true,true,0)}
   catch(error){replacement.dispose();throw Error('Could not draw this area. Cancel and try a different street.')}
   render.dispose()
   render=replacement
   map=routed
   custom=true
   document.title='Santa Run · Your neighborhood'
   el('nav [aria-current]').removeAttribute('aria-current')
   el('#find').setAttribute('aria-current','page')
   el('#street').textContent='Your neighborhood'
   el('#notice').textContent=''
   console.info('Skipped features',map.skipped)
  }
  home=id
  game=new Round(map.roofs,id)
  summary.innerHTML=home?'Deliver to <b>9 red roofs</b>, then follow the gold star.<br>Finish at <b>your home</b> within 60 seconds.':original
  button.textContent='Start delivery →'
  button.focus()
  document.body.classList.remove('won')
 }
 function bindPicker(){
  setupHome(map,id=>selectHome(id,custom?map:undefined),map.roofs.find(r=>r.id===home),false,undefined,custom)
 }
 bindPicker()
 setupOnline(next=>{
  setupHome(next,id=>{
   selectHome(id,next)
   queueMicrotask(bindPicker)
  },suggested(next),true,bindPicker)
 })
 const keys=new Set<string>()
 let playing=false,guide=true,last=performance.now(),clearAt=0
 function start(){
  if(playing)return
  audio??=new AudioContext()
  void audio.resume()
  game=new Round(map.roofs,home)
  document.body.classList.remove('won')
  game.react=(message,points)=>{
   el('output').textContent=message
   clearAt=performance.now()+950
   if(points){note(784);note(1175,.45,.08);if(points>100)note(1568,.5,.16)}
   else{note(196);note(131,.25,.1)}
  }
  el('output').textContent=''
  el('main').hidden=true;el('aside').hidden=false
  playing=true;keys.clear();last=performance.now()
  note(523);note(659,.25,.1);note(784,.35,.2)
 }
 button.onclick=start
 function key(e:KeyboardEvent){
  if(e.key===' ')return 'Space'
  if(e.key.length===1)return 'Key'+e.key.toUpperCase()
  return e.key==='Unidentified'?e.code:e.key
 }
 window.addEventListener('keydown',e=>{
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return
  const code=key(e)
  if(code==='Enter'&&!playing){
   if(!(e.target instanceof HTMLAnchorElement||e.target instanceof HTMLButtonElement))start()
   return
  }
  if(!playing)return
  keys.add(code)
  if(code==='Space'){e.preventDefault();game.drop();note(440,.13)}
  if(code==='KeyG')guide=!guide
  if(code==='KeyM')muted=!muted
 })
 window.addEventListener('keyup',e=>keys.delete(key(e)))
 window.addEventListener('blur',()=>keys.clear())
 const held=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
 function hud(){
  el('#clock').textContent='0:'+String(Math.ceil(game.time)).padStart(2,'0')
  if(game.time>59)el('#clock').textContent='1:00'
  el('#left').textContent=String(game.left)
  el('#score').textContent=String(game.score)
  el('#streak').textContent=String(game.streak)
  el('footer span').textContent=guide?'on':'off'
  ctx.clearRect(0,0,280,370)
  const [west,east,north,south]=game.bounds
  const scale=Math.min(244/(east-west+24),334/(south-north+24))
  ctx.save();ctx.translate(140,185);ctx.scale(scale,scale)
  ctx.translate(-(east+west)/2,-(north+south)/2)
  for(const road of map.roads){
   ctx.strokeStyle='#546886';ctx.lineWidth=road.width*.65;ctx.beginPath()
   road.line.forEach(([x,z])=>ctx.lineTo(x,z));ctx.stroke()
   ctx.fillStyle=ctx.strokeStyle
   for(const [x,z] of road.circles){ctx.beginPath();ctx.arc(x,z,9,0,2*Math.PI);ctx.fill()}
  }
  el('#mission').textContent=!home?'':game.homeReady?'★ Deliver home now · +500':'★ Your home · Save for last'
  for(const r of game.roofs.filter(r=>r.target)){
   ctx.fillStyle=r.id===home?'#ffca39':game.delivered.has(r.id)?'#44c7af':'#ff5364'
   ctx.beginPath();r.rings[0].forEach(([x,z])=>ctx.lineTo(x,z));ctx.fill()
   if(r.id===home){
    const ring=r.rings[0]
    const mean=(i:number)=>ring.reduce((s,p)=>s+p[i],0)/ring.length
    ctx.font='bold '+(30/scale)+'px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.strokeStyle='#172b44';ctx.lineWidth=4/scale
    ctx.strokeText('★',mean(0),mean(1));ctx.fillText('★',mean(0),mean(1))
   }
  }
  ctx.translate(game.x,game.z);ctx.rotate(game.angle)
  ctx.fillStyle='#ffed8b';ctx.beginPath();ctx.moveTo(0,-12);ctx.lineTo(9,10);ctx.lineTo(0,6);ctx.lineTo(-9,10);ctx.fill()
  ctx.restore()
 }
 function frame(now:number){
  if(playing){
   game.advance(Math.max(0,now-last)/1000,held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),held('KeyW','ArrowUp')-held('KeyS','ArrowDown'))
   if(now>clearAt)el('output').textContent=''
   hud()
   if(game.done){
    playing=false
    el('aside').hidden=true;el('main').hidden=false
    el('#summary').innerHTML='<b>'+(game.left?'Time’s up!':'Route complete!')+' &nbsp; '+game.score+' points</b><br>'+game.delivered.size+' / '+game.total+' delivered &nbsp; · &nbsp; Best streak '+game.best
    button.textContent='Fly again'
    if(home&&!game.left){
     document.body.classList.add('won')
     summary.innerHTML='<b>✦ Home for Christmas! +500 ✦</b><br>'+game.score+' points · '+game.total+' delivered · Best streak '+game.best
     ;[784,988,1175,1568].forEach((hz,i)=>note(hz,.65,.35+i*.13))
    }
    note(659);note(523,.6,.2)
   }
  }
  last=now
  render(game,!playing&&!(home&&!game.left),guide,now/1000)
  requestAnimationFrame(frame)
 }
 frame(last)
 button.disabled=false;button.textContent='Start delivery  →'
}
boot().catch(error=>{
 console.error(error)
 if(new URLSearchParams(location.search).get('map')!=='denver'){
  location.replace('?map=denver#fallback')
  return
 }
 el('#summary').textContent=String(error)
 button.textContent='Reload Denver';button.disabled=false;button.onclick=()=>location.reload()
})
