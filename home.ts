import type {normalize,Roof} from './game.ts'
import {route} from './neighborhood.ts'

export function matchHomes(roofs:Roof[],query:string){
 const aliases:Record<string,string>={north:'n',south:'s',east:'e',west:'w',street:'st',avenue:'ave',drive:'dr',lane:'ln',court:'ct',circle:'cir',road:'rd'}
 const clean=(s:string)=>s.toLowerCase().split(',')[0].replace(/[.]/g,'').trim().split(/\s+/).map(w=>aliases[w]||w).join(' ')
 const term=clean(query)
 return roofs.filter(r=>{
  if(!term||!r.candidate||!r.address)return false
  const a=clean(r.address)
  return [a,a.replace(/^(\d+) [nsew] /,'$1 ')].some(s=>s.startsWith(term))
 })
}

export function setupHome(map:ReturnType<typeof normalize>,commit:(id?:string)=>void,initial?:Roof,preview=false,onCancel?:()=>void,generated=preview){
 const dialog=document.querySelector('dialog')!
 const svg=document.querySelector<SVGSVGElement>('#picker')!
 const input=document.querySelector<HTMLInputElement>('#search')!
 const result=document.querySelector('#result')!
 const save=document.querySelector<HTMLButtonElement>('#save')!
 const choose=document.querySelector<HTMLButtonElement>('#choose')!
 const remove=document.querySelector<HTMLButtonElement>('#remove')!
 svg.replaceChildren()
 const points=map.roofs.flatMap(r=>r.rings[0])
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
 const x=Math.min(...xs)-8,z=Math.min(...zs)-8
 svg.setAttribute('viewBox',[x,z,Math.max(...xs)-x+8,Math.max(...zs)-z+8].join(' '))
 let selected=initial,draft:Roof|undefined
 const shapes=new Map<Roof,SVGPathElement>()
 function show(list:Roof[]){
  draft=list.length&&list.every(r=>r.id===list[0].id)?list[0]:undefined
  save.disabled=!draft
  let stops=new Set<string>(),error=''
  if(generated&&draft){
   try{stops=new Set(route(map,draft.id).roofs.filter(r=>r.target).map(r=>r.id))}
   catch(e){error=(e as Error).message;save.disabled=true}
  }
  for(const [r,path] of shapes){
   path.classList.toggle('highlight',list.includes(r)||draft?.id===r.id)
   path.classList.toggle('planned',stops.has(r.id)&&r.id!==draft?.id)
  }
  result.textContent=draft?draft.address||'Selected roof':list.length?list.length+' matches · Keep typing or pick a roof':input.value?'No match here. Pick a light roof instead.':'North is up · Gold marks your selection'
  if(error)result.textContent=error
  else if(stops.size)result.textContent+=' · 9 red stops, then gold'
 }
 function path(d:string){
  const p=document.createElementNS('http://www.w3.org/2000/svg','path')
  p.setAttribute('d',d);svg.append(p);return p
 }
 for(const road of map.roads){
  const p=path('M'+road.line.join(' L'))
  p.setAttribute('fill','none');p.setAttribute('stroke','#536f88');p.setAttribute('stroke-width',String(road.width))
 }
 for(const r of map.roofs){
  const p=path(r.rings.map(ring=>'M'+ring.join(' L')+'Z').join(' '))
  p.setAttribute('fill-rule','evenodd')
  p.setAttribute('fill','#60798c')
  if(!r.candidate)continue
  shapes.set(r,p);p.classList.add('house')
  const title=document.createElementNS(svg.namespaceURI,'title')
  title.textContent=r.address||'Residential roof';p.append(title)
  p.onclick=()=>{input.value=r.address||'';show([r])}
 }
 input.oninput=()=>show(matchHomes(map.roofs,input.value))
 input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(draft)save.click()}}
 choose.disabled=false
 save.textContent=preview?'Build route':'Set home'
 let applied=false
 choose.onclick=()=>{
  input.value='';remove.hidden=!selected;show(selected?[selected]:[])
  dialog.showModal()
  if(preview&&!initial)result.textContent='Pick your home on the map or search this block.'
  input.focus()
 }
 dialog.onclose=()=>{input.value='';result.textContent='';if(!applied)onCancel?.()}
 document.querySelector<HTMLButtonElement>('#cancel')!.onclick=()=>dialog.close()
 function apply(r?:Roof){
  try{commit(r?.id)}catch(error){result.textContent=(error as Error).message;return}
  applied=true
  selected=r;dialog.close()
  choose.textContent=r?'★  Your home · Final stop +500   /   Change':'☆  Choose your home'
  document.querySelector<HTMLButtonElement>('#start')!.focus()
 }
 save.onclick=()=>{if(draft)apply(draft)}
 remove.onclick=()=>apply()
 if(preview){choose.click();remove.hidden=true}
}
