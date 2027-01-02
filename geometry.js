/* Gridless geometry engine. Millimetres; original BSP implementation. */
(function(root){
'use strict';
const EPS=1e-5;
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function polygon(v,eps=EPS){let n,l=0;for(let i=1;i<v.length-1;i++){n=cross(sub(v[i],v[0]),sub(v[i+1],v[0]));l=Math.hypot(...n);if(l>eps)break;}if(l<eps)return null;n=mul(n,1/l);return {v,n,w:dot(n,v[0])};}
function split(p,plane,same,opposite,front,back){
 const ds=p.v.map(v=>dot(plane.n,v)-plane.w),types=ds.map(d=>d>EPS?1:d< -EPS?2:0),kind=types.reduce((a,b)=>a|b,0);
 if(!kind){(dot(plane.n,p.n)>0?same:opposite).push(p);return;}
 if(kind===1){front.push(p);return;}if(kind===2){back.push(p);return;}
 let f=[],b=[];for(let i=0;i<p.v.length;i++){let j=(i+1)%p.v.length,a=p.v[i],c=p.v[j];if(types[i]!==2)f.push(a);if(types[i]!==1)b.push(a);if((types[i]|types[j])===3){let q=add(a,mul(sub(c,a),ds[i]/(ds[i]-ds[j])));f.push(q);b.push(q);}}
 const clean=a=>a.filter((v,i)=>Math.hypot(...sub(v,a[(i+a.length-1)%a.length]))>EPS);
 f=clean(f);b=clean(b);if(f.length>=3){let q=polygon(f);if(q)front.push(q);}if(b.length>=3){let q=polygon(b);if(q)back.push(q);}
}
class BSP{
 constructor(ps=[]){this.ps=[];this.plane=null;this.front=null;this.back=null;this.build(ps);}
 all(){return [...this.ps,...(this.front?this.front.all():[]),...(this.back?this.back.all():[])];}
 invert(){this.ps=this.ps.map(p=>polygon([...p.v].reverse()));if(this.plane)this.plane={n:mul(this.plane.n,-1),w:-this.plane.w};if(this.front)this.front.invert();if(this.back)this.back.invert();[this.front,this.back]=[this.back,this.front];}
 clip(ps){if(!this.plane)return ps;let f=[],b=[];for(const p of ps)split(p,this.plane,f,b,f,b);if(this.front)f=this.front.clip(f);b=this.back?this.back.clip(b):[];return f.concat(b);}
 clipTo(t){this.ps=t.clip(this.ps);if(this.front)this.front.clipTo(t);if(this.back)this.back.clipTo(t);}
 build(ps){if(!ps.length)return;if(!this.plane)this.plane={n:ps[0].n,w:ps[0].w};let f=[],b=[];for(const p of ps)split(p,this.plane,this.ps,this.ps,f,b);if(f.length){if(!this.front)this.front=new BSP();this.front.build(f);}if(b.length){if(!this.back)this.back=new BSP();this.back.build(b);}}
}
function bool(a,b,op){if(!a.length)return op==='union'?b:[];if(!b.length)return op==='intersection'?[]:a;const A=new BSP(a),B=new BSP(b);if(op==='union'){A.clipTo(B);B.clipTo(A);B.invert();B.clipTo(A);B.invert();A.build(B.all());}else if(op==='difference'){A.invert();A.clipTo(B);B.clipTo(A);B.invert();B.clipTo(A);B.invert();A.build(B.all());A.invert();}else{A.invert();B.clipTo(A);B.invert();A.clipTo(B);B.clipTo(A);A.build(B.all());A.invert();}return A.all();}
const union=(a,b)=>bool(a,b,'union'),difference=(a,b)=>bool(a,b,'difference'),intersection=(a,b)=>bool(a,b,'intersection');
function prism(points,z0,z1){const bottom=points.map(p=>[...p,z0]),top=points.map(p=>[...p,z1]);let ps=[polygon([...bottom].reverse()),polygon(top)];for(let i=0;i<points.length;i++){const j=(i+1)%points.length;ps.push(polygon([bottom[i],bottom[j],top[j],top[i]]));}return ps.filter(Boolean);}
const box=(x,y,z,w,d,h)=>prism([[x,y],[x+w,y],[x+w,y+d],[x,y+d]],z,z+h);
function blank(w,d,h,t,base,lip){let solid=box(0,0,0,w,d,h);solid=difference(solid,box(t,t,base,w-2*t,d-2*t,h+1));
 // A 45 degree inward chamfer on the top rim (at most half wall thickness).
 let c=Math.min(lip,t/2,h-base);if(c>0){const wedge=(pts)=>prism(pts,0,1); // rim cut constructed as an oriented triangular prism
 const triPrism=(a,b,c,v)=>{let low=[a,b,c];if(dot(cross(sub(b,a),sub(c,a)),v)<0)low.reverse();let hi=low.map(p=>add(p,v));let ps=[polygon([...low].reverse()),polygon(hi)];for(let i=0;i<3;i++){let j=(i+1)%3;ps.push(polygon([low[i],low[j],hi[j],hi[i]]));}return ps.filter(Boolean);};
 // Corner material is removed from the inside lip; cavity expands at the top.
 solid=difference(solid,triPrism([t,t,h-c],[t,t,h],[t-c,t,h],[0,d-2*t,0]));
 solid=difference(solid,triPrism([w-t,d-t,h-c],[w-t,d-t,h],[w-t+c,d-t,h],[0,-(d-2*t),0]));
 solid=difference(solid,triPrism([w-t,t,h-c],[w-t,t,h],[w-t,t-c,h],[-(w-2*t),0,0]));
 solid=difference(solid,triPrism([t,d-t,h-c],[t,d-t,h],[t,d-t+c,h],[w-2*t,0,0]));
 }return solid;}

// Rounded profiles are generated before splitting; all seam faces remain planar.
function rounding(s,r){const t=s.wall,b=s.base,H=trayHeight(s,r),m=Math.min(r.w,r.d)/2;
 const get=k=>r[k]??s[k]??0;
 const corner=Math.max(0,Math.min(get('cornerRadius'),m-1));
 const rim=Math.max(0,Math.min(get('rimRadius'),t/2-0.01,(H-b)/2));
 const bottom=(r.bottomEnabled??s.bottomEnabled??false)?Math.max(0,Math.min(get('bottomRadius'),m-1,H-rim-1,H/2)):0;
 return {corner,rim,bottom};}
function roundedRing(w,d,z,inset,r){
 const R=Math.max(0,Math.min(r,(Math.min(w,d)-2*inset)/2)),out=[];
 // Fixed angular sampling, including square corners when radius is zero.
 for(const [cx,cy,a] of [[w-inset-R,inset+R,-Math.PI/2],[w-inset-R,d-inset-R,0],[inset+R,d-inset-R,Math.PI/2],[inset+R,inset+R,Math.PI]])for(let i=0;i<=6;i++){
 const q=a+i*Math.PI/12;out.push([cx+R*Math.cos(q),cy+R*Math.sin(q),z]);}
 return out;}
function roundedBlank(w,d,H,t,b,lip,opt,exterior=false,force=false){
 const {corner:C,rim:T,bottom:B}=opt;
 if(!force&&!C&&!T&&!B)return blank(w,d,H,t,b,lip);
 const rings=[];
 const push=(z,inset,r)=>rings.push(roundedRing(w,d,z,inset,r));
 // External lower curve: circular profile, with first 45 degrees replaced
 // by a printable 45-degree tangent segment. Interior follows an offset
 // elliptical profile when base and wall thickness differ.
 const R=B,innerX=Math.max(0,R-t),innerZ=Math.max(0,R-b);
 if(R>0){
 const u=R*(1-Math.SQRT1_2),z=R*(1-Math.SQRT1_2);
 push(0,2*u,Math.max(0,C-2*u));
 for(let i=0;i<=4;i++){let a=Math.PI/4+i*Math.PI/16;let off=R*(1-Math.sin(a)),zz=R*(1-Math.cos(a));push(zz,off,Math.max(0,C-off));}
 }else push(0,0,C);
 const bevel=T?0:Math.min(lip,t/2,(H-b)/2);
 const topStart=H-T;
 if(topStart>rings[rings.length-1][0][2]+EPS)push(topStart,0,C);
 if(T>0){for(let i=1;i<=6;i++){let a=i*Math.PI/12,off=T*(1-Math.cos(a));push(H-T+T*Math.sin(a),off,Math.max(0,C-off));}
 // top flat annulus then rounded inner rim
 if(!exterior){
 push(H,t-T,Math.max(0,C-t+T));
 for(let i=5;i>=0;i--){let a=i*Math.PI/12,off=t-T*(1-Math.cos(a));push(H-T+T*Math.sin(a),off,Math.max(0,C-off));}
 }
 }else if(!exterior){push(H,t-bevel,Math.max(0,C-t+bevel));if(bevel>0)push(H-bevel,t,Math.max(0,C-t));}
 if(!exterior){
 if(innerX>0&&innerZ>0){
 if(H-T-bevel>b+innerZ+EPS)push(b+innerZ,t,Math.max(0,C-t));
 for(let i=5;i>=0;i--){let a=i*Math.PI/12,off=t+innerX*(1-Math.sin(a));push(b+innerZ*(1-Math.cos(a)),off,Math.max(0,C-off));}
 }else push(b,t,Math.max(0,C-t));
 }
 const ps=[],emit=v=>{const q=polygon(v);if(q)ps.push(q);};
 const clean=ring=>ring.filter((v,i)=>Math.hypot(...sub(v,ring[(i+ring.length-1)%ring.length]))>EPS);
 emit(clean(rings[0]).reverse());
 for(let j=0;j<rings.length-1;j++){let a=rings[j],c=rings[j+1];for(let i=0;i<a.length;i++){let k=(i+1)%a.length;emit([a[i],a[k],c[k]]);emit([a[i],c[k],c[i]]);}}
 emit(clean(rings[rings.length-1]));return ps;
}

function dividers(s){if(Array.isArray(s.dividers))return s.dividers;const W=s.width-2*s.clearance,D=s.depth-2*s.clearance,out=[];for(let i=1;i<s.cols;i++)out.push({axis:'v',x:W*i/s.cols,y:s.wall,length:D-2*s.wall});for(let i=1;i<s.rows;i++)out.push({axis:'h',x:s.wall,y:D*i/s.rows,length:W-2*s.wall});return out;}
function trayHeight(s,r){return r.height??s.height;}
function validateRounding(r){
 return ![['cornerRadius',250],['rimRadius',3],['bottomRadius',250]].some(([k,max])=>r[k]!==undefined&&(!Number.isFinite(r[k])||r[k]<0||r[k]>max))&&(r.bottomEnabled===undefined||typeof r.bottomEnabled==='boolean');
}
// Each slot is open at the top and at the handle end. Dimensions in mm.
function knifePlan(s,r){
 const v=r.d>=r.w,L=Math.max(r.w,r.d),W=Math.min(r.w,r.d),t=s.wall
 const {corner,bottom}=rounding(s,r),n=v?r.ny:r.nx
 const {knives:k=6,slotWidth:g=6,guardHeight:h=58,handleSpace:a=145}=r
 const inset=Math.max(t+2.5,bottom+.5),pitch=(W-2*inset)/k,end=L-Math.max(t,corner,bottom)-1
 const fail=error=>({error,slots:[]})
 if(!Number.isInteger(k)||k<1||k>10||![g,h,a].every(Number.isFinite)||g<3||g>15||h<15||h>100||a<60||a>250)return fail('Use 1–10 slots, width 3–15, height 15–100 and handle space 60–250 mm.')
 if(r.scoop||r.insert||r.stack||r.mark||r.pattern)return fail('Use a plain tray without cut-outs, inserts, stacking or surface details for knife channels.')
 if((v?r.nx:r.ny)!==1)return fail('The short side must fit on one plate for knife channels.')
 if(pitch<Math.max(20,g+10))return fail('Increase width or reduce knife count or base rounding.')
 if(h+s.base>trayHeight(s,r))return fail('Increase tray height to at least '+(h+s.base)+' mm or lower the block.')
 if(end-t-a<80)return fail('Allow at least 80 mm for blades. Lengthen the tray or reduce handle space.')
 const start=t+a,span=end-start,step=start+.42*span,slots=[]
 for(let i=0;i<k;i++)slots.push({x:inset+(i+.5)*pitch,y:start+(i%2?.23*span:0)})
 const center=inset+(k===1?.22:Math.floor(k/2))*pitch
 return {slots,h,pitch,span:span-5,step,v,W,inset,start,end,g,center,keyWidth:k===1?.28*pitch:pitch-g-3}
}
// Extrude two convex side profiles, then cut the alternating blade slots.
function knifeBlock(plan,ops,base){
 const {slots,h,step,v,W,inset,start,end,g}=plan
 function tier(y,z){
  const r=Math.min(9,z*.4),pts=[[y,-.2],[end,-.2],[end,z]]
  for(let i=0;i<=12;i++){const a=i*Math.PI/24;pts.push([y+r-r*Math.sin(a),z-r+r*Math.cos(a)])}
  const faces=prism(pts,inset,W-inset).map(f=>{
   const vs=f.v.map(([u,z,x])=>v?[x,u,z+base]:[u,x,z+base])
   return polygon(v?vs:vs.reverse())
  })
  return ops.mesh(faces)
 }
 let body=ops.union(tier(start,.45*h),tier(step,h))
 for(const [i,{x,y}] of slots.entries()){
  const r=g/2,pts=[]
  for(const [cy,offset] of [[end-5-r,0],[i%2?y+r:start-1,Math.PI]])
   for(let j=0;j<=16;j++){const a=offset+j*Math.PI/16;pts.push([x+r*Math.cos(a),cy+r*Math.sin(a)])}
  const shape=v?pts:pts.map(([x,y])=>[y,x]).reverse()
  body=ops.difference(body,ops.mesh(prism(shape,base-1,base+h+1)))
 }
 return body
}
function validate(s){const errors=[];for(const k of ['width','depth','height','bedX','bedY','bedZ','wall','base'])if(!Number.isFinite(s[k])||s[k]<=0)errors.push('Invalid '+k);if(errors.length)return errors;
 if(!validateRounding(s))errors.push('Invalid global rounding settings.');
 if(s.width>1500||s.depth>1500||s.height>500)errors.push('Maximum drawer size: 1500 × 1500 × 500 mm.');
 if(s.wall<1||s.wall>6||s.base<1||s.base>6)errors.push('Wall and base thickness must be 1–6 mm.');
 if(!Number.isFinite(s.clearance)||s.clearance<0||s.clearance>10)errors.push('Drawer clearance must be 0–10 mm per side.');
 if(!Number.isFinite(s.tolerance)||s.tolerance<0.05||s.tolerance>0.6)errors.push('Joint clearance must be 0.05–0.6 mm.');
 if(!Number.isFinite(s.lip)||s.lip<0||s.lip>s.wall/2)errors.push('Chamfer must be between 0 and half the wall thickness.');
 if(!Number.isFinite(s.bedMargin??1)||(s.bedMargin??1)<0||(s.bedMargin??1)>10)errors.push('Plate margin must be 0–10 mm per side.')
 if(s.bedX<50||s.bedY<50)errors.push('Print bed must be at least 50 × 50 mm.');
 if(s.drawerHeight!==undefined&&(!Number.isFinite(s.drawerHeight)||s.drawerHeight<5||s.drawerHeight>500||s.height>s.drawerHeight))errors.push('Organizer height must fit inside the drawer height.');
 if(s.jointWidth!==undefined&&(!Number.isFinite(s.jointWidth)||s.jointWidth<10||s.jointWidth>60))errors.push('Dovetail width must be 10–60 percent.');
 if(s.jointDepth!==undefined&&(!Number.isFinite(s.jointDepth)||s.jointDepth<2||s.jointDepth>15))errors.push('Dovetail length must be 2–15 mm.');
 if(s.height>s.bedZ)errors.push('Organizer is taller than the printer Z limit. Reduce its height.');
 if(s.height<=s.base+2)errors.push('Height must exceed the base by more than 2 mm.');
 const W=s.width-2*s.clearance,D=s.depth-2*s.clearance;if(W<20||D<20)errors.push('Usable drawer dimensions must exceed 20 mm.');
 if(!Number.isFinite(s.trayGap??0)||(s.trayGap??0)<0||(s.trayGap??0)>20)errors.push('Tray gap must be 0–20 mm.');
 if(s.mode==='individual')s.trays.forEach((r,i)=>{if(!validateRounding(r))errors.push('Invalid rounding settings for tray '+(i+1)+'.');const h=trayHeight(s,r);if(!Number.isFinite(h)||h<=s.base+2||h>Math.min(s.drawerHeight??500,s.bedZ))errors.push('Tray '+(i+1)+' height must exceed the base by 2 mm and fit the drawer / printer.');if(![r.x,r.y,r.w,r.d].every(Number.isFinite)||r.w<20||r.d<20||r.x<0||r.y<0||r.x+r.w>W+EPS||r.y+r.d>D+EPS)errors.push('Tray '+(i+1)+' is outside the drawer or too small.');for(let j=0;j<i;j++){let q=s.trays[j];const gap=s.trayGap??0;if(r.x<q.x+q.w+gap-EPS&&r.x+r.w>q.x-gap+EPS&&r.y<q.y+q.d+gap-EPS&&r.y+r.d>q.y-gap+EPS)errors.push('Trays '+(j+1)+' and '+(i+1)+' overlap or are closer than the tray gap.');}});
 if(s.mode==='individual'&&!s.trays.length)errors.push('Add at least one tray.');
 if(s.mode==='bento'&&!Array.isArray(s.dividers)&&(!Number.isInteger(s.cols)||!Number.isInteger(s.rows)||s.cols<1||s.rows<1||s.cols>8||s.rows>8||W/s.cols<20||D/s.rows<20))errors.push('Use 1–8 rows/columns with cells at least 20 mm wide.');if(s.mode==='bento'){if(s.dividers!==undefined&&!Array.isArray(s.dividers))errors.push('Invalid dividers.');else{const ds=dividers(s);if(ds.length>40)errors.push('Maximum 40 dividers.');ds.forEach((r,i)=>{const v=r.axis==='v',hw=s.wall/2;if(!['v','h'].includes(r.axis)||![r.x,r.y,r.length].every(Number.isFinite)||r.length<10||(v?(r.x-hw<s.wall-EPS||r.x+hw>W-s.wall+EPS||r.y<s.wall-EPS||r.y+r.length>D-s.wall+EPS):(r.y-hw<s.wall-EPS||r.y+hw>D-s.wall+EPS||r.x<s.wall-EPS||r.x+r.length>W-s.wall+EPS)))errors.push('Divider '+(i+1)+' is outside the inner organizer or too short.');});}}
 if(!errors.length)for(const r of layout(s))if(r.knife){const plan=knifePlan(s,r);if(plan.error)errors.push('Tray '+(r.index+1)+': '+plan.error)}
 if(!errors.length)for(const r of layout(s))if(r.scoop&&!scoopSpec(s,r))errors.push('Tray '+(r.index+1)+' needs more room for finger access. Enlarge it or turn off the cut-out.')
 if(!errors.length&&s.wallTabs&&s.snapLock){
 for(const r of layout(s)){
 if(r.nx===1&&r.ny===1)continue
 const margin=Math.max(rounding(s,r).corner,s.wall)+7
 if(!snapSpec(s,r).count)errors.push('Snap lock needs 5 mm of straight wall. Increase height, reduce bottom rounding or disable snap lock.')
 if(s.wall<1.2)errors.push('Snap lock needs walls at least 1.2 mm thick.')
 if((r.nx>1&&r.w/r.nx<margin)||(r.ny>1&&r.d/r.ny<margin))errors.push('Snap lock is too close to a corner. Reduce the corner radius or disable snap lock.')
 if(s.mode==='bento'){
 const hw=s.wall/2
 for(const d of dividers(s)){
 const v=d.axis==='v'
 const x0=d.x-(v?hw:0),x1=d.x+(v?hw:d.length),y0=d.y-(v?0:hw),y1=d.y+(v?d.length:hw)
 const near=(lo,hi,n,size)=>{for(let i=1;i<n;i++)if(lo<=i*size/n+6.5&&hi>=i*size/n-6.5)return true;return false}
 if(((y0<s.wall+2.5||y1>r.d-s.wall-2.5)&&near(x0,x1,r.nx,r.w))||((x0<s.wall+2.5||x1>r.w-s.wall-2.5)&&near(y0,y1,r.ny,r.d))){
 errors.push('Move the divider away from the snap lock or disable snap lock.');break
 }
 }
 }
 }
 }
 if(!errors.length&&root.GridlessStudio)for(const r of layout(s)){
 const message=root.GridlessStudio.check(s,r,trayHeight(s,r),rounding(s,r))
 if(message)errors.push('Tray '+(r.index+1)+': '+message)
 }
 return errors;
}
// A continuous tab with a single vertical ridge facing the mating wall.
function snapSpec(s,r){
 const h=trayHeight(s,r),o=rounding(s,r)
 const start=Math.max(s.base,o.bottom)+.25,end=h-Math.max(o.rim,s.lip)-1
 const run=Math.min(12,end-start-2)
 return {start,end,run,count:run>=3?1:0}
}
function jointSettings(s){return {depth:s.jointDepth??10,ratio:(s.jointWidth??40)/100};}
// Independent trays, with optional crosswise storage behind the handles.
function cutleryPlan(s,n,length){
 const W=s.width-2*s.clearance,D=s.depth-2*s.clearance,g=s.trayGap||0
 if(!Number.isInteger(n)||n<2||n>8||!Number.isFinite(length)||length<120||length>600)throw Error('Choose 2–8 slots and a tray length of 120–600 mm.')
 if(D<length||W<n*45+(n-1)*g)throw Error('Reduce the length or slot count to fit this drawer. Each slot needs 45 mm of width.')
 const round=x=>Math.round(x*1000)/1000
 const sides=W>=n*(72+g)+90?Math.max(1,Math.round((W-n*(72+g))/135)):0
 const span=sides?n*(72+g)-g:W
 const back=D-length-g>=50?D-length-g:0
 const trays=[]
 function row(x,y,width,d,count,scoop){
  const pitch=(width+g)/count
  for(let i=0;i<count;i++){
   const left=round(x+i*pitch),right=round(x+(i+1)*pitch-g)
   trays.push({x:left,y:round(y),w:round(right-left),d:round(d),scoop})
  }
 }
 row(0,back?back+g:0,span,back?length:D,n,true)
 if(back)row(0,0,span,back,Math.max(1,Math.round(span/205)),true)
 if(sides)row(span+g,0,W-span-g,D,sides,false)
 if(trays.length>50)throw Error('This layout exceeds 50 trays.')
 return trays
}
// Keep the opening clear of tab joints and outside corner fillets.
function scoopSpec(s,r){
 const vertical=r.d>=r.w,L=vertical?r.d:r.w,N=vertical?r.ny:r.nx
 const H=trayHeight(s,r),opt=rounding(s,r)
 const lo=Math.max(opt.corner,s.wall)+2,hi=L-lo
 const maxDepth=Math.floor(H-Math.max(s.base+3,opt.bottom+2))
 const depth=Math.min(maxDepth,Math.max(5,Number.isFinite(r.cutDepth)?r.cutDepth:Math.round(H*.78)))
 const floor=H-depth
 let best=null
 for(let i=0;i<N;i++){
  const a=Math.max(lo,i*L/N+9),b=Math.min(hi,(i+1)*L/N-9)
  const maxWidth=Math.floor(b-a)
  const width=Math.min(maxWidth,Math.max(28,Number.isFinite(r.cutWidth)?r.cutWidth:Math.round(Math.min(118,L*.54))))
  const half=width/2
  if(half<14||H-floor<5)continue
  const center=Math.min(b-half,Math.max(a+half,L*.6))
  const score=half-Math.abs(center-L*.6)*.12
  // Reserve a flat floor and a straight section between the two fillets.
  const maxRadius=Math.floor(Math.min((width-4)/4,(depth-2)/2)*2)/2
  const radius=Math.min(maxRadius,Math.max(0,Number.isFinite(r.cutRadius)?r.cutRadius:6))
  if(!best||score>best.score)best={vertical,center,half,floor,score,maxWidth,maxDepth,width,depth,radius,maxRadius}
 }
 return best
}
// Profile in mm measured down from the top. Share these points with the side view.
function cutProfile({half,depth,radius:R}){
 if(!R)return [[half,0],[half,depth]]
 const points=[]
 for(let i=0;i<=12;i++){
  const a=i*Math.PI/24
  points.push([half-R*Math.sin(a),R*(1-Math.cos(a))])
 }
 for(let i=0;i<=12;i++){
  const a=i*Math.PI/24
  points.push([half-2*R+R*Math.cos(a),depth-R+R*Math.sin(a)])
 }
 return points
}
function scoopTool(s,r,H){
 const spec=scoopSpec(s,r),{vertical,center,half}=spec
 const levels=[[half,-1],...cutProfile(spec)]
 const end=(vertical?r.w:r.d)+1
 const out=[]
 // Each end cap needs strips because the shoulder at the rim is concave.
 for(let j=1;j<levels.length;j++){
  const [a,y]=levels[j-1],[b,z]=levels[j]
  const band=prism([[center-a,H-y],[center-b,H-z],[center+b,H-z],[center+a,H-y]],-1,end)
  for(let i of [0,1,2,4])out.push(band[i])
  if(j===1)out.push(band[5])
  if(j===levels.length-1)out.push(band[3])
 }
 return out.map(p=>polygon(p.v.map(([u,z,q])=>vertical?[q,u,z]:[u,r.d-q,z])))
}
function layout(s){
 const W=s.width-2*s.clearance,D=s.depth-2*s.clearance
 const objects=s.mode==='individual'?s.trays:[{x:0,y:0,w:W,d:D}]
 const margin=s.bedMargin??1,x=s.bedX-2*margin,y=s.bedY-2*margin
 const allowance=Math.max(s.joints?jointSettings(s).depth:0,s.wallTabs?6:0)
 const count=(size,limit)=>size<=limit?1:Math.ceil(size/Math.max(1,limit-allowance))
 return objects.map((r,index)=>{
  const a=count(r.w,x)*count(r.d,y),b=count(r.w,y)*count(r.d,x)
  const turn=b<a||(a===b&&(r.w-r.d)*(x-y)<0)
  return {...r,index,turn,nx:count(r.w,turn?y:x),ny:count(r.d,turn?x:y)}
 })
}
// Keep physical bed orientation separate from the assembled drawer coordinates.
function printPart(p){
 if(!p.turn)return p
 const [w,d,h]=p.size
 const polygons=p.polygons.map(f=>{
  const v=f.v.map(([x,y,z])=>[d-y,x,z]),n=[-f.n[1],f.n[0],f.n[2]]
  return {...f,v,n,w:dot(n,v[0])}
 })
 return {...p,polygons,size:[d,w,h],turn:false}
}
// Retain the lightweight legacy BSP for square projects. Run rounded solids
// through Manifold so the many curved faces do not fragment in a BSP tree.
let roundedEngine;
async function generateAsync(s){
 const errors=validate(s);if(errors.length)throw Error(errors.join('\n'));
 if(!layout(s).some(r=>r.knife||r.mark||r.stack||r.insert||r.pattern||r.scoop||Object.values(rounding(s,r)).some(Boolean)))return generate(s);
 roundedEngine??=import('./vendor/manifold.mjs').then(async mod=>{const wasm=await mod.default();wasm.setup();return wasm;}).catch(e=>{roundedEngine=undefined;throw e;});
 return generate(s,await roundedEngine);
}
function manifoldOperations(wasm){
 const allocated=new Set(),take=m=>{allocated.add(m);return m;};
 const quant=v=>v.map(x=>Math.round(x*1e6)/1e6);
 const mesh=ps=>{
  const lookup=new Map(),verts=[],tris=[];
  const id=v=>{const q=quant(v),k=q.join(',');if(!lookup.has(k)){lookup.set(k,verts.length/3);verts.push(...q);}return lookup.get(k);};
  for(const p of ps)for(let j=1;j<p.v.length-1;j++){
   const t=[p.v[0],p.v[j],p.v[j+1]].map(id);
   if(new Set(t).size===3)tris.push(...t);
  }
  return take(new wasm.Manifold(new wasm.Mesh({numProp:3,vertProperties:new Float32Array(verts),triVerts:new Uint32Array(tris)})));
 };
 const cube=(x,y,z,w,d,h)=>{const m=take(wasm.Manifold.cube([w,d,h]));return take(m.translate([x,y,z]));};
 const toPolygons=m=>{const {vertProperties:v,triVerts:t,numProp}=take(m.simplify(0.0001)).getMesh(),out=[];
  const vertex=i=>Array.from(v.subarray(i*numProp,i*numProp+3));
  for(let i=0;i<t.length;i+=3){const pts=[vertex(t[i]),vertex(t[i+1]),vertex(t[i+2])],p=polygon(pts,1e-14);if(p)out.push(p);}
  return out;
 };
 return {take,mesh,cube,toPolygons,union:(a,b)=>take(a.add(b)),difference:(a,b)=>take(a.subtract(b)),intersection:(a,b)=>take(a.intersect(b)),release(){for(const m of allocated)m.delete();}};
}
function generate(s,wasm){const errors=validate(s);if(errors.length)throw Error(errors.join('\n'));let parts=[];
 for(const original of layout(s))for(const r of (original.stack?root.GridlessStudio.levels(original,s,trayHeight(s,original),rounding(s,original)):[original])){const H=s.mode==='individual'?trayHeight(s,r):s.height,opt=rounding(s,r),rounded=Object.values(opt).some(Boolean);
 if(rounded&&!wasm)throw Error('Use generateAsync for rounded geometry.');
 const ops=(rounded||(r.knife||r.stack||r.insert||r.pattern||r.mark||r.scoop)&&wasm)?manifoldOperations(wasm):null;
 try {
 const join=ops?.union??union,cut=ops?.difference??difference,meet=ops?.intersection??intersection,block=ops?.cube??box;
 const profile=roundedBlank(r.w,r.d,H,s.wall,s.base,s.lip,opt,false,!!ops);
 let solid=ops?ops.mesh(profile):profile;
 if(r.stack||r.insert||r.pattern||r.mark)solid=root.GridlessStudio.detail(wasm,ops,solid,r,s,H,opt);
 const knife=r.knife?knifePlan(s,r):null
 if(knife)solid=join(solid,knifeBlock(knife,ops,s.base))
 if(r.scoop){
  const tool=scoopTool(s,r,H)
  solid=cut(solid,ops?ops.mesh(tool):tool)
 }
 const envelope=ops&&(s.mode==='bento'||s.wallTabs&&(r.nx>1||r.ny>1))?ops.mesh(roundedBlank(r.w,r.d,H,s.wall,s.base,s.lip,opt,true,true)):null;
 if(s.mode==='bento')for(const d of dividers(s)){
  const v=d.axis==='v',inset=rounded?Math.min(s.wall/4,.25):0;
  // Overlap with both floor and wall to make a solid even along curved profiles.
  const low=v?d.y:d.x,limit=(v?r.d:r.w)-s.wall;
  const start=low<=s.wall+EPS?s.wall-inset:low,end=low+d.length>=limit-EPS?limit+inset:low+d.length;
  const panel=block(v?d.x-s.wall/2:start,v?start:d.y-s.wall/2,s.base-inset,v?s.wall:end-start,v?end-start:s.wall,H-s.base+inset-(rounded ? .001 : 0));
  solid=join(solid,envelope?meet(panel,envelope):panel);
 }
 for(let iy=0;iy<r.ny;iy++)for(let ix=0;ix<r.nx;ix++){
 let x0=r.w*ix/r.nx,x1=r.w*(ix+1)/r.nx,y0=r.d*iy/r.ny,y1=r.d*(iy+1)/r.ny,g=s.tolerance/2;
 let p=solid;if(r.nx!==1||r.ny!==1){const clip=block(x0+(ix?g:0),y0+(iy?g:0),-1,x1-x0-(ix?g:0)-(ix<r.nx-1?g:0),y1-y0-(iy?g:0)-(iy<r.ny-1?g:0),H+2);p=meet(solid,clip);}
 // Through-base dovetails: assembled vertically; clearance belongs to the female socket.
 const tab=(axis,edge,center,extra)=>{const through=knife&&edge+jointSettings(s).depth+s.tolerance+.5>knife.start;if(through)center=knife.center;let span=axis==='x'?y1-y0:x1-x0, half=Math.min(span*jointSettings(s).ratio/2,(span-2*s.wall-4)/2), depth=jointSettings(s).depth;if(through)half=Math.min(half,knife.keyWidth/2);let pts=[[-1,-half*.65],[depth,-half],[depth,half],[-1,half*.65]];
 // Offset each convex edge by the requested perpendicular clearance.
 if(extra){const lines=pts.map((p,i)=>{const q=pts[(i+1)%pts.length],dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy),n=[dy/len,-dx/len];return {n,c:n[0]*p[0]+n[1]*p[1]+extra};});pts=lines.map((b,i)=>{const a=lines[(i+lines.length-1)%lines.length],det=a.n[0]*b.n[1]-a.n[1]*b.n[0];return [(a.c*b.n[1]-a.n[1]*b.c)/det,(a.n[0]*b.c-a.c*b.n[0])/det];});}let xy=pts.map(([u,v])=>axis==='x'?[edge+u,center+v]:[center-v,edge+u]);const shape=prism(xy,extra?-0.1:0,(through?H:s.base)+(extra?0.1:0));return ops?ops.mesh(shape):shape;};
 if(s.joints){if(ix<r.nx-1)p=join(p,meet(solid,tab('x',x1,(y0+y1)/2,0)));if(ix)p=cut(p,tab('x',x0,(y0+y1)/2,s.tolerance));if(iy<r.ny-1)p=join(p,meet(solid,tab('y',y1,(x0+x1)/2,0)));if(iy)p=cut(p,tab('y',y0,(x0+x1)/2,s.tolerance));}
 // Optional 1 mm internal wall laps, 6 mm overlap and 0.5 mm corner chamfers.
 // The mating wall has a clearance recess; tabs stop above the base and below the rim.
 if(s.wallTabs){
 // Local coordinates: u across seam, v towards cavity, z up.
 // u follows the joint, positive v points into the tray, z is vertical.
 const latch=(axis,edge,face,sign,male)=>{
 const {start,end,run}=snapSpec(s,r),mid=(start+end)/2,tg=Math.max(.1,s.tolerance)
 const xyz=([u,v,z])=>axis==='x'?[edge+u,face+sign*v,z]:[face+sign*v,edge+u,z]
 const extrude=(points,delta,trim=false)=>{
 const a=points.map(xyz),b=points.map(t=>xyz(add(t,delta)))
 if(dot(cross(sub(a[1],a[0]),sub(a[2],a[0])),sub(b[0],a[0]))<0){a.reverse();b.reverse()}
 const faces=[polygon([...a].reverse()),polygon(b)]
 a.forEach((v,i)=>{const j=(i+1)%a.length;faces.push(polygon([v,a[j],b[j],b[i]]))})
 const shape=ops?ops.mesh(faces):faces
 if(trim)return shape
 p=male?join(p,shape):cut(p,shape)
 }
 if(male){
 // Blend the root into wall A and taper the free end toward wall B.
 const reach=tg+1,back=1+reach+.25
 extrude([[-back,-.25,0],[-s.tolerance/2,-.25,0],[-s.tolerance/2,reach,0],[-1,reach,0]],[0,0,end])
 const plan=extrude([[-.8,tg,0],[6,tg,0],[5,reach,0],[-.8,reach,0]],[0,0,end],true)
 const side=extrude([[-1,0,0],[5,0,0],[6,0,1],[6,0,end-1],[5,0,end],[-1,0,end]],[0,reach+.1,0],true)
 p=join(p,meet(plan,side))
 extrude([[2.52,tg+.1,mid-run/2],[2.52,-.15,mid-run/2+.95],[2.52,-.15,mid+run/2-.95],[2.52,tg+.1,mid+run/2]],[.96,0,0])
 }else{
 const c=s.tolerance
 extrude([[-.01,tg-c,-.1],[6+c,tg-c,-.1],[6+c,tg+1+c,-.1],[-.01,tg+1+c,-.1]],[0,0,Math.max(s.base,opt.bottom)+.2])
 extrude([[2.32,.15,mid-run/2-.3],[2.32,-.32,mid-run/2+.2],[2.32,-.32,mid+run/2-.2],[2.32,.15,mid+run/2+.3]],[1.36,0,0])
 }
 }
 const lap=(axis,edge,face,inward,extra=0)=>{let points=[[-6-extra,-.5-extra],[6+extra,-.5-extra],[6+extra,extra],[5+extra,1+extra],[-5-extra,1+extra],[-6-extra,extra]];
 let xy=points.map(([u,v])=>axis==='x'?[edge+u,face+inward*v]:[face+inward*v,edge+u]);
 let area=xy.reduce((a,p,i)=>a+p[0]*xy[(i+1)%xy.length][1]-xy[(i+1)%xy.length][0]*p[1],0);if(area<0)xy.reverse();
 const z0=Math.max(s.base,opt.bottom)+s.tolerance-extra,z1=H-Math.max(s.lip,opt.rim)-1+extra;
 if(z1<=z0)return null;const shape=prism(xy,z0,z1);return ops?ops.mesh(shape):shape;};
 for(const [axis,lo,hi,idx,count,faces] of [['x',x0,x1,ix,r.nx,[[s.wall,1,iy===0],[r.d-s.wall,-1,iy===r.ny-1]]],['y',y0,y1,iy,r.ny,[[s.wall,1,ix===0],[r.w-s.wall,-1,ix===r.nx-1]]]])for(const [face,sign,active] of faces)if(active){if(s.snapLock){if(idx<count-1)latch(axis,hi,face,sign,true);if(idx)latch(axis,lo,face,sign,false);continue}if(idx<count-1){const positive=lap(axis,hi,face,sign);if(positive)p=join(p,envelope?meet(positive,envelope):positive);}if(idx){const socket=lap(axis,lo,face,sign,s.tolerance);if(socket)p=cut(p,socket);}}
 }
 // Return each piece in its own printable coordinate frame, plus assembly offset.
 if(ops)p=ops.toPolygons(p);
 if(!p.length)throw Error("A print piece is empty. Check the cut and rounding sizes.");
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const f of p)for(const v of f.v)for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);}
 parts.push({name:`${s.mode==='bento'?'bento':'tray-'+(r.index+1)}_${ix+1}-${iy+1}${r.lower?"-lower":r.upper?"-upper":""}`,polygons:p.map(f=>{const v=f.v.map(v=>sub(v,min));return ops?{...f,v,w:dot(f.n,v[0]),indexedTriangle:true}:polygon(v);}),offset:[r.x+min[0],r.y+min[1],min[2]+(r.z||0)],size:sub(max,min),tray:r.index,ix,iy,turn:r.turn,number:parts.length+1});
 }
 }finally{ops?.release();}
 }return parts;
}
function triangles(ps){
if(ps[0]?.indexedTriangle)return ps.map(p=>p.v);
let unique=new Map();for(const p of ps)for(let v of p.v){let q=v.map(n=>Math.round(n*1e6)/1e6);unique.set(q.join(','),q);}let vertices=[...unique.values()],out=[];
for(const p of ps){let ring=[];for(let i=0;i<p.v.length;i++){let a=p.v[i],b=p.v[(i+1)%p.v.length],ab=sub(b,a),len=dot(ab,ab);let candidates=[];for(let v of vertices){let t=dot(sub(v,a),ab)/len;if(t>=-2e-6/Math.sqrt(len)&&t<1-2e-6/Math.sqrt(len)&&Math.hypot(...sub(v,add(a,mul(ab,t))))<2e-6)candidates.push({v,t});}candidates.sort((a,b)=>a.t-b.t);ring.push(...candidates.map(c=>c.v));}
const c=mul(ring.reduce((s,v)=>add(s,v),[0,0,0]),1/ring.length).map(n=>Math.round(n*1e6)/1e6);for(let i=0;i<ring.length;i++){let a=ring[i],b=ring[(i+1)%ring.length];if(Math.hypot(...cross(sub(a,c),sub(b,c)))>1e-9)out.push([c,a,b]);}}
return out;
}
function stl(part){part=printPart(part);let ts=triangles(part.polygons),buf=new ArrayBuffer(84+ts.length*50),v=new DataView(buf);new Uint8Array(buf).set(new TextEncoder().encode('Gridless | Kakareco Lab | mm'));v.setUint32(80,ts.length,true);let pos=84;for(let t of ts){let n=cross(sub(t[1],t[0]),sub(t[2],t[0])),l=Math.hypot(...n);n=mul(n,1/l);for(let x of [...n,...t.flat()]){v.setFloat32(pos,x,true);pos+=4;}v.setUint16(pos,0,true);pos+=2;}return new Uint8Array(buf);}
const crcTable=Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=(i&1)?0xedb88320^(i>>>1):i>>>1;return i>>>0;});
function crc(a){let c=0xffffffff;for(let b of a)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function zip(files){let chunks=[],central=[],offset=0;const enc=new TextEncoder();for(let [name,data] of files){let n=enc.encode(name),a=typeof data==='string'?enc.encode(data):data,c=crc(a),h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,c,true);v.setUint32(18,a.length,true);v.setUint32(22,a.length,true);v.setUint16(26,n.length,true);h.set(n,30);chunks.push(h,a);let q=new Uint8Array(46+n.length),w=new DataView(q.buffer);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint32(16,c,true);w.setUint32(20,a.length,true);w.setUint32(24,a.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);q.set(n,46);central.push(q);offset+=h.length+a.length;}
 let size=central.reduce((s,a)=>s+a.length,0),end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,offset,true);let out=new Uint8Array(offset+size+22),o=0;for(let a of [...chunks,...central,end]){out.set(a,o);o+=a.length;}return out;
}
function threeMF(parts,assembled=false,project=null){let resources='',items='',x=0;parts.forEach((p,i)=>{if(!assembled)p=printPart(p);let ts=triangles(p.polygons),vs=[],faces=[],map=new Map();for(let t of ts){let ids=t.map(v=>{let key=v.join(',');if(!map.has(key)){map.set(key,vs.length);vs.push(v);}return map.get(key);});faces.push(`<triangle v1="${ids[0]}" v2="${ids[1]}" v3="${ids[2]}"/>`);}resources+=`<object id="${i+1}" type="model" name="${p.name}"><mesh><vertices>${vs.map(v=>`<vertex x="${v[0]}" y="${v[1]}" z="${v[2]}"/>`).join('')}</vertices><triangles>${faces.join('')}</triangles></mesh></object>`;let pos=assembled?p.offset:[x,0,0];items+=`<item objectid="${i+1}" transform="1 0 0 0 1 0 0 0 1 ${pos.join(' ')}"/>`;x+=p.size[0]+10;});return zip([...(project?[['Metadata/project.json',JSON.stringify(project,null,2)]]:[]),['[Content_Types].xml','<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="json" ContentType="application/json"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'],['_rels/.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'],['3D/3dmodel.model',`<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Application">Gridless by Kakareco Lab</metadata><resources>${resources}</resources><build>${items}</build></model>`]]);}
const API={knifePlan,printPart,cutleryPlan,cutProfile,scoopSpec,snapSpec,generateAsync,rounding,roundedBlank,dividers,trayHeight,validate,layout,generate,triangles,stl,zip,threeMF,box,prism,union,difference,intersection,blank};if(typeof module!=='undefined')module.exports=API;root.GridlessGeometry=API;
})(typeof window!=='undefined'?window:globalThis);
