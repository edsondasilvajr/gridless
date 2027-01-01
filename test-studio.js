const assert=require('node:assert/strict'),S=require('./studio'),G=require('./geometry'),E=require('./editor')
const s={...require('./gridless-drawer-test.json'),wall:2,base:2,drawerHeight:90,height:60,cornerRadius:5,rimRadius:.8,trayGap:.5,bedMargin:2,bedX:256,bedY:256,bedZ:256,mode:'individual'}
function closed(p){
 let edges=new Map()
 for(const t of G.triangles(p.polygons))for(let i=0;i<3;i++){
  let a=t[i].join(),b=t[(i+1)%3].join(),k=a<b?a+'|'+b:b+'|'+a
  assert.notEqual(a,b);edges.set(k,(edges.get(k)||0)+(a<b?1:-1))
 }
 assert([...edges.values()].every(x=>x===0),p.name)
}
async function test(){
 const paths=[[[0,0],[40,0],[40,30],[20,20],[0,30]]]
 for(const opt of [{stack:true},{pattern:'bands'},{pattern:'flutes'},{insert:{paths,width:55,depth:10,fit:.4,finger:true}},{mark:{paths,text:'A',raised:true}},{mark:{paths,text:'A',raised:false},cornerRadius:0,rimRadius:0}]){
  const q={...s,trays:[{x:0,y:0,w:120,d:150,...opt}]}
  const parts=await G.generateAsync(q)
  console.log(Object.keys(opt),parts.map(p=>[p.name,p.size,p.offset]))
  parts.forEach(closed)
  if(opt.stack)assert.equal(parts[1].offset[2]+parts[1].size[2],60)
 }
 for(const item of S.modulesList){
  for(const rotate of [false,true]){
   const result=S.addModule({...s,trays:[]},item,rotate)
   assert.deepEqual(G.validate({...s,trays:result.trays}),[],item.name)
   assert.equal(result.trays.length,item.cols*item.rows)
   assert.equal(S.read(result.trays[0]).moduleName,item.name)
  }
 }
 const split={...s,trays:[{x:0,y:0,w:220,d:306,pattern:'bands',mark:{paths,text:'A',raised:true}}]}
 ;(await G.generateAsync(split)).forEach(closed)
 for(const key of ['kitchen','workshop','bathroom','office']){
  const q={...s,trays:S.template(s,key)}
  assert.deepEqual(G.validate(q),[])
  const ps=await G.generateAsync(q),plates=S.pack(ps,q)
  assert.equal(new Set(plates.flat().map(t=>t.i)).size,ps.length)
  for(const a of plates)for(const t of a){
   assert(t.x>=2&&t.y>=2&&t.x+t.w<=254.001&&t.y+t.d<=254.001)
   assert(!a.some(b=>b!==t&&E.tooClose(b,t,5)))
  }
  assert(S.plateFiles(G,ps,q,plates).length>500)
 }
 let ts=[{x:0,y:0,w:100,d:201},{x:101,y:0,w:100,d:100},{x:101,y:101,w:100,d:100}]
 let next=S.resize(ts,0,'e',25,0,201,201,1).trays
 assert.deepEqual(next.map(r=>r.w),[125,75,75])
 assert.equal(S.resize(ts,0,'e',150,0,201,201,1).trays[1].w,20)
 assert.equal(S.resize(ts,1,'w',-10,0,201,201,1).trays[2].w,110)
 const data=new Uint8Array(100*100*4).fill(255)
 for(let x=10;x<90;x++)for(let y=25;y<75;y++)data.fill(0,(y*100+x)*4,(y*100+x)*4+3)
 assert.equal(S.bounds([S.outline(data,100,100,120,false)]).w,80)
 console.log('Studio OK')
}
test().catch(e=>{console.error(e);process.exitCode=1})
