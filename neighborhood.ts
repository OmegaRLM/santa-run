import {inside, normalize, tuning, type Point, type Roof} from './game.ts'

export type Village=ReturnType<typeof normalize>
export type Place={label:string,origin:Point}
export function coordinates(text:string):Point|undefined{
 const pair=text.trim().match(/^(?:https:\/\/(?:www\.)?google\.[^/]+\/maps\/[^@]*@)?(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)(?:,\d+(?:\.\d+)?z.*)?$/)
 if(!pair)return
 return valid([+pair[2],+pair[1]])
}
function valid(p:Point){
 if(!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>179.95||Math.abs(p[1])>85)
  throw Error('Choose a location between 85° south and 85° north, away from the date line.')
 return p
}
export function places(data:any):Place[]{
 const results:Place[]=[]
 for(const f of data.features??[]){
  const p=f.properties
  if(!p||f.geometry?.type!=='Point')continue
  const label=[...new Set([p.name,[p.housenumber,p.street].filter(Boolean).join(' '),p.district,p.city,p.state,p.postcode,p.country].filter(Boolean))].join(', ')
  if(label)results.push({label,origin:valid(f.geometry.coordinates)})
 }
 return results.slice(0,5)
}

export function query(origin:Point){
 const [lon,lat]=valid(origin).map(n=>Math.round(n*1000)/1000)
 const dy=250/111320,dx=dy/Math.cos(lat*Math.PI/180)
 const box=[lat-dy,lon-dx,lat+dy,lon+dx].map(n=>n.toFixed(6)).join(',')
 const filters=['way["building"]','rel["building"]["type"="multipolygon"]','way["highway"~"^(residential|living_street|service|unclassified|tertiary|secondary|primary|road)$"]','node["highway"="turning_circle"]']
 return '[out:json][timeout:18];('+filters.map(f=>f+'('+box+');').join('')+');out geom;'
}

type Node={lon:number,lat:number}
type Member={role:string,geometry:Node[],ref:number,type:string}
const point=(n:Node):Point=>[n.lon,n.lat]
const equal=(a:Point,b:Point)=>a[0]===b[0]&&a[1]===b[1]
// Join relation fragments in either direction, preserving separate outer rings.
function join(parts:Member[]){
 const paths=parts.map(p=>p.geometry.map(point))
 const rings:Point[][]=[]
 while(paths.length){
  const ring=paths.pop()!
  while(!equal(ring[0],ring.at(-1)!)){
   const end=ring.at(-1)!
   const index=paths.findIndex(p=>equal(p[0],end)||equal(p.at(-1)!,end))
   if(index<0)throw Error('Incomplete ring')
   const next=paths.splice(index,1)[0]
   if(!equal(next[0],end))next.reverse()
   ring.push(...next.slice(1))
  }
  rings.push(ring)
 }
 return rings
}

