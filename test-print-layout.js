const G=require('./geometry'),assert=require('node:assert/strict')
const base={version:1,width:122,depth:542,drawerHeight:80,height:65,bedX:180,bedY:180,bedZ:180,wall:1.6,base:2,lip:0.6,clearance:1,tolerance:.2,cornerRadius:4,rimRadius:.6,bedMargin:2,wallTabs:true,snapLock:true,joints:true,mode:'individual'}
async function test(){
 const wasm=await (await import('./vendor/manifold.mjs')).default()
 wasm.setup()
function solid(p){
const coords=[],indices=[],ids=new Map()
for(const t of G.triangles(p.polygons))for(const v of t){
 const pt=v.map((x,i)=>Math.fround(x+p.offset[i])),key=pt.join(',')
 if(!ids.has(key)){ids.set(key,ids.size);coords.push(...pt)}
 indices.push(ids.get(key))
}
const m=new wasm.Manifold(new wasm.Mesh({numProp:3,vertProperties:new Float32Array(coords),triVerts:new Uint32Array(indices)}))
assert.equal(m.status(),'NoError')
assert(m.volume()>0)
const bodies=m.decompose()
assert.equal(bodies.filter(o=>o.volume()>.00001).length,1)
bodies.forEach(b=>b.delete())
return m
}
 for(const [x,y,w,d,n,turn] of [[180,180,120,450,3,false],[180,180,120,540,4,false],[180,180,300,450,6,false],[340,320,120,330,1,true],[305,320,310,120,1,true],[325,320,120,630,3,true],[300,320,120,610,2,false],[256,256,600,100,3,false],[180,180,176,120,1,false]]){
  const s={...base,width:w+2,depth:d+2,bedX:x,bedY:y,trays:[{x:0,y:0,w,d}]}
  const parts=await G.generateAsync(s)
  assert.equal(parts.length,n)
  assert.equal(parts[0].turn,turn)
  const bodies=parts.map(solid)
  for(let i=0;i<n;i++){
   const p=G.printPart(parts[i])
   assert(p.size[0]<=x-4+.001 && p.size[1]<=y-4+.001)
   assert.equal(p.number,i+1)
   const placed=solid(p)
   assert(Math.abs(placed.volume()-bodies[i].volume())<.4)
   placed.delete()
   for(let j=0;j<i;j++){
    const overlap=bodies[i].intersect(bodies[j])
    assert(Math.abs(overlap.volume())<.00001)
    overlap.delete()
   }
  }
  bodies.forEach(o=>o.delete())
 }
 console.log('PASS vertical locks, orientation, margins, mesh integrity and assembled clearance')
}
test().catch(e=>{console.error(e);process.exitCode=1})
