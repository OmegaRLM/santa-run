import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {coordinates,places,query,village,suggested,route,center} from './neighborhood.ts'
import {Round,inside} from './game.ts'

test('coordinate and map inputs use longitude first and reject invalid locations',()=>{
 assert.deepEqual(coordinates('39.71, -104.97'),[-104.97,39.71])
 assert.deepEqual(coordinates('https://www.google.com/maps/place/Example/@39.71,-104.97,16.89z/data=!4m6'),[-104.97,39.71])
 assert.equal(coordinates('Denver, CO'),undefined)
 assert.throws(()=>coordinates('96, 100'))
 assert.throws(()=>query([NaN,10]))
 const q=query([-104.974111,39.709123])
 assert.ok(!q.includes('39.709123'))
 assert.equal(q.match(/\(-?\d+\.\d+,-?\d+\.\d+,-?\d+\.\d+,-?\d+\.\d+\)/g).length,4)
})
test('geocoder results keep distinct districts and drop non-point features',()=>{
 const data={features:['North','South'].map(district=>({properties:{district,street:'Test'},geometry:{type:'Point',coordinates:[1,2]}}))}
 data.features.push({})
 assert.deepEqual(places(data).map(p=>p.label),['Test, North','Test, South'])
})
const node=([lon,lat])=>({lon,lat})
function sample(name){
 const {origin,features}=JSON.parse(readFileSync('public/'+name+'.geojson'))
 const elements=features.map(({properties:tags,geometry:g},id)=>({
  id,type:'way',tags,geometry:(g.type==='Polygon'?g.coordinates[0]:g.coordinates).map(node)
 }))
 return {elements,origin}
}
for(const name of ['denver','farmington'])test('dynamic '+name+' route works without fixture target IDs',()=>{
 const raw=sample(name)
 const m=village(raw,raw.origin)
 const home=m.roofs.filter(r=>r.candidate).sort((a,b)=>Math.hypot(...center(a))-Math.hypot(...center(b)))[0]
 const selected=route(m,home.id)
 assert.equal(m.roofs.some(r=>r.target),false)
 assert.ok(selected.roofs.every(r=>!r.target||r.candidate))
 const g=new Round(selected.roofs,home.id)
 assert.equal(g.left,10)
 const final=g.roofs.find(r=>r.id===home.id)
 g.contact(final);assert.equal(g.score,0)
 for(const r of g.roofs.filter(r=>r.target&&r.id!==home.id))g.contact(r)
 assert.ok(g.homeReady)
 g.contact(final);assert.equal(g.score,1750)
 assert.throws(()=>route(m,m.roofs.find(r=>!r.candidate).id))
})
test('fragmented multipolygon with a hole keeps one ID and suppresses duplicated ways',()=>{
 const raw=sample('denver'),[x,y]=raw.origin
 const square=(n)=>[[-n,-n],[n,-n],[n,n],[-n,n],[-n,-n]].map(([a,b])=>node([x+a/1e5,y+b/1e5]))
 const ring=square(6)
 raw.elements.push({type:'relation',id:123,tags:{building:'house'},members:[
  {ref:5001,type:'way',role:'outer',geometry:ring.slice(0,3)},
  {ref:5002,type:'way',role:'outer',geometry:ring.slice(2).reverse()},
  {ref:5003,type:'way',role:'inner',geometry:square(2)}
 ]},{type:'way',id:5001,tags:{building:'house'},geometry:ring})
 const m=village(raw,raw.origin)
 const r=m.roofs.find(r=>r.id==='relation/123')
 assert.equal(r.rings.length,2)
 assert.ok(inside(center(r),r.rings))
 assert.equal(m.roofs.some(r=>r.id==='way/5001'),false)
 assert.notEqual(suggested(m)?.id,r.id)
})
test('missing, partial, sparse and widely separated blocks fail safely',()=>{
 assert.throws(()=>village({elements:[]},[0,0]),/playable/)
 assert.throws(()=>village({remark:'timeout'},[0,0]),/incomplete/)
 const raw=sample('denver')
 const roads=raw.elements.filter(e=>e.tags.highway)
 const houses=raw.elements.filter(e=>e.tags.building==='house')
 assert.throws(()=>village({elements:[...roads,...houses.slice(0,8)]},raw.origin),/Fewer/)
 assert.throws(()=>village({elements:houses},raw.origin),/streets/)
 const m=village(raw,raw.origin)
 const r=m.roofs.find(r=>r.candidate)
 assert.throws(()=>route({...m,roofs:[r]},r.id),/Too few/)
})