export function village(data:any,origin:Point):Village{
 valid(origin)
 if(data.remark||!Array.isArray(data.elements))throw Error('Map data was incomplete. Try a nearby street.')
 const features:any[]=[],members=new Set<number>()
 let skipped=0
 const local=([x,y]:Point):Point=>[(x-origin[0])*111320*Math.cos(origin[1]*Math.PI/180),(origin[1]-y)*111320]
 const near=(p:Point)=>local(p).every(v=>Math.abs(v)<320)
 function add(e:any,geometry:any){
  const p=e.tags
  const address=[p['addr:housenumber'],p['addr:street']].filter(Boolean).join(' ')
  features.push({id:e.type+'/'+e.id,properties:{...p,address},geometry})
 }
 for(const e of data.elements.filter(e=>e.type==='relation')){
  try{
   const ways:Member[]=e.members.filter(m=>m.type==='way')
   const polygons=join(ways.filter(m=>m.role!=='inner')).map(r=>[r])
   if(!polygons.length)throw Error()
   for(const hole of join(ways.filter(m=>m.role==='inner'))){
    const parent=polygons.find(p=>inside(hole[0],p))
    if(!parent)throw Error()
    parent.push(hole)
   }
   if(!polygons.flat(2).every(near))throw Error()
   add(e,{type:'MultiPolygon',coordinates:polygons})
   ways.forEach(w=>members.add(w.ref))
  }catch{skipped++}
 }
 const circles=data.elements.filter(e=>e.type==='node'&&e.tags?.highway==='turning_circle').map(point)
 for(const e of data.elements.filter(e=>e.type==='way'&&!members.has(e.id))){
  try{
   const coords:Point[]=e.geometry.map(point)
   if(e.tags.building){
    if(!coords.every(near)||e.tags.building==='no')throw Error()
    add(e,{type:'Polygon',coordinates:[coords]})
   }else if(e.tags.highway){
    // Avoid rendering an entire regional highway for one nearby segment.
    let line:Point[]=[],part=0
    function flush(){
     if(line.length>1){
      const turningCircles=circles.filter(p=>line.some(q=>equal(p,q)))
      add({...e,id:e.id+'/'+part++,tags:{...e.tags,turningCircles}},{type:'LineString',coordinates:line})
     }
     line=[]
    }
    for(const p of coords){if(near(p))line.push(p);else flush()}
    flush()
   }
  }catch{skipped++}
 }
 let map:Village
 try{map=normalize({features,origin,attribution:'© OpenStreetMap contributors'})}
 catch{throw Error('No playable block here. Try another street or play Farmington.')}
 map.skipped+=skipped
 if(!map.roads.length)throw Error('No usable streets here. Try another location.')
 if(map.roofs.length>700)throw Error('This area is too dense. Try a smaller residential street.')
 const high=new Set(map.roofs.filter(r=>r.height>=tuning.altitude-1||r.height<.5).map(r=>r.id))
 for(const roof of map.roofs){
  if(high.has(roof.id))roof.candidate=false
  roof.height=Math.min(tuning.altitude-1,Math.max(.5,roof.height))
  roof.target=false
 }
 if(new Set(map.roofs.filter(r=>r.candidate).map(r=>r.id)).size<10)
  throw Error('Fewer than ten mapped residential roofs here. Try a nearby street.')
 return map
}

export function center(r:Roof):Point{
 const line=r.rings[0].slice(1)
 const avg=(i:number)=>line.reduce((sum,p)=>sum+p[i],0)/line.length
 const c:Point=[avg(0),avg(1)]
 if(inside(c,r.rings))return c
 for(const [x,z] of line){
  const p:Point=[x*.9+c[0]*.1,z*.9+c[1]*.1]
  if(inside(p,r.rings))return p
 }
 return line[0]
}
export function suggested(map:Village){
 return map.roofs.find(r=>r.candidate&&inside([0,0],r.rings))
}
export function route(map:Village,home:string):Village{
 const houses=new Map<string,Point>()
 for(const r of map.roofs)if(r.candidate&&!houses.has(r.id))houses.set(r.id,center(r))
 const base=houses.get(home)
 if(!base)throw Error('Choose a residential roof.')
 const dist=(p:Point,q:Point)=>Math.hypot(p[0]-q[0],p[1]-q[1])
 const stops=new Set([home])
 // Grow a compact route, favoring a short next hop and a short trip home.
 let last=base
 while(stops.size<10){
  let next='',cost=Infinity
  for(const [id,p] of houses){
   if(stops.has(id)||dist(base,p)>210)continue
   const score=dist(last,p)+.55*dist(base,p)
   if(score<cost){cost=score;next=id}
  }
  if(!next)throw Error('Too few homes within 210 m. Choose a roof closer to the center.')
  stops.add(next);last=houses.get(next)!
 }
 return {...map,roofs:map.roofs.map(r=>({...r,target:stops.has(r.id)}))}
}
