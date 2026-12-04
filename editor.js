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
 function snap(a,b,lowTargets,highTargets,axis,low,high){let best=null;for(const [edge,v,targets] of [['low',a,lowTargets],['high',b,highTargets]]){if(action!=='move'&&!action.includes(edge==='low'?low:high))continue;for(const t of targets){const delta=t-v;if(Math.abs(delta)<=threshold&&(!best||Math.abs(delta)<Math.abs(best.delta)))best={delta,value:t,edge};}}if(best&&threshold>0){let aa=a,bb=b;if(action==='move'){aa+=best.delta;bb+=best.delta;}else if(best.edge==='low')aa+=best.delta;else bb+=best.delta;if(bb-aa>=20){a=aa;b=bb;guides.push({axis,value:best.value});}}return [a,b];}
 [left,right]=snap(left,right,[0,W,...others.flatMap(r=>[r.x,r.x+r.w+gap])],[0,W,...others.flatMap(r=>[r.x-gap,r.x+r.w])],'x','w','e');
 [top,bottom]=snap(top,bottom,[0,D,...others.flatMap(r=>[r.y,r.y+r.d+gap])],[0,D,...others.flatMap(r=>[r.y-gap,r.y+r.d])],'y','n','s');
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
function bounds(trays,W,D){const valid=trays.filter(r=>[r.x,r.y,r.w,r.d].every(Number.isFinite));const x=Math.min(0,...valid.map(r=>r.x))-40,y=Math.min(0,...valid.map(r=>r.y))-40;return [x,y,Math.max(W,...valid.map(r=>r.x+r.w))+40-x,Math.max(D,...valid.map(r=>r.y+r.d))+40-y];}
function dividerTransform(old,action,dx,dy,W,D,wall){const r={...old},clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),v=old.axis==='v',delta=v?dy:dx,start=v?old.y:old.x,max=v?D:W;
 if(action==='start'){const next=clamp(start+delta,wall,start+old.length-10);if(v)r.y=next;else r.x=next;r.length=start+old.length-next;}
 else if(action==='end')r.length=clamp(old.length+delta,10,max-wall-start);
 else{r.x=clamp(old.x+dx,v?wall+wall/2:wall,W-wall-(v?wall/2:r.length));r.y=clamp(old.y+dy,v?wall:wall+wall/2,D-wall-(v?r.length:wall/2));}
 for(const k of ['x','y','length'])r[k]=round(r[k]);return r;
}
const API={transform,expand,bounds,tooClose,dividerTransform};if(typeof module!=='undefined')module.exports=API;root.GridlessEditor=API;
})(typeof window!=='undefined'?window:globalThis);
