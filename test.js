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

const fixture=require('./gridless-drawer-test.json'),E=require('./editor.js');
for(const joints of [false,true])for(const wallTabs of [false,true]){
 const s={...fixture,joints,wallTabs},ps=G.generate(s);assert.equal(ps.length,10);for(const p of ps)check(p,s);
 for(let i=0;i<ps.length;i++)for(let j=0;j<i;j++)if(ps[i].tray===ps[j].tray){const world=p=>p.polygons.map(f=>({...f,v:f.v.map(v=>v.map((n,k)=>n+p.offset[k])) ,w:f.w+f.n.reduce((sum,n,k)=>sum+n*p.offset[k],0)}));const overlap=G.intersection(world(ps[i]),world(ps[j]));assert(Math.abs(volume(overlap))<1e-5,'Mating pieces intersect '+ps[i].name+' '+volume(overlap));}
 console.log('PASS real drawer',ps.length,'pieces; joints',joints,'wall tabs',wallTabs,'zero assembly collisions');
 if(joints&&wallTabs){fs.writeFileSync('qa/drawer.3mf',G.threeMF(ps,false,s));fs.writeFileSync('qa/drawer-assembled.3mf',G.threeMF(ps,true,s));fs.writeFileSync('qa/drawer.zip',G.zip([...ps.map(p=>[p.name+'.stl',G.stl(p)]),['project.json',JSON.stringify(s)]]));}
}
const old={x:10,y:20,w:100,d:80};
assert.deepEqual(E.transform(old,'move',-12,-18,[],803,427,6).rect,{x:0,y:0,w:100,d:80});
assert.equal(E.transform(old,'move',-30,0,[],803,427,0).rect.x,-20);
assert.equal(E.transform(old,'move',88,0,[{x:200,y:0,w:100,d:100}],803,427,6).rect.x,100);
for(const action of ['n','s','e','w','ne','nw','se','sw']){let r=E.transform(old,action,15,15,[],803,427,0).rect;assert(r.w>=20&&r.d>=20);assert.notDeepEqual(r,old);}
assert(G.validate({...fixture,trays:[{...old,x:-1}]}).length);
assert(G.validate({...fixture,height:81}).length);
assert(G.validate({...fixture,jointWidth:NaN}).length);
console.log('PASS all edge/corner resize, free movement, snap, Alt override, height validation');
// New workflow regressions, retaining the original fixture unchanged.
const mixed={...fixture,trays:fixture.trays.map((r,i)=>({...r,height:20+i*8}))};
const mixedParts=G.generate(mixed);for(const p of mixedParts){check(p,mixed);assert(Math.abs(p.size[2]-mixed.trays[p.tray].height)<1e-6);assert(Math.abs(p.offset[2])<1e-8);}
assert(G.validate({...mixed,trays:[{...mixed.trays[0],height:81}]}).some(e=>e.includes('height')));
const r0={x:20,y:30,w:80,d:60,height:35},neighbours=[{x:200,y:20,w:80,d:90}];
assert.equal(E.expand(r0,'e',neighbours,500,400,2).w,178);
assert.equal(E.expand(r0,'w',neighbours,500,400,2).x,0);
assert.equal(E.expand(r0,'n',neighbours,500,400,2).y,0);
assert.equal(E.expand(r0,'s',neighbours,500,400,2).d,370);
assert.equal(E.expand(r0,'e',[{x:150,y:300,w:30,d:30}],500,400,2).w,480);
assert.equal(E.transform(r0,'move',96,0,neighbours,500,400,6,2).rect.x,118);
assert.equal(E.transform(r0,'move',96,0,neighbours,500,400,0,2).rect.x,116);
assert.equal(E.transform(r0,'move',0,0,[],500,400).rect.height,35);
assert(E.tooClose(r0,{x:101,y:30,w:50,d:50},2));assert(!E.tooClose(r0,{x:102,y:30,w:50,d:50},2));
const outside={x:-500,y:900,w:220,d:306},vb=E.bounds([outside],803,427);assert(vb[0]<outside.x&&vb[1]+vb[3]>outside.y+outside.d);
const divider={axis:'v',x:90,y:2,length:160};assert.equal(E.dividerTransform(divider,'end',0,-30,300,300,2).length,130);assert.equal(E.dividerTransform(divider,'move',25,0,300,300,2).x,115);
function world(p){return p.polygons.map(f=>({...f,v:f.v.map(v=>v.map((n,k)=>n+p.offset[k])),w:f.w+f.n.reduce((n,x,k)=>n+x*p.offset[k],0)}));}
// A divider crossing a split must not acquire the old 0.1 mm raised dovetail.
const bento={...fixture,mode:'bento',width:422,depth:302,height:40,dividers:[{axis:'h',x:2,y:90,length:416},{axis:'v',x:130,y:2,length:170},{axis:'h',x:130,y:172,length:160}]};
for(const wallTabs of [false,true]){const s={...bento,wallTabs},ps=G.generate(s);for(const p of ps)check(p,s);for(let i=0;i<ps.length;i++)for(let j=0;j<i;j++)assert(Math.abs(volume(G.intersection(world(ps[i]),world(ps[j]))))<1e-4,'Bento inter-part collision');
 // Male X dovetail traverses the divider at y=90. Material beyond the seam above base is forbidden.
 const seam=(s.width-2*s.clearance)/2,first=ps.find(p=>p.ix===0&&p.iy===0);const probe=G.box(seam+.001,89.1,s.base+.0001,8,1.8,.0998);assert(Math.abs(volume(G.intersection(world(first),probe)))<1e-6,'Raised dovetail above base');
 fs.writeFileSync('qa/bento-custom.3mf',G.threeMF(ps,false,s));fs.writeFileSync('qa/bento-custom.zip',G.zip(ps.map(p=>[p.name+'.stl',G.stl(p)])));
}
// 1 mm projection and 0.5 mm plan chamfer at a lap's exposed corner.
const lapPart=G.generate(fixture).find(p=>p.tray===0&&p.iy===0),lapWorld=world(lapPart),seamY=121+153;
const lapTop=fixture.height-fixture.lip-1,lapBottom=fixture.base+fixture.tolerance;
assert(Math.abs(volume(G.intersection(lapWorld,G.box(2.5,seamY+1,lapBottom+.01,.4,1,1)))-.4)<1e-5);
assert(Math.abs(volume(G.intersection(lapWorld,G.box(3.001,seamY+1,lapBottom+.01,.1,1,1))))<1e-6);
assert(Math.abs(volume(G.intersection(lapWorld,G.box(2.9,seamY+5.9,lapBottom+.01,.09,.09,1))))<1e-6);
assert(Math.abs(volume(G.intersection(lapWorld,G.box(2.5,seamY+1,lapTop+.001,.4,1,.1))))<1e-6);
assert.equal(G.dividers({...bento,dividers:[]}).length,0);
assert(G.validate({...bento,dividers:[{axis:'v',x:-1,y:2,length:80}]}).some(e=>e.includes('Divider')));
console.log('PASS individual heights, four-edge expansion, gap/snap, off-drawer bounds, custom Bento meshes and collisions, flush dovetails, 1 mm laps and 0.5 mm chamfer.');
