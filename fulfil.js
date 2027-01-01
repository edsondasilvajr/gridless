'use strict'
;(function(root){
const G=root.GridlessGeometry || require('./geometry'),S=root.GridlessStudio || require('./studio')
// Signed tetrahedra give solid volume, including cut-outs, inserts and joints.
function volume(p){
 let sum=0
 for(const [[a,b,c],[d,e,f],[g,h,i]] of G.triangles(p.polygons))
  sum+=a*(e*i-f*h)+b*(f*g-d*i)+c*(d*h-e*g)
 return Math.abs(sum)/6000 // cm³
}
// Use one shipping layer per bed, with padding and a variable-height carton.
// Parcel Post other packaging, July 2026. Never price a parcel above the last band.
const rates=[[250,1020],[500,1170],[1000,1600],[3000,2025],[5000,2445]]
function carton(layers){
 const w=Math.max(...layers.map(a=>a.w))+20,d=Math.max(...layers.map(a=>a.d))+20
 const h=layers.reduce((z,a)=>z+a.h+3,17)
 const grams=Math.ceil(180+layers.reduce((n,a)=>n+a.g,0))
 const billed=Math.max(grams,Math.ceil(w*d*h/4000))
 return {w,d,h,grams,billed,post:rates.find(([g])=>billed<=g)?.[1]}
}
function boxes(layers){
 const bins=[]
 for(const l of [...layers].sort((a,b)=>b.w*b.d-a.w*a.d)){
  const best=bins.map((b,i)=>({i,extra:carton([...b,l]).post-carton(b).post})).filter(a=>Number.isFinite(a.extra)).sort((a,b)=>a.extra-b.extra)[0]
  if(!carton([l]).post)throw Error('This design needs a custom shipping quote. Try a lower tray height.')
  if(best&&best.extra<=carton([l]).post)bins[best.i].push(l)
  else bins.push([l])
 }
 return bins.map(carton)
}
async function measure(project){
 const s={...project,printer:'P3C',bedX:256,bedY:256,bedZ:260,bedMargin:2}
 if(G.validate(s).length)throw Error('Check the design for a 256 mm print bed before ordering.')
 if(G.layout(s).reduce((n,t)=>n+t.nx*t.ny*(t.stack?2:1),0)>60)throw Error('Please split orders over 60 pieces into smaller projects.')
 const parts=await G.generateAsync(s),plates=S.pack(parts,s),vol=parts.map(volume)
 const layers=plates.map(list=>{
  const span=(k,size)=>Math.ceil(Math.max(...list.map(t=>t[k]+t[size]))-Math.min(...list.map(t=>t[k])))
  const x=span('x','w'),y=span('y','d')
  return {w:Math.max(x,y),d:Math.min(x,y),h:Math.ceil(Math.max(...list.map(t=>parts[t.i].size[2]))),g:list.reduce((n,t)=>n+vol[t.i]*1.24,0)}
 })
 const parcels=boxes(layers),cc=vol.reduce((n,v)=>n+v,0)
 if(!Number.isFinite(cc)||cc<=0)throw Error('Cannot estimate this design.')
 return {pieces:parts.length,plates:plates.length,cc,parcels,freight:parcels.reduce((n,b)=>n+b.post,0)}
}
function price(job,card){
 const subtotal=Math.max(card.minimum,Math.ceil(card.order+job.cc*card.volume+job.plates*card.bed+job.parcels.length*card.parcel+job.freight*card.deliveryFee-1e-8))
 return {pieces:job.pieces,parcels:job.parcels.length,subtotal,shipping:job.freight,total:subtotal+job.freight}
}
const api={price,measure,volume,carton,boxes}
if(typeof module!=='undefined')module.exports=api
else root.GridlessFulfil=api
})(globalThis)
