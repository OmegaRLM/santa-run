import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Round,normalize,sweep,inside} from './game.ts'
import {matchHomes} from './home.ts'
test('search accepts street abbreviations and omitted direction, excludes garages',()=>{
 const rows=[{candidate:true,address:'101 South Example Drive'},{candidate:false,address:'101 Example Drive'}]
 assert.deepEqual(matchHomes(rows,'101 s example dr.'),[rows[0]])
 assert.deepEqual(matchHomes(rows,'101 example drive, Farmington'),[rows[0]])
 assert.deepEqual(matchHomes(rows,'999 Example'),[])
})
test('every selectable home keeps ten stops and awards 500 only at the end',()=>{
 for(const town of ['farmington','denver']){
  const {roofs}=normalize(JSON.parse(fs.readFileSync('public/'+town+'.geojson')))
  for(const choice of roofs.filter(r=>r.candidate)){
   const game=new Round(roofs,choice.id)
   const home=game.roofs.find(r=>r.id===choice.id)
   assert.equal(game.total,10)
   assert.equal(game.ready(home),false)
   game.contact(home)
   assert.equal(game.score,0)
   assert.equal(game.left,10)
   for(const r of game.roofs.filter(r=>r.target&&r.id!==choice.id))game.contact(r)
   assert.equal(game.homeReady,true)
   assert.equal(game.ready(home),true)
   const before=game.score
   game.contact(home);game.contact(home)
   assert.equal(game.score,before+500)
   assert.equal(game.done,true)
   assert.equal(new Round(roofs,choice.id).homeReady,false)
  }
  assert.equal(new Round(roofs,roofs.find(r=>!r.candidate).id).home,undefined)
 }
})
const data=JSON.parse(fs.readFileSync('public/denver.geojson'))
test('Farmington route, cul-de-sacs and first drop',()=>{
 const fixture=JSON.parse(fs.readFileSync('public/farmington.geojson'))
 const map=normalize(fixture)
 assert.equal(map.skipped,0)
 assert.equal(map.roofs.length,160)
 assert.ok(map.roads.some(r=>r.circles.length))
 const round=new Round(map.roofs)
 assert.equal(round.total,10)
 for(const f of fixture.features.filter(f=>fixture.targets.includes(f.id))){
  assert.equal(f.properties.building,'house')
 }
 round.advance(1.45);round.drop();round.advance(1.1)
 assert.equal(round.score,100)
 assert.equal(round.left,9)
})
const {roofs,skipped}=normalize(data)
const targets=roofs.filter(r=>r.target)
const garage=roofs.find(r=>data.features.find(f=>f.id===r.id).properties.building==='garage')
const rect=(x,z,w)=>[[x,z],[x+w,z],[x+w,z+w],[x,z+w],[x,z]]
test('Denver extract and route',()=>{
 assert.equal(skipped,0)
 assert.equal(targets.length,10)
 assert.equal(garage.target,false)
 for(const r of targets){
  const [x,z]=[0,1].map(i=>r.rings[0].reduce((s,p)=>s+p[i],0)/r.rings[0].length)
  assert.ok(inside([x,z],r.rings))
 }
})
test('hole passes to lower roof, earliest plane wins regardless of order',()=>{
 const g={x:2,z:2,vx:0,vz:0,y:15,vy:0}
 const low={height:3,rings:[rect(0,0,5)]}
 const high={height:6,rings:[...low.rings,rect(1,1,2)]}
 assert.equal(sweep(g,2,[low,high]).roof,low)
 assert.equal(sweep({...g,x:4},2,[low,high]).roof,high)
 assert.equal(sweep(g,2,[high]).roof,undefined)
})
test('narrow roof between ticks at multiple frame rates',()=>{
 for(const rate of [15,30,60,144]){
  const r=new Round(roofs)
  const x=100*Math.sqrt(22/21)
  r.roofs=[{id:'a',target:true,height:5,rings:[rect(x-.01,-.01,.02)]}]
  r.gifts.push({x:0,z:0,vx:100,vz:0,y:16,vy:0})
  for(let i=0;i<rate*2;i++)r.advance(1/rate)
  assert.equal(r.score,100)
  assert.equal(r.gifts.length,0)
 }
})
test('initial flight can deliver with inherited momentum after turning away',()=>{
 const r=new Round(roofs)
 r.advance(1.25);r.drop();r.advance(1.3,1)
 assert.equal(r.score,100)
})
test('repeat, garage and ground each break the streak',()=>{
 const r=new Round(roofs)
 targets.slice(0,4).forEach(t=>r.contact(t))
 assert.equal(r.score,500)
 r.contact(targets[0]);assert.equal(r.streak,0)
 r.contact(targets[4]);r.contact(garage);assert.equal(r.streak,0)
 r.contact(targets[5]);r.contact();assert.equal(r.streak,0)
 assert.equal(r.score,700);assert.equal(r.best,4)
})
test('early finish, timeout, frozen score and clean replay',()=>{
 const r=new Round(roofs)
 targets.forEach(t=>r.contact(t))
 assert.ok(r.done);r.contact();assert.equal(r.streak,10)
 const fresh=new Round(roofs)
 assert.equal(fresh.left,10);assert.equal(fresh.score,0)
 assert.equal(fresh.gifts.length,0);assert.equal(fresh.best,0)
 fresh.advance(59.9);fresh.drop();fresh.advance(1)
 fresh.contact(targets[0]);assert.equal(fresh.time,0);assert.equal(fresh.score,0)
})
test('multipart building counts once, malformed input and sparse maps',()=>{
 const multi={id:'multi',properties:{building:'house',partHeights:[3,7]},geometry:{
 type:'MultiPolygon',coordinates:[[rect(-105,39,.001)],[rect(-104,39,.001)]]}}
 const fixture={...data,targets:null,features:[null,multi,data.features.find(f=>f.properties.building==='house')]}
 const m=normalize(fixture)
 assert.equal(m.skipped,1);assert.equal(m.roofs[1].height,7)
 const r=new Round(m.roofs)
 r.contact(m.roofs[0]);r.contact(m.roofs[1])
 assert.equal(r.left,1);assert.equal(r.score,100)
 assert.throws(()=>normalize({...fixture,features:[multi]}),/Too few/)
})
