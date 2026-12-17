import {coordinates,places,query,village,type Place,type Village} from './neighborhood.ts'

const env=(import.meta as ImportMeta & {env:Record<string,string>}).env
const photon=env.VITE_PHOTON_URL||'https://photon.komoot.io/api/'
const overpass=env.VITE_OVERPASS_URL||'https://overpass.private.coffee/api/interpreter'

export function setupOnline(preview:(map:Village)=>void){
 const dialog=document.querySelector<HTMLDialogElement>('#online')!
 const find=document.querySelector<HTMLButtonElement>('#find')!
 const form=document.querySelector<HTMLFormElement>('#lookup')!
 const input=document.querySelector<HTMLInputElement>('#location')!
 const submit=document.querySelector<HTMLButtonElement>('#submitPlace')!
 const status=document.querySelector('#progress')!
 const results=document.querySelector('#places')!
 let pending:AbortController|undefined
 function reset(){
  pending?.abort();pending=undefined
  results.replaceChildren();status.textContent='';submit.disabled=false
 }
 find.disabled=false
 find.onclick=()=>{reset();input.value='';dialog.showModal();input.focus()}
 document.querySelector<HTMLButtonElement>('#back')!.onclick=()=>dialog.close()
 dialog.onclose=()=>{reset();input.value=''}
 input.oninput=reset
 async function request(url:string,loading:string,done:(data:any)=>void,body?:URLSearchParams){
  reset()
  const controller=new AbortController()
  pending=controller
  submit.disabled=true
  status.textContent=loading
  let received=false
  const timeout=setTimeout(()=>controller.abort(),24000)
  try{
   const response=await fetch(url,{method:body?'POST':'GET',body,signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'origin'})
   if(!response.ok)throw Error('Map request failed ('+response.status+'). Try again later or play a bundled route.')
   const data=await response.json().catch(()=>{throw Error('The service did not return map data. Please retry.')})
   received=true
   if(pending===controller&&dialog.open)done(data)
  }catch(err){
   if(pending!==controller)return
   status.textContent=err instanceof Error&&err.constructor===Error?err.message:'Could not reach the map service. Retry or play a bundled route.'
   if(body&&!received){
    const retry=document.createElement('button')
    retry.textContent='Retry this map'
    retry.onclick=()=>void request(url,loading,done,body)
    results.append(retry)
   }
  }finally{
   clearTimeout(timeout)
   if(pending===controller){pending=undefined;submit.disabled=false}
  }
 }
 function load({origin}:Place){
  void request(overpass,'Finding streets and residential roofs…',data=>{
   const map=village(data,origin)
   dialog.close()
   preview(map)
  },new URLSearchParams({data:query(origin)}))
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const text=input.value.trim()
  if(!text)return
  try{
   const origin=coordinates(text)
   if(origin){load({origin,label:''});return}
   if(/https?:|www\./i.test(text)){
    status.textContent='Use a full Google Maps link with @latitude,longitude or paste the coordinates.'
    return
   }
   void request(photon+'?limit=5&q='+encodeURIComponent(text),'Looking up places…',data=>{
    const list=places(data)
    status.textContent=list.length?'Choose a location to load its streets.':'No results. Try a nearby intersection or paste coordinates.'
    for(const place of list){
     const item=document.createElement('button')
     const [lon,lat]=place.origin
     item.textContent=place.label+' · '+lat.toFixed(4)+', '+lon.toFixed(4)
     item.onclick=()=>load(place)
     results.append(item)
    }
   })
  }catch(err){status.textContent=(err as Error).message}
 }
}
