/* Gridless studio operations, in millimetres. No server or image uploads. */
(function(root){
'use strict'
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),rd=x=>Math.round(x*1000)/1000
// Outside dimensions. The cells are separate, editable trays.
const catalog={
 Kitchen:[['Cutlery',216,250,3,1,true],['Utensils',95,320],['Tea bags',165,155,2,1],['Spice jars',180,180,3,3],['Coffee pods',160,160,2,2]],
 Office:[['A4 sheets',220,306],['A5 sheets',158,220],['Pens & pencils',70,205],['Sticky notes',85,85],['Paper clips',120,60,2,1]],
 Workshop:[['Screws & nuts',180,120,3,2],['Washers',160,160,4,4],['Screwdrivers',160,265,2,1],['Drill bits',150,155,3,1],['Pliers',100,225]],
 Bathroom:[['Makeup brushes',75,215],['Cotton pads',85,85],['Toothbrushes',110,220,2,1],['Hair ties',135,70,2,1],['Skincare',180,180,2,2]],
 Everyday:[['Keys & coins',160,90,2,1],['Charging cables',210,105,3,1],['Batteries',135,90,3,1],['Jewellery',150,100,3,2],['Remote controls',145,230,2,1]]
}
const modulesList=Object.entries(catalog).flatMap(([category,items])=>items.map(([name,w,d,cols=1,rows=1,scoop=false])=>({category,name,w,d,cols,rows,scoop})))
function addModule(s,item,rotate=false,replace=-1){
 const others=s.trays.filter((_,i)=>i!==replace),g=s.trayGap
 const [w,d,n,m]=rotate?[item.d,item.w,item.rows,item.cols]:[item.w,item.d,item.cols,item.rows]
 if(others.length+n*m>50)throw Error('A drawer can hold up to 50 trays.')
 if((w+g)/n-g<20||(d+g)/m-g<20)throw Error('Allow at least 20 mm per tray after gaps.')
 const starts=(k,size)=>[0,...new Set(others.map(t=>rd(t[k]+t[size]+g)))].sort((a,b)=>a-b)
 const xs=starts('x','w'),ys=starts('y','d'),target=s.trays[replace]
 const candidates=ys.flatMap(y=>xs.map(x=>({x,y})))
 if(target)candidates.unshift({x:target.x,y:target.y})
 for(const {x,y} of candidates){
  if(x+w>s.width-2*s.clearance+1e-6||y+d>s.depth-2*s.clearance+1e-6||others.some(t=>root.GridlessEditor.tooClose({x,y,w,d},t,g)))continue
  const next=others.slice()
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
   const X=k=>rd(x+k*(w+g)/n),Y=k=>rd(y+k*(d+g)/m)
   next.push({x:X(i),y:Y(j),w:rd(X(i+1)-g-X(i)),d:rd(Y(j+1)-g-Y(j)),scoop:item.scoop,moduleName:item.name})
  }
  return {trays:next,index:others.length}
 }
 throw Error('No space for this size. Rotate, reduce dimensions or replace a selected tray.')
}
const templates={
 kitchen:[[.48,[1,1,1,1]],[.22,[1,1]],[.30,[1]]],
 office:[[.32,[1,1,1]],[.68,[1,2,1]]],
 workshop:[[.26,[1,1,1,1,1]],[.26,[1,1,1,1,1]],[.48,[1,1]]],
 bathroom:[[.6,[1,1,1]],[.4,[1,2]]]
}
function template(s,key){
 const W=s.width-2*s.clearance,D=s.depth-2*s.clearance,g=s.trayGap,out=[]
 const rows=templates[key];let y=0
 for(const [ratio,cells] of rows){
  const d=(D-g*(rows.length-1))*ratio,unit=(W-g*(cells.length-1))/cells.reduce((a,b)=>a+b)
  let x=0
  for(const weight of cells){
   const w=unit*weight
   out.push({x:rd(x),y:rd(y),w:rd(rd(x+w)-rd(x)),d:rd(rd(y+d)-rd(y))})
   x+=w+g
  }
  y+=d+g
 }
 return out
}
// Traverse every face touching the moving seam, including T junctions.
function resize(input,index,action,dx,dy,W,D,gap,enabled=true,alt=false,threshold=6){
 const E=root.GridlessEditor,old=input[index],others=input.filter((_,i)=>i!==index)
 const free=E.transform(old,action,dx,dy,others,W,D,alt?0:threshold,gap)
 const plain=input.slice();plain[index]=free.rect
 if(action==='move'||!enabled||alt)return {...free,trays:plain}
 let trays=input.slice(),linked=false
 const valid=ts=>ts.every((r,i)=>r.w>=20&&r.d>=20&&r.x>=0&&r.y>=0&&r.x+r.w<=W+1e-6&&r.y+r.d<=D+1e-6&&!ts.slice(0,i).some(t=>E.tooClose(r,t,gap)))
 if(!valid(input))return {...free,trays:plain}
 for(const [pos,dim,cross,len,low,high,delta] of [['x','w','y','d','w','e',dx],['y','d','x','w','n','s',dy]]){
  if(!action.includes(low)&&!action.includes(high))continue
  const plus=action.includes(high),edges=new Map([[index,plus]])
  for(const [i,end] of edges){
   const a=input[i],at=a[pos]+(end?a[dim]+gap:-gap)
   input.forEach((b,j)=>{
    if(edges.has(j)||Math.abs(at-b[pos]-(end?0:b[dim]))>Math.max(.0011,1.0011-gap))return
    if(Math.min(a[cross]+a[len],b[cross]+b[len])-Math.max(a[cross],b[cross])>1e-5)edges.set(j,!end)
   })
  }
  if(edges.size>1)linked=true
  const travel=edges.size>1?delta:free.rect[pos]-old[pos]+(plus?free.rect[dim]-old[dim]:0)
  function shift(f){
   const next=trays.slice(),v=rd(travel*f)
   for(const [i,end] of edges){
    const a=trays[i]
    next[i]={...a,[pos]:rd(a[pos]+(end?0:v)),[dim]:rd(a[dim]+(end?v:-v))}
   }
   return next
  }
  let lo=0,hi=1
  if(valid(shift(1)))lo=1
  else for(let i=0;i<24;i++){let mid=(lo+hi)/2;if(valid(shift(mid)))lo=mid;else hi=mid}
  trays=shift(lo)
 }
 return {trays,rect:trays[index],guides:linked?[]:free.guides}
}
// Trace directed pixel boundaries. Even-odd fill preserves counters in lettering.
function trace(mask,w,h){
 const paths=new Map(),stride=w+1,edge=(a,b)=>{if(!paths.has(a))paths.set(a,[]);paths.get(a).push(b)}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=y*w+x,a=y*stride+x
  if(!mask[k])continue
  if(!y||!mask[k-w])edge(a,a+1)
  if(x===w-1||!mask[k+1])edge(a+1,a+1+stride)
  if(y===h-1||!mask[k+w])edge(a+1+stride,a+stride)
  if(!x||!mask[k-1])edge(a+stride,a)
 }
 const out=[]
 for(const [start,links] of paths)while(links.length){
  let a=start,p=[]
  do{p.push([a%stride,Math.floor(a/stride)]);a=paths.get(a).pop()}while(a!==start)
  p=p.filter(([x,y],i)=>{const b=p[(i+1)%p.length],c=p[(i+p.length-1)%p.length];return b[0]!==c[0]&&b[1]!==c[1]})
  if(p.length>=3)out.push(p)
 }
 return out
}
function simplify(p,t){
 const [x,y]=p[0],[a,b]=p.at(-1),dx=a-x,dy=b-y
 let best=t,j=0
 for(let i=1;i<p.length-1;i++){
  let u=p[i][0]-x,v=p[i][1]-y,f=clamp((u*dx+v*dy)/(dx*dx+dy*dy||1),0,1),d=Math.hypot(u-f*dx,v-f*dy)
  if(d>best){best=d;j=i}
 }
 return j?simplify(p.slice(0,j+1),t).slice(0,-1).concat(simplify(p.slice(j),t)):[p[0],p.at(-1)]
}
function outline(data,w,h,threshold,invert){
 const mask=new Uint8Array(w*h),q=new Int32Array(w*h)
 for(let i=0;i<mask.length;i++){
  const k=4*i
  mask[i]=data[k+3]>120&&((.299*data[k]+.587*data[k+1]+.114*data[k+2]<threshold)!==invert)?1:0
 }
 let best=[]
 for(let i=0;i<mask.length;i++)if(mask[i]){
  let n=1;q[0]=i;mask[i]=0
  for(let j=0;j<n;j++){
   const k=q[j]
   for(const l of [k-w,k+w,k%w?k-1:-1,k%w===w-1?-1:k+1])if(mask[l]){mask[l]=0;q[n++]=l}
  }
  if(n>best.length)best=q.slice(0,n)
 }
 if(best.length<80||best.some(k=>k<w||k>=w*(h-1)||k%w===0||k%w===w-1))throw Error('Keep the entire object inside the photo. Adjust threshold or invert the background.')
 for(const i of best)mask[i]=1
 const area=p=>Math.abs(p.reduce((s,[x,y],i)=>s+x*p[(i+1)%p.length][1]-y*p[(i+1)%p.length][0],0))
 const p=trace(mask,w,h).sort((a,b)=>area(b)-area(a))[0]
 if(!p||p.length>14000)throw Error('Use a simpler outline.')
 const loop=simplify([...p,p[0]],1.3).slice(0,-1)
 if(loop.length<3||loop.length>800)throw Error('Use a clearer silhouette.')
 return loop
}
function bounds(paths){
 let x=Infinity,y=Infinity,u=-Infinity,v=-Infinity
 for(const p of paths)for(const [a,b] of p){x=Math.min(x,a);y=Math.min(y,b);u=Math.max(u,a);v=Math.max(v,b)}
 return {x,y,w:u-x,d:v-y}
}
function validPaths(p){
 return Array.isArray(p)&&p.length>0&&p.length<=120&&p.every(l=>Array.isArray(l)&&l.length>=3&&l.every(v=>Array.isArray(v)&&v.length===2&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=5000)))&&p.reduce((n,l)=>n+l.length,0)<=5000&&bounds(p).w>0&&bounds(p).d>0
}
function read(t){
 const r={}
 if(modulesList.some(m=>m.name===t.moduleName))r.moduleName=t.moduleName
 if(t.stack===true)r.stack=true
 if(['flutes','bands'].includes(t.pattern))r.pattern=t.pattern
 if(t.mark){
  const {paths,text,raised}=t.mark
  if(!validPaths(paths)||typeof text!=='string'||text.length>40)throw Error('Invalid lettering.')
  r.mark={paths,text,raised:!!raised}
 }
 if(t.insert){
  const {paths,width,depth,fit,finger}=t.insert
  if(!validPaths(paths)||paths.length!==1||![width,depth,fit].every(Number.isFinite)||width<3||width>1500||depth<1||depth>100||fit<0||fit>5)throw Error('Invalid insert.')
  r.insert={paths,width,depth,fit,finger:!!finger}
 }
 return r
}
function check(s,r,H,opt){
 const a=r.insert,t=s.wall
 if(r.stack){
  if(r.nx*r.ny!==1||a||r.scoop||Math.min(r.w,r.d)<2*Math.max(opt.corner,t)+30||H<2*s.base+21)return 'Use a single-plate tray with more height and straight wall space, without a pocket or cut-out.'
 }
 if(a){
  const b=bounds(a.paths),m=Math.max(opt.corner,t+2,opt.bottom)+a.fit+(a.finger?10:0)
  if(a.width+2*m>r.w||a.width*b.d/b.w+2*m>r.d||s.base+a.depth+1>H||r.scoop||r.mark||r.nx*r.ny>1)return 'Pocket needs a larger single-plate tray or less depth. Remove lettering or finger cut-outs first.'
 }
 if(r.mark&&(Math.min(r.w/r.nx,r.d/r.ny)<2*Math.max(t,opt.bottom,opt.corner)+12))return 'Lettering needs a larger flat floor.'
 if(r.pattern&&(t<1.4))return 'Wall patterns need walls at least 1.4 mm thick.'
}
function levels(r,s,H,opt){
 if(!r.stack)return [r]
 const inset=s.wall+.4,h=(H+3)/2
 return [{...r,height:h,lower:true,bottomEnabled:false},{...r,height:h,upper:true,x:r.x+inset,y:r.y+inset,w:r.w-2*inset,d:r.d-2*inset,z:h-3,cornerRadius:Math.max(0,opt.corner-inset),bottomEnabled:false,mark:null}]
}
function detail(wasm,ops,solid,r,s,H,opt){
 const {w,d,mark,insert}=r,t=s.wall,b=s.base,hold=ops.take
 const plus=m=>{solid=ops.union(solid,m)},minus=m=>{solid=ops.difference(solid,m)}
 const floor=(inset,z,h)=>{
  const radius=Math.max(.01,opt.corner-inset),loop=[]
  for(const [x,y,a] of [[w-inset-radius,inset+radius,-90],[w-inset-radius,d-inset-radius,0],[inset+radius,d-inset-radius,90],[inset+radius,inset+radius,180]])for(let i=0;i<=6;i++){
   const q=(a+i*15)*Math.PI/180;loop.push([x+radius*Math.cos(q),y+radius*Math.sin(q)])
  }
  return extrude([loop],z,h)
 }
 function extrude(paths,z,h,offset=0){
  let cs=hold(new wasm.CrossSection(paths,'EvenOdd'))
  if(offset)cs=hold(cs.offset(offset,'Round',2,32))
  if(cs.area()<=0)throw Error('Outline is empty.')
  return hold(hold(cs.extrude(h)).translate([0,0,z]))
 }
 if(r.lower){
  for(const a of [t-.3,w-t-4.5])for(const y of [d*.32,d*.68])plus(ops.cube(a,y-4,b-.2,4.8,8,H-3-b+.2))
 }
 if(insert||mark){
  const item=insert||mark,box=bounds(item.paths),safe=Math.max(opt.corner,t,opt.bottom)+3
  const pw=w/r.nx,pd=d/r.ny
  const scale=insert?insert.width/box.w:Math.min((pw-2*safe)/box.w,(pd-2*safe)/box.d,11/box.d)
  const paths=item.paths.map(l=>l.map(([x,y])=>[pw/2+(x-box.x-box.w/2)*scale,pd/2+(y-box.y-box.d/2)*scale]))
  if(insert){
   plus(floor(t-.3,b-.2,insert.depth+.2))
   minus(extrude(paths,b,insert.depth+1,insert.fit))
   if(insert.finger){
    const edge=paths[0].reduce((p,v)=>v[0]>p[0]?v:p)
    minus(hold(hold(wasm.Manifold.cylinder(insert.depth+1,10,10,48)).translate([...edge,b])))
   }
  }else if(mark.raised)plus(extrude(paths,b-.1,.7))
  else minus(extrude(paths,b-.5,.8))
 }
 if(r.pattern==='flutes'){
  const start=Math.max(opt.corner,opt.bottom,t)+2,z=H-Math.max(opt.rim,s.lip)-1
  const cutters=[]
  for(const [length,across,turn] of [[w,d,false],[d,w,true]]){
   const n=Math.max(1,Math.floor((length-2*start)/7))
   for(let j=0;j<=n&&length>2*start;j++)for(const face of [-.65,across+.65]){
    const at=start+(length-2*start)*j/n
    cutters.push(hold(hold(wasm.Manifold.cylinder(z,1,1,16)).translate(turn?[face,at,-.2]:[at,face,-.2])))
   }
  }
  if(cutters.length)minus(hold(wasm.Manifold.union(cutters)))
 }
 if(r.pattern==='bands'){
  for(let z=opt.bottom+3;z<H-2;z+=6)minus(ops.difference(ops.cube(-1,-1,z,w+2,d+2,1),floor(.35,z-.1,1.2)))
 }
 return solid
}
// Deterministic rectangular packing. Keep transforms in Bambu bed coordinates.
function pack(parts,s){
 const m=s.bedMargin??2,gap=5,W=s.bedX,D=s.bedY,plates=[]
 const items=parts.map((p,i)=>({i,w:p.size[0],d:p.size[1]})).sort((a,b)=>b.d*b.w-a.d*a.w)
 for(const q of items){
  let placed=false
  for(let k=0;k<=plates.length;k++){
   const plate=plates[k]||[],xs=[m,...plate.map(t=>t.x+t.w+gap)],ys=[m,...plate.map(t=>t.y+t.d+gap)]
   let best
   for(const [w,d,turn] of [[q.w,q.d,false],[q.d,q.w,true]])for(const y of ys)for(const x of xs){
    if(x+w>W-m+1e-5||y+d>D-m+1e-5||plate.some(t=>x<t.x+t.w+gap-1e-6&&x+w+gap>t.x+1e-6&&y<t.y+t.d+gap-1e-6&&y+d+gap>t.y+1e-6))continue
    const score=(y+d)*W+x+w
    if(!best||score<best.score)best={i:q.i,x,y,w,d,turn,score}
   }
   if(best){plate.push(best);plates[k]=plate;placed=true;break}
  }
  if(!placed)throw Error('Piece '+(q.i+1)+' exceeds the selected bed.')
 }
 for(const plate of plates){
  const dx=(W-m-Math.max(...plate.map(t=>t.x+t.w)))/2,dy=(D-m-Math.max(...plate.map(t=>t.y+t.d)))/2
  for(const t of plate){t.x+=dx;t.y+=dy}
 }
 return plates
}
function plateFiles(G,parts,s,plates){
 const files=plates.map((list,i)=>{
  const group=list.map(t=>({...G.printPart({...parts[t.i],turn:t.turn}),offset:[t.x,t.y,0]}))
  return ['Plate-'+String(i+1).padStart(2,'0')+'.3mf',G.threeMF(group,true,s)]
 })
 files.push(['project.json',JSON.stringify(s)],['Plates.txt',plates.map((a,i)=>'Plate '+(i+1)+' — '+a.map(t=>parts[t.i].name).join(', ')).join('\n')+'\nOpen each 3MF as one assembly in Bambu Studio to preserve spacing. Check bed exclusions and adhesion before slicing.'])
 return G.zip(files)
}
const api={modulesList,addModule,resize,template,trace,outline,bounds,read,check,levels,detail,pack,plateFiles}
root.GridlessStudio=api
if(typeof module!=='undefined')module.exports=api
})(typeof window!=='undefined'?window:globalThis)
