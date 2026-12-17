import fs from 'node:fs'
const xml=fs.readFileSync(process.argv[2],'utf8')
const nodes=new Map(Array.from(xml.matchAll(/<node id="(\d+)" .*?lat="([^"]+)" lon="([^"]+)"/g),m=>[m[1],[+m[3],+m[2]]]))
const features=[]
const farm=process.argv[3]==='farmington'
const circles=new Set()
if(farm){
 if(!xml.includes('minlat="40.9794000"'))throw Error('Expected Farmington extract')
 for(const [,id,body] of xml.matchAll(/<node id="(\d+)"[^>]*?[^/]>(([\s\S]*?))<\/node>/g)){
  if(body.includes('v="turning_circle"'))circles.add(id)
 }
}
for(const [,id,body] of xml.matchAll(/<way id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g)){
 const p=Object.fromEntries(Array.from(body.matchAll(/<tag k="([^"]+)" v="([^"]+)"/g),m=>[m[1],m[2]]))
 const line=Array.from(body.matchAll(/<nd ref="(\d+)"/g),m=>nodes.get(m[1]))
 if(!p.building && !['residential','service','tertiary','secondary','primary','unclassified'].includes(p.highway)) continue
 const mid=i=>line.reduce((s,a)=>s+a[i],0)/line.length
 if(!p.building && !p.name && p.service!=="alley"&&!farm)continue
 if(!farm&&p.building && (Math.abs(mid(0)+104.974)>0.00128 || Math.abs(mid(1)-39.7095)>0.00118))continue
 const properties={}
 if(['house','residential'].includes(p.building)&&p['addr:housenumber']&&p['addr:street'])
  properties.address=p['addr:housenumber']+' '+p['addr:street']
 if(farm&&!p.building){
  const bulbs=Array.from(body.matchAll(/<nd ref="(\d+)"/g),m=>m[1]).filter(n=>circles.has(n))
  if(bulbs.length)properties.turningCircles=bulbs.map(n=>nodes.get(n))
 }
 for(const k of ['building','height','building:levels','highway','service','name'])if(p[k])properties[k]=p[k]
 features.push({type:'Feature',id:'way/'+id,properties,geometry:p.building?{type:'Polygon',coordinates:[line]}:{type:'LineString',coordinates:line}})
}
fs.mkdirSync('public',{recursive:true})
if(farm){
 const targets=[543,545,546,547,534,541,539,537,530,529].map(n=>'way/'+(875880000+n))
 fs.writeFileSync('public/farmington.geojson',JSON.stringify({
  type:'FeatureCollection',origin:[-111.9187,40.9809],attribution:'© OpenStreetMap contributors',
  license:'https://opendatacommons.org/licenses/odbl/1-0/',targets,
  source:'https://api.openstreetmap.org/api/0.6/map?bbox=-111.922,40.9794,-111.9168,40.9834',features
 }))
 process.exit(0)
}
fs.writeFileSync('public/denver.geojson',JSON.stringify({type:'FeatureCollection',origin:[-104.974,39.7095],attribution:'Â© OpenStreetMap contributors',license:'https://opendatacommons.org/licenses/odbl/1-0/',targets:[532,436,475,546,457,516,530,454,435,569].map(n=>"way/"+(726960000+n)),source:'https://api.openstreetmap.org/api/0.6/map?bbox=-104.976,39.708,-104.972,39.711',features}))
