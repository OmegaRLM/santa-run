export type Point=[number,number]
export type Roof={id:string,rings:Point[][],height:number,target:boolean,attribution:string,candidate?:boolean,address?:string}
export const tuning={speed:16,altitude:16,gravity:21,seconds:60,height:5,turn:2.25}
export const step=1/120

export function inside([x,z]:Point, rings:Point[][]){
 function inRing(r:Point[]){
  let hit=false
  for(let i=1;i<r.length;i++){
   const [a,b]=r[i-1], [c,d]=r[i]
   if((b>z)!=(d>z) && x<a+(c-a)*(z-b)/(d-b))hit=!hit
  }
  return hit
 }
 return inRing(rings[0])&&!rings.slice(1).some(inRing)
}

export function normalize(data:any, overrides:Record<string,boolean>={}){
 const {origin,attribution}=data
 const [lon,lat]=origin
 const roofs:Roof[]=[], roads:{id:string,line:Point[],width:number,attribution:string,circles:Point[]}[]=[]
 let skipped=0
 function project([x,y]:Point):Point{
  if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>180||Math.abs(y)>90)throw Error()
  return [(x-lon)*111320*Math.cos(lat*Math.PI/180),(lat-y)*111320]
 }
 for(const feature of data.features){
  try{
   const {id,properties:p,geometry:{type,coordinates:c}}=feature
   if(!id||!Array.isArray(c)||!c.length)throw Error()
   if(type==='LineString'&&p.highway&&c.length>=2){
    roads.push({id,attribution,line:c.map(project),width:p.service==='alley'||p.highway==='service'?3:9,circles:(p.turningCircles??[]).map(project)})
    continue
   }
   if(!p.building||!['Polygon','MultiPolygon'].includes(type))throw Error()
   const candidate=!['shed','garage','garages'].includes(p.building) &&
     (overrides[id]??['house','residential','detached','apartments','semidetached_house'].includes(p.building))
   const target=candidate&&(!data.targets||data.targets.includes(id))
   const parts=type==='Polygon'?[c]:c
   roofs.push(...parts.map((part:any,i:number)=>{
    if(!part.length)throw Error()
    const rings=part.map((ring:Point[])=>{
     const r=ring.map(project)
     if(r.length<4||String(r[0])!==String(r.at(-1))||
      Math.abs(r.slice(1).reduce((s,[x,z],j)=>s+x*r[j][1]-z*r[j][0],0))<0.01)throw Error()
     return r
    })
    const h=Number(String(p.partHeights?.[i]??p.height).replace(/ *m$/,''))
    const floors=Number(p['building:levels'])
    const height=h>0&&isFinite(h)?h:floors>0&&isFinite(floors)?floors*3:tuning.height
    return {id,attribution,rings,height,target,candidate,address:p.address}
   }))
  }catch{skipped++}
 }
 if(new Set(roofs.filter(r=>r.target).map(r=>r.id)).size<2)
  throw Error('Too few delivery roofs. Load the bundled Denver block.')
 return {origin,attribution,roads,roofs,skipped}
}

type Gift={x:number,y:number,z:number,vx:number,vz:number,vy:number}
export function sweep(g:Gift,dt:number,roofs:Roof[]){
 // Solve for each descending plane crossing, then take the earliest valid one.
 const time=(h:number)=>(g.vy+Math.sqrt(g.vy*g.vy+2*tuning.gravity*(g.y-h)))/tuning.gravity
 let t=time(0),roof:Roof|undefined
 const point=(s:number):Point=>[g.x+s*g.vx,g.z+s*g.vz]
 for(const r of roofs){
  if(r.height>g.y)continue
  const s=time(r.height)
  if(s<=dt&&s<t&&inside(point(s),r.rings)){t=s;roof=r}
 }
 if(t<=dt)return {point:point(t),roof}
}

