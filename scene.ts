import * as T from 'three'
import {center as roofCenter} from './neighborhood.ts'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {inside,sweep,tuning,type Round,type normalize,type Point} from './game.ts'

const snow=0xe3f4ff,red=0xef2444,gold=0xffb438,pine=0x075852
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,10,8),cone=new T.ConeGeometry(.5,1,8)
const materials=new Map()
function paint(color:number,lit=false){
 const key=color+(lit?1e8:0)
 if(!materials.has(key))materials.set(key,lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.9}))
 return materials.get(key)
}
function piece(parent,color,x,y,z,w,h,d,geometry=cube,lit=false){
 const obj=new T.Mesh(geometry,paint(color,lit))
 obj.scale.set(w,h,d);obj.position.set(x,y,z);parent.add(obj)
 return obj
}
function batch(group){
 const sets=new Map()
 group.updateMatrixWorld()
 for(const obj of group.children){
  if(!sets.has(obj.material))sets.set(obj.material,[])
  const geo=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone()
  sets.get(obj.material).push(geo.applyMatrix4(obj.matrixWorld))
 }
 group.clear()
 for(const [material,parts] of sets){
  const mesh=new T.Mesh(mergeGeometries(parts),material)
  mesh.receiveShadow=mesh.castShadow=true
  group.add(mesh)
 }
}
function parcel(group,x,y,z,color){
 piece(group,color,x,y,z,1,1,1)
 piece(group,gold,x,y,z,.18,1.04,1.04)
 piece(group,gold,x,y,z,1.04,1.04,.18)
 for(const sign of [-1,1])piece(group,gold,x+.16*sign,y+.61,z,.44,.25,.24,ball).rotation.z=sign*.5
}
function santa(){
 const g=new T.Group(),brown=0xa95327
 piece(g,red,0,0,0,2.1,.65,3.6)
 piece(g,red,0,.48,1.5,2.1,1.15,.45)
 piece(g,gold,0,1.06,1.5,2.17,.13,.5)
 parcel(g,.42,.84,.83,0x00ad92);parcel(g,-.51,.74,.84,0x873bc8)
 piece(g,red,0,.96,-.52,1.67,1.72,1.56,ball)
 piece(g,snow,0,1.62,-.6,1.42,1.35,1.36,ball)
 piece(g,0xffb78a,0,1.84,-.91,1.11,.89,1.04,ball)
 piece(g,snow,0,2.18,-.67,1.54,.36,1.51,ball)
 piece(g,red,0,2.63,-.39,1.43,1.24,1.48,cone).rotation.x=.55
 piece(g,snow,0,3.15,-.04,.46,.46,.46,ball)
 for(const s of [-1,1]){
  piece(g,0x25182a,s*.22,1.93,-1.39,.12,.14,.12,ball)
  piece(g,red,s*.98,.43,0,.23,.86,3.6)
  piece(g,gold,s*.98,.89,0,.27,.13,3.65)
  piece(g,gold,s*.88,-.53,0,.15,.18,4.3)
  piece(g,gold,s*.88,-.25,-2.24,.15,.18,.8).rotation.x=.85
  piece(g,0x68331e,s*.88,.65,-3.15,.07,.07,4.5)
  const x=s*1.04
  piece(g,brown,x,.58,-5.8,.96,1.06,2,ball)
  piece(g,brown,x,1.27,-6.59,.88,1,1.13,ball)
  piece(g,red,x,1.24,-7.13,.34,.32,.32,ball,true)
  piece(g,red,x,.94,-6.38,.84,.26,.7)
  piece(g,gold,x,1.14,-6.29,.3,.3,.3,ball)
  piece(g,snow,x,.8,-4.88,.36,.42,.47,ball)
  for(const j of [-1,1]){
   piece(g,0x452130,x+.31*j,1.45,-6.93,.14,.14,.14,ball)
   piece(g,0x693525,x+.43*j,2,-6.55,.13,1.09,.14).rotation.z=-j*.44
   piece(g,0x693525,x+.68*j,2,-6.55,.12,.52,.14).rotation.z=-j*1.15
   for(const k of [-1,1])piece(g,brown,x+.24*j,.05,-5.8+k*.74,.19,.94,.21).rotation.x=.6*k
  }
 }
 batch(g)
 return g
}

