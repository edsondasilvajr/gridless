/* Layout operations shared by the UI and regression tests. Millimetres. */
// Tray spacing and alignment are expressed in millimetres.
(function(root){
'use strict';
const round=n=>Math.round(n*1000)/1000;
const intersects=(a,b,c,d)=>a<d-1e-6&&b>c+1e-6;
function tooClose(a,b,gap=0){return a.x<b.x+b.w+gap-1e-6&&a.x+a.w>b.x-gap+1e-6&&a.y<b.y+b.d+gap-1e-6&&a.y+a.d>b.y-gap+1e-6;}
function transform(old,action,dx,dy,others,W,D,threshold=6,gap=0){
 let left=old.x,right=old.x+old.w,top=old.y,bottom=old.y+old.d,guides=[];
 if(action==='move'){left+=dx;right+=dx;top+=dy;bottom+=dy;}
 else{if(action.includes('w'))left=Math.min(right-20,left+dx);if(action.includes('e'))right=Math.max(left+20,right+dx);if(action.includes('n'))top=Math.min(bottom-20,top+dy);if(action.includes('s'))bottom=Math.max(top+20,bottom+dy);}
 function snap(a,b,axis,low,high){
 const isX=axis==='x',cross0=isX?top:left,cross1=isX?bottom:right,limit=isX?W:D;
 const candidates=[];for(const [edge,v] of [['low',a],['high',b]]){
 if(action!=='move'&&!action.includes(edge==='low'?low:high))continue;
 const targets=[{value:edge==='low'?0:limit,priority:0}];
 for(const q of others){const q0=isX?q.x:q.y,q1=q0+(isX?q.w:q.d),p0=isX?q.y:q.x,p1=p0+(isX?q.d:q.w);
 const adjacent=intersects(cross0-gap,cross1+gap,p0,p1);
 if(adjacent)targets.push({value:edge==='low'?q1+gap:q0-gap,priority:0});
 else targets.push({value:edge==='low'?q0:q1,priority:1});}
 for(const t of targets){const delta=t.value-v;if(Math.abs(delta)<=threshold)candidates.push({...t,delta,edge});}}
 candidates.sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta)||a.priority-b.priority);
 if(threshold>0)for(const c of candidates){let aa=a,bb=b;if(action==='move'){aa+=c.delta;bb+=c.delta;}else if(c.edge==='low')aa+=c.delta;else bb+=c.delta;if(bb-aa<20)continue;
 const r=isX?{x:aa,y:top,w:bb-aa,d:bottom-top}:{x:left,y:aa,w:right-left,d:bb-aa};
 const original=isX?{x:a,y:top,w:b-a,d:bottom-top}:{x:left,y:a,w:right-left,d:b-a};
 // Never introduce a conflict with a previously clear neighbour.
 if(others.some(q=>tooClose(r,q,gap)&&!tooClose(original,q,gap)))continue;
 guides.push({axis,value:c.value});return [aa,bb];}
 return [a,b];}
 [left,right]=snap(left,right,'x','w','e');
 [top,bottom]=snap(top,bottom,'y','n','s');
 return {rect:{...old,x:round(left),y:round(top),w:round(right-left),d:round(bottom-top)},guides};
}
function expand(r,edge,others,W,D,gap=0){
 let a={...r},limit;
 if(edge==='e'){limit=W;for(const q of others)if(intersects(r.y-gap,r.y+r.d+gap,q.y,q.y+q.d)&&q.x>=r.x+r.w-1e-6)limit=Math.min(limit,q.x-gap);if(limit>=r.x+r.w)a.w=limit-r.x;}
 if(edge==='w'){limit=0;for(const q of others)if(intersects(r.y-gap,r.y+r.d+gap,q.y,q.y+q.d)&&q.x+q.w<=r.x+1e-6)limit=Math.max(limit,q.x+q.w+gap);if(limit<=r.x){a.w=r.x+r.w-limit;a.x=limit;}}
 if(edge==='s'){limit=D;for(const q of others)if(intersects(r.x-gap,r.x+r.w+gap,q.x,q.x+q.w)&&q.y>=r.y+r.d-1e-6)limit=Math.min(limit,q.y-gap);if(limit>=r.y+r.d)a.d=limit-r.y;}
 if(edge==='n'){limit=0;for(const q of others)if(intersects(r.x-gap,r.x+r.w+gap,q.x,q.x+q.w)&&q.y+q.d<=r.y+1e-6)limit=Math.max(limit,q.y+q.d+gap);if(limit<=r.y){a.d=r.y+r.d-limit;a.y=limit;}}
 for(const k of ['x','y','w','d'])a[k]=round(a[k]);return a;
}
// Resolve spacing by trimming the nearer edge, never moving a tray. If no
// 20 mm minimum rectangle can be kept, leave the original layout untouched.
function fitGap(trays,gap){
 const out=trays.map(r=>({...r}));
 for(let i=0;i<out.length;i++)for(let j=0;j<i;j++){
  const a=out[j],b=out[i];if(!tooClose(a,b,gap))continue;
  const choices=[];
  for(const [pos,size] of [['x','w'],['y','d']]){
   const [first,second]=a[pos]<=b[pos]?[a,b]:[b,a];
   const next=Math.floor((second[pos]-first[pos]-gap+1e-8)*1000)/1000;
   if(next>=20&&next<first[size])choices.push({first,size,next,loss:first[size]-next});
  }
  choices.sort((a,b)=>a.loss-b.loss);
  if(!choices.length)return null;
  const {first,size,next}=choices[0];first[size]=next;
 }
 return out;
}
function bounds(trays,W,D){const valid=trays.filter(r=>[r.x,r.y,r.w,r.d].every(Number.isFinite));const x=Math.min(0,...valid.map(r=>r.x))-40,y=Math.min(0,...valid.map(r=>r.y))-40;return [x,y,Math.max(W,...valid.map(r=>r.x+r.w))+40-x,Math.max(D,...valid.map(r=>r.y+r.d))+40-y];}
function dividerTransform(old,action,dx,dy,W,D,wall){const r={...old},clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),v=old.axis==='v',delta=v?dy:dx,start=v?old.y:old.x,max=v?D:W;
 if(action==='start'){const next=clamp(start+delta,wall,start+old.length-10);if(v)r.y=next;else r.x=next;r.length=start+old.length-next;}
 else if(action==='end')r.length=clamp(old.length+delta,10,max-wall-start);
 else{r.x=clamp(old.x+dx,v?wall+wall/2:wall,W-wall-(v?wall/2:r.length));r.y=clamp(old.y+dy,v?wall:wall+wall/2,D-wall-(v?r.length:wall/2));}
 for(const k of ['x','y','length'])r[k]=round(r[k]);return r;
}
const API={transform,expand,fitGap,bounds,tooClose,dividerTransform};if(typeof module!=='undefined')module.exports=API;root.GridlessEditor=API;
})(typeof window!=='undefined'?window:globalThis);
