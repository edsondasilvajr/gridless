/* Pure layout operations, shared by pointer editing and regression tests. */
(function(root){
'use strict';
function transform(old,action,dx,dy,others,W,D,threshold=6){
 let left=old.x,right=old.x+old.w,top=old.y,bottom=old.y+old.d,guides=[];
 if(action==='move'){left+=dx;right+=dx;top+=dy;bottom+=dy;}
 else{if(action.includes('w'))left=Math.min(right-20,left+dx);if(action.includes('e'))right=Math.max(left+20,right+dx);if(action.includes('n'))top=Math.min(bottom-20,top+dy);if(action.includes('s'))bottom=Math.max(top+20,bottom+dy);}
 function snap(a,b,targets,axis,low,high){let candidates=action==='move'?[a,b]:[...(action.includes(low)?[a]:[]),...(action.includes(high)?[b]:[])];let best=null;for(const v of candidates)for(const t of targets){const delta=t-v;if(Math.abs(delta)<=threshold&&(!best||Math.abs(delta)<Math.abs(best.delta)))best={delta,value:t};}if(best&&threshold>0){if(action==='move'){a+=best.delta;b+=best.delta;}else{if(action.includes(low))a+=best.delta;if(action.includes(high))b+=best.delta;}if(b-a>=20)guides.push({axis,value:best.value});else return null;}return [a,b];}
 const xs=[0,W,...others.flatMap(r=>[r.x,r.x+r.w])],ys=[0,D,...others.flatMap(r=>[r.y,r.y+r.d])];
 [left,right]=snap(left,right,xs,'x','w','e')||[left,right];[top,bottom]=snap(top,bottom,ys,'y','n','s')||[top,bottom];
 const round=n=>Math.round(n*10)/10;return {rect:{x:round(left),y:round(top),w:round(right-left),d:round(bottom-top)},guides};
}
const API={transform};if(typeof module!=='undefined')module.exports=API;root.GridlessEditor=API;
})(typeof window!=='undefined'?window:globalThis);