export function makeScene(map:ReturnType<typeof normalize>){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,550)
 const renderer=new T.WebGLRenderer({antialias:true})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 const sky=0x90b5e2
 scene.background=new T.Color(sky)
 scene.fog=new T.FogExp2(sky,.0019)
 scene.add(new T.HemisphereLight(0xc4dcff,0xfababb,1.65))
 const sun=new T.DirectionalLight(0xffecd0,2.05)
 sun.position.set(-95,160,85)
 sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-205,right:205,top:205,bottom:-205,far:500})
 sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.12
 scene.add(sun)
 const town=new T.Group()
 scene.add(town)
 const ground=piece(scene,0xbdd9f6,0,-.3,0,1000,.6,1000)
 ground.receiveShadow=true
 for(const {line,width,circles} of map.roads){
  for(const [x,z] of circles)piece(town,0x546582,x,.01,z,1,1,1,new T.CylinderGeometry(10,10,.05,32))
  for(let i=1;i<line.length;i++){
   const [x,z]=line[i-1],[a,b]=line[i],len=Math.hypot(a-x,b-z)
   const road=piece(town,width>4?0x546582:0x99b5d5,(a+x)/2,.008,(b+z)/2,width,.05,len+.32)
   road.rotation.y=Math.atan2(a-x,b-z)
   if(width>4)for(let j=3;j<len;j+=7)
    piece(town,0xffedb6,x+(a-x)*j/len,.05,z+(b-z)*j/len,.2,.02,2.8).rotation.y=road.rotation.y
  }
 }
 let seed=717
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 const marks:any[]=[]
 const caps=new Map<string,any>()
 const vector=([x,z]:Point)=>new T.Vector2(x,-z)
 for(const roof of map.roofs){
  const {rings,height:h,target,id}=roof
  const shape=new T.Shape(rings[0].map(vector))
  shape.holes=rings.slice(1).map(hole=>new T.Path(hole.map(vector)))
  const walls=new T.ExtrudeGeometry(shape,{depth:h-.16,bevelEnabled:false})
  const wallColor=[0x9b4352,0x376176,0xb76749,0x447c7a,0x6370a1][Math.floor(rand()*5)]
  piece(town,wallColor,0,0,0,1,1,1,walls).rotation.x=-Math.PI/2
  const cap=new T.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:false})
  const lid=piece(target?scene:town,target?0xfe4351:snow,0,h-.16,0,1,1,1,cap)
  lid.rotation.x=-Math.PI/2
  if(roof.candidate){
   if(!caps.has(id))caps.set(id,[])
   caps.get(id).push({cap,h,point:roofCenter(roof)})
  }
  const ring=rings[0]
  for(let i=1;i<ring.length;i++){
   const [x,z]=ring[i-1],[a,b]=ring[i],len=Math.hypot(a-x,b-z)
   for(let j=2;j<len-1;j+=3.8){
    piece(town,rand()<.78?0xffd77d:0x354363,x+(a-x)*j/len,h*.52,z+(b-z)*j/len,1.22,1.52,.22,cube,true).rotation.y=Math.atan2(z-b,a-x)
   }
  }
  if(target){
   const [x,z]=roofCenter(roof)
   const center=new T.Vector3(x,h,z)
   const icon=new T.Group()
   parcel(icon,0,0,0,0xe3263c)
   batch(icon);icon.scale.setScalar(2.4)
   const halo=piece(scene,0xffed96,center.x,h+.05,center.z,1,1,1,new T.RingGeometry(2.5,2.93,48),true)
   halo.rotation.x=-Math.PI/2
   icon.position.copy(center);scene.add(icon)
   marks.push({id,icon,halo,lid,h,center})
  }
 }
 // Plant only in open snow, away from road centerlines and walls.
 for(let i=0;i<1150;i++){
  const x=rand()*380-190,z=rand()*390-195
  if(map.roofs.some(r=>inside([x,z],r.rings))||map.roads.some(({line,width,circles})=>circles.some(([a,b])=>Math.hypot(x-a,z-b)<11)||line.slice(1).some(([a,b],j)=>{
   const [u,v]=line[j],dx=a-u,dz=b-v
   const t=Math.min(1,Math.max(0,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)))
   return Math.hypot(x-u-dx*t,z-v-dz*t)<width/2+1
  })))continue
  const h=3+rand()*6
  piece(town,0x6a3432,x,h*.15,z,.6,h*.3,.6)
  for(let k=0;k<3;k++){
   const w=h*(.66-.12*k),y=h*(.41+.21*k)
   piece(town,pine,x,y,z,w,h*.55,w,cone)
   piece(town,snow,x,y+h*.072,z,w*.87,h*.46,w*.87,cone)
  }
 }
 batch(town)
 const sled=santa();scene.add(sled)
 const home=new T.Group()
 scene.add(home)
 const starShape=new T.Shape()
 for(let i=0;i<10;i++){
  const angle=i*Math.PI/5,r=i%2?1.3:2.9
  const x=Math.sin(angle)*r,y=Math.cos(angle)*r
  if(i===0)starShape.moveTo(x,y)
  else starShape.lineTo(x,y)
 }
 starShape.closePath()
 const star=piece(home,0xffef80,0,0,0,1,1,1,new T.ExtrudeGeometry(starShape,{depth:.4,bevelEnabled:false}),true)
 star.rotation.x=-1
 const glow=piece(home,0xffd144,0,0,0,1,1,1,new T.RingGeometry(3.4,3.75,48),true)
 glow.rotation.x=-Math.PI/2
 let homeId:string|undefined
 const overlays=new T.Group()
 home.add(overlays)
 const marker=piece(scene,0xffec56,0,0,0,1,1,1,new T.RingGeometry(1.65,2.05,40),true)
 marker.rotation.x=-Math.PI/2
 const gifts:any[]=[]
 const flakes=new T.BufferGeometry(),coords=new Float32Array(1600*3)
 for(let i=0;i<coords.length;i++)coords[i]=rand()*140-70
 flakes.setAttribute('position',new T.BufferAttribute(coords,3))
 const snowing=new T.Points(flakes,new T.PointsMaterial({color:0xffffff,size:2.4,sizeAttenuation:false,transparent:true,opacity:.8}))
 scene.add(snowing)
 function resize(){
  renderer.setPixelRatio(Math.min(1.7,devicePixelRatio))
  renderer.setSize(innerWidth,innerHeight)
 }
 document.body.prepend(renderer.domElement)
 resize();window.addEventListener('resize',resize)
 function render(game:Round,menu:boolean,guide:boolean,t:number){
  const aspect=innerWidth/innerHeight,H=menu?26:Math.max(43,50/aspect)
  Object.assign(camera,{left:-H*aspect,right:H*aspect,top:H,bottom:-H})
  camera.updateProjectionMatrix()
  const {x,z,angle}=game
  sled.position.set(x,tuning.altitude+.16*Math.sin(3*t),z)
  sled.rotation.y=menu?-1.05:-angle
  sled.scale.setScalar(menu?2.75:1.35)
  const focus=menu?new T.Vector3(x-10*aspect,15,z):new T.Vector3(x+Math.sin(angle)*10,7,z-Math.cos(angle)*10)
  camera.position.copy(focus).add(menu?new T.Vector3(0,70,100):new T.Vector3(0,106,56))
  camera.lookAt(focus)
  snowing.position.copy(focus);snowing.position.y=15-t*2%28
  if(homeId!==game.home){
   homeId=game.home
   overlays.clear()
   if(homeId){
    const parts=caps.get(homeId)
    for(const {cap,h} of parts)
     piece(overlays,gold,0,h-.13,0,1,1,1,cap).rotation.x=-Math.PI/2
    const {point:[x,z],h}=parts[0]
    star.position.set(x,h,z);glow.position.set(x,h+.1,z)
   }
  }
  home.visible=!!homeId
  if(homeId){
   for(const overlay of overlays.children)overlay.material=paint(game.homeReady?0xffb21b:0xbb873a,true)
   star.position.y=glow.position.y+3+.45*Math.sin(4*t)
   glow.scale.setScalar(1+.12*Math.sin(5*t))
   glow.visible=game.homeReady
  }
  for(const m of marks){
   const done=game.delivered.has(m.id)
   const active=m.id!==homeId&&game.roofs.some(r=>r.id===m.id&&r.target)
   m.lid.material=paint(!active?snow:done?0x00bf90:0xfe4351)
   m.icon.visible=m.halo.visible=active&&!done
   m.icon.position.y=m.h+2.3+.3*Math.sin(3*t)
   m.icon.rotation.y=t
  }
  marker.visible=!menu&&guide
  if(marker.visible){
   const hit=sweep(game.gift(),5,game.roofs)!
   marker.position.set(hit.point[0],(hit.roof?.height||0)+.15,hit.point[1])
   marker.material=paint(game.ready(hit.roof)?0x45fff2:0xffb000,true)
   marker.material.depthTest=false
   marker.renderOrder=10
  }
  while(gifts.length<game.gifts.length){
   const g=new T.Group();parcel(g,0,0,0,0xff173f);g.scale.setScalar(1.8);scene.add(g);gifts.push(g)
  }
  gifts.forEach((obj,i)=>{
   const g=game.gifts[i];obj.visible=!!g
   if(g){obj.position.set(g.x,g.y,g.z);obj.rotation.y=t*6}
  })
  renderer.render(scene,camera)
 }
 return Object.assign(render,{dispose(){
  window.removeEventListener('resize',resize)
  scene.traverse(obj=>{
   if(obj.geometry&&![cube,ball,cone].includes(obj.geometry))obj.geometry.dispose()
   if(obj===snowing)obj.material.dispose()
  })
  sun.shadow.dispose()
  renderer.dispose()
  renderer.domElement.remove()
 }})
}
