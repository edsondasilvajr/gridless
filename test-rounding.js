const assert=require('node:assert/strict');
const fs=require('node:fs');
const G=require('./geometry'), E=require('./editor');
const fixture=require('./gridless-drawer-test.json');
const rounded={cornerRadius:5,rimRadius:.8,bottomRadius:5,bottomEnabled:true};
const trays=E.fitGap(fixture.trays,.5);
assert.deepEqual(trays.map(r=>r.w),[220,220,159.5,199.5,199.5,222,221,222]);
assert.deepEqual(trays.map(({x,y})=>[x,y]),fixture.trays.map(({x,y})=>[x,y]));
assert.equal(E.fitGap([{x:0,y:0,w:20,d:20},{x:20,y:0,w:20,d:20}],.5),null);
const drawer={...fixture,...rounded,trayGap:.5,trays};
const small={...drawer,trays:[{x:0,y:0,w:100,d:80}],joints:false,wallTabs:false};
const bento={...drawer,mode:'bento',width:422,depth:302,height:40,dividers:[{axis:'h',x:2,y:90,length:416},{axis:'v',x:130,y:2,length:170},{axis:'h',x:130,y:172,length:160}]};
(async()=>{
 const wasm=await (await import('./vendor/manifold.mjs')).default();wasm.setup();
 const create=part=>{
  const x=[],p=[],ids=new Map(),point=v=>{const k=v.join(',');if(!ids.has(k)){ids.set(k,p.length/3);p.push(...v.map((n,i)=>n+part.offset[i]));}return ids.get(k);};
  const edges=new Map();for(const t of G.triangles(part.polygons)){
   const tri=t.map(point);assert.equal(new Set(tri).size,3);
   for(let i=0;i<3;i++){const a=tri[i],b=tri[(i+1)%3],k=Math.min(a,b)+'|'+Math.max(a,b),r=edges.get(k)??[0,0];r[0]++;r[1]+=a<b?1:-1;edges.set(k,r);}
   x.push(...tri);
  }
  assert([...edges.values()].every(([n,w])=>n===2&&w===0),part.name+' non-manifold edge');
  const res=new wasm.Manifold(new wasm.Mesh({numProp:3,vertProperties:new Float32Array(p),triVerts:new Uint32Array(x)}));
  const bodies=res.decompose();assert.equal(bodies.length,1,part.name+' disconnected');bodies.forEach(b=>b.delete());
  assert(res.volume()>0);return res;
 };
 const cube=(p,d)=>{const q=wasm.Manifold.cube(d);const r=q.translate(p);q.delete();return r;};
 const hit=(a,b)=>{const c=a.intersect(b),v=c.volume();c.delete();return v;};
 const probe=(a,p,d)=>{const b=cube(p,d),v=hit(a,b);b.delete();return v;};
 const check=async(s,count)=>{
  const parts=await G.generateAsync(s);assert.equal(parts.length,count);
  const models=parts.map(p=>{assert(p.size.every((n,k)=>Number.isFinite(n)&&n>0&&n<=s[['bedX','bedY','bedZ'][k]]));assert.equal(p.offset[2],0);return create(p);});
  for(let i=0;i<models.length;i++)for(let j=0;j<i;j++)assert(Math.abs(hit(models[i],models[j]))<.0001,'Overlapping pieces '+parts[i].name+' '+parts[j].name);
  return {parts,models};
 };
 for(const cfg of [{cornerRadius:5},{rimRadius:.8},{bottomEnabled:true,bottomRadius:5},rounded,{...rounded,wall:1,base:6,lip:.5},{...rounded,wall:6,base:1},{...rounded,cornerRadius:2,rimRadius:1,bottomRadius:25}]){
  const {models}=await check({...small,cornerRadius:0,rimRadius:0,bottomEnabled:false,...cfg},1);models.forEach(m=>m.delete());
 }
 const test=await check(small,1),m=test.models[0];
 // The plan corner, top rim and bottom chamfer remove material. The inner
 // transition adds material near the wall while preserving the floor thickness.
 assert(probe(m,[.01,.01,10],[.1,.1,1])<1e-9);
 assert(probe(m,[.01,39,64.95],[.1,1,.04])<1e-9);
 assert(probe(m,[.01,39,.01],[.1,1,.1])<1e-9);
 assert(probe(m,[2.9,39,2.01],[.1,1,.1])>.009);
 assert(probe(m,[30,30,2.01],[1,1,.1])<1e-9);
 m.delete();
 for(const joints of [false,true])for(const wallTabs of [false,true]){
  const s={...drawer,joints,wallTabs},q=await check(s,10),part=q.parts.findIndex(p=>p.tray===0&&p.iy===0);
  if(joints){const seam=121+153;assert(probe(q.models[part],[109,seam+1,.001],[1,1,1])>.99);assert(probe(q.models[part],[109,seam+1,2.001],[1,1,.099])<1e-6);}
  if(wallTabs){const seam=121+153,model=q.models[part];assert(probe(model,[2.5,seam+1,5.2],[.4,1,1])>.399);assert(probe(model,[3.001,seam+1,5.2],[.1,1,1])<1e-6);assert(probe(model,[2.9,seam+5.9,5.2],[.09,.09,1])<1e-6);}
  if(joints&&wallTabs){
   fs.mkdirSync('qa',{recursive:true});
   fs.writeFileSync('qa/round-drawer.3mf',G.threeMF(q.parts,false,s));
   fs.writeFileSync('qa/round-drawer-assembled.3mf',G.threeMF(q.parts,true,s));
   fs.writeFileSync('qa/round-drawer.zip',G.zip(q.parts.map(p=>[p.name+'.stl',G.stl(p)])));
  }
  q.models.forEach(m=>m.delete());
 }
 const bt=await check(bento,4);bt.models.forEach(m=>m.delete());
 console.log('PASS rounded tray profiles, 10 connected and watertight drawer meshes in each of four joint configurations, no assembly collisions, flush dovetails, 1 mm chamfered tabs, 4 Bento meshes, STL and both 3MF modes.');
})().catch(e=>{console.error(e);process.exitCode=1;});
