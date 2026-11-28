const assert=require('node:assert/strict'),fs=require('node:fs'),G=require('./geometry.js');
const base={version:1,mode:'bento',width:500,depth:450,height:50,clearance:1,bedX:256,bedY:256,bedZ:256,wall:2,base:2,lip:1,tolerance:.2,joints:true,cols:3,rows:2,trays:[]};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function volume(ps){return G.triangles(ps).reduce((s,[a,b,c])=>s+dot(a,cross(b,c))/6,0);}
function check(part,s){assert(part.size[0]<=s.bedX&&part.size[1]<=s.bedY&&part.size[2]<=s.bedZ,part.name+' exceeds build volume');assert(volume(part.polygons)>0);const ts=G.triangles(part.polygons),edges=new Map();for(const t of ts)for(let i=0;i<3;i++){let a=t[i].map(n=>n.toFixed(6)).join(','),b=t[(i+1)%3].map(n=>n.toFixed(6)).join(','),key=[a,b].sort().join('|');let old=edges.get(key)||{count:0,balance:0};old.count++;old.balance+=a<b?1:-1;edges.set(key,old);}let bad=[...edges.values()].filter(e=>e.count!==2||e.balance!==0);assert.equal(bad.length,0,part.name+' non-manifold edges');const stl=G.stl(part);assert.equal(stl.length,84+50*ts.length);assert.equal(new DataView(stl.buffer).getUint32(80,true),ts.length);}
let tested=0;
for(let s of [base,{...base,cols:1,rows:1,width:190,depth:170},{...base,width:302,depth:302,bedX:300,bedY:300},{...base,bedX:180,bedY:220,lip:0,joints:false},{...base,mode:'individual',trays:[{x:0,y:0,w:164,d:448},{x:166,y:0,w:332,d:222},{x:166,y:224,w:332,d:224}]}]){let parts=G.generate(s);for(const p of parts){check(p,s);tested++;}console.log('PASS',s.mode,parts.length,'parts',s.bedX+' × '+s.bedY);}
const boxVol=volume(G.box(0,0,0,100,80,20));assert(Math.abs(boxVol-160000)<.01);
const trayVol=volume(G.blank(100,80,20,2,2,0));assert(Math.abs(trayVol-(100*80*20-96*76*18))<.01);
assert(G.validate({...base,height:300}).some(e=>e.includes('Z limit')));
assert(G.validate({...base,mode:'individual',trays:[{x:0,y:0,w:100,d:100},{x:50,y:0,w:100,d:100}]}).some(e=>e.includes('overlap')));
assert.throws(()=>G.generate({...base,bedX:20}));
const ps=G.generate(base),xmlzip=G.threeMF(ps);fs.mkdirSync('qa',{recursive:true});fs.writeFileSync('qa/sample.3mf',xmlzip);fs.writeFileSync('qa/sample.stl',G.stl(ps[0]));
console.log('PASS',tested,'closed, consistently wound meshes; positive volume; STL sizes; invalid inputs.');