export class Round{
 home?:string
 roofs:Roof[]
 delivered=new Set<string>()
 total:number
 score=0; streak=0; best=0; ticks=0; elapsed=0
 x=0; z=0; angle=0; speed=tuning.speed
 gifts:Gift[]=[]
 bounds:number[]
 react=(message:string,points:number)=>{}
 constructor(roofs:Roof[],home?:string){
  const chosen=home&&roofs.find(r=>r.id===home&&r.candidate)
  if(chosen){
   this.home=chosen.id
   if(!chosen.target){
    const [x,z]=chosen.rings[0][0]
    const distance=(r:Roof)=>Math.hypot(r.rings[0][0][0]-x,r.rings[0][0][1]-z)
    const far=roofs.filter(r=>r.target).sort((a,b)=>distance(b)-distance(a))[0]
    roofs=roofs.map(r=>({...r,target:r.id===home||r.target&&r.id!==far.id}))
   }
  }
  this.roofs=roofs
  const targets=roofs.filter(r=>r.target)
  this.total=new Set(targets.map(r=>r.id)).size
  const points=targets.flatMap(r=>r.rings[0])
  const xs=points.map(p=>p[0]), zs=points.map(p=>p[1])
  this.bounds=[Math.min(...xs)-27,Math.max(...xs)+27,Math.min(...zs)-27,Math.max(...zs)+35]
  const regular=targets.filter(r=>r.id!==this.home)
  const south=Math.max(...regular.flatMap(r=>r.rings[0].map(p=>p[1])))
  const first=regular.find(r=>r.rings[0].some(p=>p[1]===south))!.rings[0]
  this.x=first.reduce((v,p)=>v+p[0],0)/first.length
  this.z=south+32
 }
 get left(){return this.total-this.delivered.size}
 get homeReady(){return !!this.home&&this.left===1&&!this.done}
 ready(r?:Roof){return !!r?.target&&!this.delivered.has(r.id)&&(r.id!==this.home||this.homeReady)}
 get time(){return Math.max(0,tuning.seconds-this.ticks*step)}
 get done(){return !this.left||!this.time}
 gift():Gift{return {x:this.x,z:this.z,y:tuning.altitude,vy:0,vx:Math.sin(this.angle)*this.speed,vz:-Math.cos(this.angle)*this.speed}}
 drop(){if(!this.done)this.gifts.push(this.gift())}
 contact(r?:Roof){
  if(this.done)return
  if(r&&r.id===this.home&&!this.homeReady){
   this.streak=0
   this.react('Save home for last!',0)
   return
  }
  if(!r?.target||this.delivered.has(r.id)){
   this.streak=0
   this.react(!r?'Snow delivery!':r.target?'Already wrapped!':'Wrong roof!',0)
   return
  }
  this.delivered.add(r.id)
  this.best=Math.max(this.best,++this.streak)
  const points=r.id===this.home?500:this.streak>=3?150:100
  this.score+=points
  this.react(points===500?'Home for Christmas! +500':points===150?'+150  •  Streak bonus':'+100  •  Delivered!',points)
 }
 advance(seconds:number,turn=0,throttle=0){
  this.elapsed+=seconds
  while(this.elapsed+1e-10>=step&&!this.done){
   this.elapsed-=step
   const [l,r,n,s]=this.bounds
   this.speed=Math.min(24,Math.max(9,this.speed+throttle*12*step))
   let steer=turn
   if(this.x<l||this.x>r||this.z<n||this.z>s){
    const delta=Math.atan2((l+r)/2-this.x,this.z-(n+s)/2)-this.angle
    steer=Math.max(-1,Math.min(1,Math.atan2(Math.sin(delta),Math.cos(delta))*3))
   }
   this.angle+=steer*tuning.turn*step
   const {vx,vz}=this.gift()
   this.x+=vx*step; this.z+=vz*step
   this.gifts=this.gifts.filter(g=>{
    const hit=sweep(g,step,this.roofs)
    if(hit){this.contact(hit.roof);return false}
    g.x+=step*g.vx;g.z+=step*g.vz
    g.y+=step*g.vy-tuning.gravity*step*step/2
    g.vy-=step*tuning.gravity
    return true
   })
   this.ticks++
  }
 }
}
