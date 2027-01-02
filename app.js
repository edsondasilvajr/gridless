'use strict';
const G=GridlessGeometry,$=id=>document.getElementById(id),colors=['#ff8140','#ffce55','#79adff','#74d1b6','#b3a1fc','#f4a4b4'];
const presets={"A1 mini":[180,180,180],"A1":[256,256,256],"P1P":[256,256,256],"P1S":[256,256,250],"P2S":[256,256,256],"X1 Carbon":[256,256,250],"P3C":[256,256,260],"H2S":[340,320,340],"H2D":[325,320,325],"H2D Pro":[325,320,325],"H2C":[305,320,325],"H2 Dual":[300,320,325]};
const defaults={"bedMargin":2,"trayGap":0.5,"cornerRadius":5,"rimRadius":0.8,"bottomEnabled":false,"bottomRadius":5,"version":1,"mode":"individual","width":805,"depth":429,"drawerHeight":80,"height":65,"clearance":1,"bedX":256,"bedY":256,"bedZ":256,"wall":2,"base":2,"lip":1,"tolerance":0.1,"joints":true,"wallTabs":true,"jointWidth":40,"jointDepth":10,"cols":3,"rows":2,"trays":[{"x":0,"y":121,"w":220,"d":306},{"x":0,"y":0,"w":220,"d":120},{"x":221,"y":0,"w":159.5,"d":426},{"x":381,"y":213,"w":199.5,"d":213},{"x":381,"y":0,"w":199.5,"d":212},{"x":581,"y":145,"w":222,"d":140},{"x":582,"y":0,"w":221,"d":144},{"x":581,"y":287,"w":222,"d":140}]};
let state=structuredClone(defaults),selected=0,selectedDivider=0,view='2d',parts=null,drag=null,orbit=camera(),timer,buildSerial=0;
const radiusKeys=['cornerRadius','rimRadius','bottomRadius'];
const keys=['bedMargin','width','depth','height','clearance','bedX','bedY','bedZ','wall','base','lip','tolerance','cols','rows','drawerHeight','jointWidth','jointDepth','trayGap',...radiusKeys];
function hydrate(raw){if(!raw||raw.version!==1||!['individual','bento'].includes(raw.mode)||!Array.isArray(raw.trays)||raw.trays.length>50)throw Error('This is not a supported Gridless project.');let s={...defaults};for(let k of keys){if(raw[k]===undefined){if(k==='bedMargin'){s[k]=1;continue;}if(k==='drawerHeight'){s[k]=raw.height;continue;}if(k==='trayGap'||k==='cornerRadius'||k==='rimRadius'){s[k]=0;continue;}if(['jointWidth','jointDepth','bottomRadius'].includes(k))continue;}if(typeof raw[k]!=='number'||!Number.isFinite(raw[k]))throw Error('Invalid project value: '+k);s[k]=raw[k];}if(raw.bottomEnabled!==undefined&&typeof raw.bottomEnabled!=='boolean')throw Error('Invalid bottom rounding setting.');s.bottomEnabled=raw.bottomEnabled??false;s.mode=raw.mode;s.printer=typeof raw.printer==='string'?raw.printer:'custom';s.joints=!!raw.joints;s.wallTabs=!!raw.wallTabs;s.snapLock=s.wallTabs&&raw.snapLock===true;s.trays=raw.trays.map(t=>({x:t.x,y:t.y,w:t.w,d:t.d,knife:t.knife===true,scoop:t.scoop===true,...Object.fromEntries(['height',...radiusKeys,'bottomEnabled','cutWidth','cutDepth','cutRadius','knives','slotWidth','guardHeight','handleSpace'].filter(k=>t[k]!==undefined).map(k=>[k,t[k]]))}));if(raw.dividers!==undefined){if(!Array.isArray(raw.dividers)||raw.dividers.length>40||!raw.dividers.every(d=>['h','v'].includes(d.axis)&&[d.x,d.y,d.length].every(Number.isFinite)))throw Error('Invalid dividers.');s.dividers=raw.dividers.map(d=>({axis:d.axis,x:d.x,y:d.y,length:d.length}));}if(!s.trays.every(t=>Object.entries(t).every(([k,v])=>(k==='bottomEnabled'||k==='scoop'||k==='knife')?typeof v==='boolean':Number.isFinite(v))))throw Error('Invalid tray dimensions.');if(window.GridlessStudio)s.trays.forEach((r,i)=>Object.assign(r,window.GridlessStudio.read(raw.trays[i])));s.smart=raw.smart!==false;return s;}
try{let saved=localStorage.getItem('gridless-project');if(saved)state=hydrate(JSON.parse(saved));}catch(e){}
function persist(){try{localStorage.setItem('gridless-project',JSON.stringify(state));}catch(e){}}
function sync(){state.printer=Object.hasOwn(presets,state.printer)&&presets[state.printer].join()===[state.bedX,state.bedY,state.bedZ].join()?state.printer:"custom";for(let k of keys)$(k).value=state[k];$('joints').checked=state.joints;$('wallTabs').checked=state.wallTabs;$('bottomEnabled').checked=state.bottomEnabled;$('bottomRadius').disabled=!state.bottomEnabled;}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('visible');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('visible'),4500);}
function update(invalidate=true){printerUI();if(invalidate){parts=null;buildSerial++;persist();}const W=state.width-2*state.clearance,D=state.depth-2*state.clearance,errors=G.validate(state);$('errors').textContent=[...new Set(errors)].join('\n');$('errors').hidden=!errors.length;$('export').disabled=!!errors.length;$('view3d').disabled=!!errors.length;
 for(let m of ['individual','bento'])$(m).classList.toggle('active',state.mode===m);$('bentoControls').hidden=state.mode!=='bento';$('trayEditor').hidden=state.mode!=='individual';$('dividerEditor').hidden=state.mode!=='bento';$('modeHelp').textContent=state.mode==='bento'?'Drag a divider to move it or either end to resize it.':'Move and resize separate trays inside your drawer.';
 $('dimensions').textContent=`${state.width} × ${state.depth} × ${state.drawerHeight} mm`;$('usable').textContent=`${W} × ${D}`;$('fitGap').disabled=state.mode!=='individual'||!(state.trayGap>0)||!errors.some(e=>e.includes('closer than the tray gap'));
 $('trayCount').textContent=state.mode==='bento'?G.dividers(state).length:state.trays.length;$('countLabel').textContent=state.mode==='bento'?'dividers':'individual trays';$('partCount').textContent=errors.length?'—':G.layout(state).reduce((n,r)=>n+(r.stack?2:r.nx*r.ny),0);
 window.studioUI?.refresh(errors);window.refreshPrice?.(errors,invalidate);syncJoint();if($("corner").getContext&&!errors.length)renderCorner();updatePieces(errors,invalidate);drawLayout();drawTrayEditor();drawDividerEditor();if(view==='3d'&&!errors.length)buildPreview();}
function drawLayout(){let W=state.width-2*state.clearance,D=state.depth-2*state.clearance;if(!Number.isFinite(W)||!Number.isFinite(D)||W<=0||D<=0)return;if(!drag)$('layout').setAttribute('viewBox',GridlessEditor.bounds(state.mode==='individual'?state.trays:[],W,D).join(' '));let html=`<rect x="-6" y="-6" width="${W+12}" height="${D+12}" rx="5" fill="#b5b9bb" stroke="#41464c" stroke-width="2"/><rect width="${W}" height="${D}" rx="2" fill="#fcfcf9"/>`;let rs=state.mode==='bento'?[{x:0,y:0,w:W,d:D}]:state.trays;let labelSize=Math.max(10,Math.min(W,D)/21);
 rs.forEach((r,i)=>{let font=Math.min(labelSize,r.w/6.6,r.d/3),invalid=state.mode==='individual'&&!validTray(r,i),c=invalid?'#ec8e83':state.mode==='bento'?'#f8f5ef':colors[i%colors.length],sel=state.mode==='individual'&&selected===i,{corner}=G.rounding(state,r);html+=`<g data-tray="${i}"><rect class="tray-shape" data-action="move" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.d}" rx="${corner}" fill="${c}" stroke="${invalid?'#ba2929':sel?'#141619':'#41464c'}" stroke-width="${sel?2:1}"/><rect x="${r.x+state.wall}" y="${r.y+state.wall}" width="${Math.max(0,r.w-state.wall*2)}" height="${Math.max(0,r.d-state.wall*2)}" rx="${Math.max(0,corner-state.wall)}" fill="#ffffff0a" pointer-events="none"/>`;
 if(r.knife&&state.mode==='individual'){
 const plan=G.knifePlan(state,G.layout(state)[i])
 if(!plan.error){
  const {slots,v,W,inset,start,end,step,g}=plan
  const box=(x,y,w,d,c)=>'<rect pointer-events="none" fill="'+c+'" x="'+(r.x+(v?x:y))+'" y="'+(r.y+(v?y:x))+'" width="'+(v?w:d)+'" height="'+(v?d:w)+'"/>'
  html+=box(inset,start,W-2*inset,step-start,'#677f794d')+box(inset,step,W-2*inset,end-step,'#34595366')
  for(const {x,y} of slots)html+=box(x-g/2,y,g,end-5-y,'#243934aa')
 }
 }
 if(state.mode==='individual'){html+=`<text x="${r.x+r.w/2}" y="${r.y+r.d/2-font*.28}" text-anchor="middle" font-size="${r.moduleName?Math.min(font,r.w/(r.moduleName.length*.65+1)):font}" fill="#17181c" font-weight="600">${r.moduleName||'Tray '+(i+1)}</text><text x="${r.x+r.w/2}" y="${r.y+r.d/2+font*.98}" text-anchor="middle" font-size="${Math.min(font*.82,r.w/((String(r.w).length+String(r.d).length+String(G.trayHeight(state,r)).length+6)*.67))}" fill="#303339">${r.w} × ${r.d} × ${G.trayHeight(state,r)}</text>`;
 for(const [action,x,y,w,h] of [['n',r.x+8,r.y-3,r.w-16,6],['s',r.x+8,r.y+r.d-3,r.w-16,6],['w',r.x-3,r.y+8,6,r.d-16],['e',r.x+r.w-3,r.y+8,6,r.d-16],...(sel?[['nw',r.x-5,r.y-5,10,10],['ne',r.x+r.w-5,r.y-5,10,10],['sw',r.x-5,r.y+r.d-5,10,10],['se',r.x+r.w-5,r.y+r.d-5,10,10]]:[])])html+=`<rect data-action="${action}" x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#191b1f" fill-opacity="${sel?(action.length===1?.32:1):0}" style="cursor:${action}-resize"/>`;}

 html+='</g>';});
 if(state.mode==='bento')G.dividers(state).forEach((d,i)=>{const v=d.axis==='v',x2=d.x+(v?0:d.length),y2=d.y+(v?d.length:0);html+=`<g data-divider="${i}"><path data-divider-action="move" d="M ${d.x} ${d.y} L ${x2} ${y2}" stroke="${i===selectedDivider?'#191b1f':'#52565c'}" stroke-width="${state.wall}"/><path data-divider-action="move" d="M ${d.x} ${d.y} L ${x2} ${y2}" stroke="transparent" stroke-width="12" style="cursor:move"/>`;if(i===selectedDivider)for(const [action,x,y] of [['start',d.x,d.y],['end',x2,y2]])html+=`<circle data-divider-action="${action}" cx="${x}" cy="${y}" r="6" fill="#ff631a" style="cursor:${v?'ns':'ew'}-resize"/>`;html+='</g>';});
 if($('showCuts').checked&&!G.validate(state).length)for(let r of G.layout(state)){for(let i=1;i<r.nx;i++){let x=r.x+r.w*i/r.nx;html+=`<path d="M ${x} ${r.y} V ${r.y+r.d}" stroke="#854321" stroke-width="1.4" stroke-dasharray="5 4" pointer-events="none"/>`;}for(let i=1;i<r.ny;i++){let y=r.y+r.d*i/r.ny;html+=`<path d="M ${r.x} ${y} H ${r.x+r.w}" stroke="#854321" stroke-width="1.4" stroke-dasharray="5 4" pointer-events="none"/>`;}}
 for(const guide of guides)html+=guide.axis==='x'?`<path d="M ${guide.value} -20 V ${D+20}" stroke="#b04bcb" stroke-dasharray="4 3" pointer-events="none"/>`:`<path d="M -20 ${guide.value} H ${W+20}" stroke="#b04bcb" stroke-dasharray="4 3" pointer-events="none"/>`;
 $('layout').innerHTML=html;}
function drawTrayEditor(){$('trayList').innerHTML=state.trays.map((t,i)=>`<button class="tray-card ${selected===i?'active':''}" data-select="${i}" style="--tray:${colors[i%colors.length]}">Tray ${i+1}${t.moduleName?' · '+t.moduleName:''}${t.scoop?' · Cutlery':''} · ${t.w} × ${t.d} × ${G.trayHeight(state,t)}</button>`).join('');let r=state.trays[selected];for(let [id,k] of [['tx','x'],['ty','y'],['tw','w'],['td','d']]){$(id).disabled=!r;$(id).value=r?r[k]:'';}$('th').disabled=!r;$('th').value=r?G.trayHeight(state,r):'';$('th').max=Math.min(state.drawerHeight,state.bedZ);$('remove').disabled=!r;
 const own=!!r&&[...radiusKeys,'bottomEnabled'].some(k=>r[k]!==undefined);
 $('knife').disabled=!r
 $('knife').checked=!!r?.knife
 $('knifeSettings').hidden=!r?.knife
 if(r?.knife){
  for(const [key,val] of Object.entries(knifeDefaults))$(key).value=r[key]??val
  const plan=G.knifePlan(state,{...r,nx:1,ny:1,...(state.mode==='individual'?G.layout(state)[selected]:{})})
  $('knifeFit').textContent=plan.error||plan.pitch.toFixed(1)+' mm between centres · '+plan.span.toFixed(1)+' mm blade area'
 }
 showCut(r);$('scoop').disabled=!r;$('scoop').checked=!!r?.scoop;$('trayRounding').disabled=!r;$('trayRounding').checked=own;$('trayRoundingFields').hidden=!own;
 for(const k of radiusKeys)$('tray-'+k).value=r?.[k]??state[k];
 const bottom=r?.bottomEnabled??state.bottomEnabled;
 $('tray-bottomEnabled').checked=bottom;$('tray-bottomRadius').disabled=!bottom;
}
function point(e){let p=new DOMPoint(e.clientX,e.clientY);return p.matrixTransform($('layout').getScreenCTM().inverse());}
function validTray(r,index){let W=state.width-2*state.clearance,D=state.depth-2*state.clearance;const h=G.trayHeight(state,r);return r.x>=0&&r.y>=0&&r.w>=20&&r.d>=20&&r.x+r.w<=W+.001&&r.y+r.d<=D+.001&&h>state.base+2&&h<=Math.min(state.drawerHeight,state.bedZ)&&!state.trays.some((q,i)=>i!==index&&GridlessEditor.tooClose(r,q,state.trayGap));}
let guides=[],lastEdgeClick=null;
function overlapsNotice(){toast('Keep trays inside the drawer without overlapping.');}
for(let k of keys)$(k).addEventListener('change',()=>{state[k]=Number($(k).value);if(['drawerHeight','bedZ'].includes(k)){state.height=Math.min(state.height,state.drawerHeight,state.bedZ);for(const t of state.trays)if(t.height!==undefined)t.height=Math.min(t.height,state.drawerHeight,state.bedZ);sync();}if(k==='height'){state.height=Math.min(state.height,state.drawerHeight,state.bedZ);sync();}update();});$('wallTabs').onchange=()=>{state.wallTabs=$('wallTabs').checked;update();};$('joints').onchange=()=>{state.joints=$('joints').checked;update();};for(let m of ['individual','bento'])$(m).onclick=()=>{state.mode=m;update();};
for(let [id,k] of [['tx','x'],['ty','y'],['tw','w'],['td','d']])$(id).onchange=()=>{let r={...state.trays[selected],[k]:Number($(id).value)};if(![r.x,r.y,r.w,r.d].every(Number.isFinite)||r.w<20||r.d<20){toast('Minimum tray size is 20 mm.');drawTrayEditor();return;}if(window.GridlessStudio&&state.smart!==false&&['w','d'].includes(k)){const old=state.trays[selected];state.trays=window.GridlessStudio.resize(state.trays,selected,k==='w'?'e':'s',r.w-old.w,r.d-old.d,state.width-2*state.clearance,state.depth-2*state.clearance,state.trayGap,true,false,0).trays;}else state.trays[selected]=r;update();};
$('bottomEnabled').onchange=()=>{state.bottomEnabled=$('bottomEnabled').checked;sync();update();};
const knifeDefaults={knives:6,slotWidth:6,guardHeight:58,handleSpace:145}
$('knife').onchange=()=>{const r=state.trays[selected];if(r){r.knife=$('knife').checked;update()}}
for(const key of Object.keys(knifeDefaults))$(key).onchange=()=>{const r=state.trays[selected];if(r){r[key]=Number($(key).value);update()}}
$('scoop').onchange=()=>{
 const r=state.trays[selected];if(!r)return
 r.scoop=$('scoop').checked;update()
}

for(const key of ['cutWidth','cutDepth','cutRadius']){
 const change=el=>{
  const tray=state.trays[selected]
  if(!tray?.scoop||state.mode!=='individual')return
  const val=Number(el.value)
  if(el.value===''||!Number.isFinite(val)){drawTrayEditor();return}
  tray[key]=Math.max(Number(el.min),Math.min(Number(el.max),key==="cutRadius"?Math.round(val*2)/2:Math.round(val)))
  update()
 }
 $(key).onchange=()=>change($(key))
 $(key+'Bar').oninput=()=>change($(key+'Bar'))
}
$('cutAuto').onclick=()=>{
 const tray=state.trays[selected]
 if(!tray)return
 delete tray.cutWidth;delete tray.cutDepth;delete tray.cutRadius;update()
}
function showCut(tray){
 const active=!!tray?.scoop&&state.mode==='individual'
 $('cutOptions').hidden=!active
 if(!active)return
 const spec=G.scoopSpec(state,G.layout(state)[selected])
 $('cutProfile').hidden=$('cutTuning').hidden=!spec
 $('cutWarning').hidden=!!spec
 if(!spec){$('cutWarning').textContent='Increase the tray size or reduce rounding to fit the cut-out.';return}
 const {width,depth,maxWidth,maxDepth,center,half,vertical,radius,maxRadius}=spec
 for(const [key,size,max] of [['cutWidth',width,maxWidth],['cutDepth',depth,maxDepth],['cutRadius',radius,maxRadius]]){
  for(const id of [key,key+'Bar']){$(id).max=max;$(id).value=size}
 }
 const L=vertical?tray.d:tray.w,H=G.trayHeight(state,tray)
 $('cutDiagram').setAttribute('viewBox',[-3,-3,L+6,H+6].join(' '))
 const pts=G.cutProfile(spec)
 const outline=[...pts.map(([x,y])=>[center-x,y]),...pts.reverse().map(([x,y])=>[center+x,y])]
 $('cutDiagram').innerHTML='<path fill="#ff955e" stroke="#863910" stroke-width="1.3" vector-effect="non-scaling-stroke" d="M0 0 L'+outline.map(p=>p.join(' ')).join(' L')+' H'+L+' V'+H+' H0 Z"/>'
 $('cutCaption').textContent='Tray '+(selected+1)+' · Side view · '+width+' × '+depth+' mm · R'+radius
}
$('trayRounding').onchange=()=>{const r=state.trays[selected];if(!r)return;
 for(const k of [...radiusKeys,'bottomEnabled']){if($('trayRounding').checked)r[k]=state[k];else delete r[k];}update();};
for(const k of radiusKeys)$('tray-'+k).onchange=()=>{const r=state.trays[selected];if(!r)return;r[k]=Number($('tray-'+k).value);update();};
$('tray-bottomEnabled').onchange=()=>{const r=state.trays[selected];if(!r)return;r.bottomEnabled=$('tray-bottomEnabled').checked;update();};
$('fitGap').onclick=()=>{const trays=GridlessEditor.fitGap(state.trays,state.trayGap);
 if(!trays){toast('Some trays cannot fit this gap without moving.');return;}
 state.trays=trays;update();toast('Tray sizes adjusted. Positions kept.');
};
 $('trayList').onclick=e=>{let b=e.target.closest('[data-select]');if(b){selected=Number(b.dataset.select);update(false);}};
 $('layout').onpointerdown=e=>{if(state.mode==='bento'){const el=e.target.closest('[data-divider-action]'),group=e.target.closest('[data-divider]');if(!el||!group)return;ensureDividers();selectedDivider=Number(group.dataset.divider);drag={kind:'divider',id:e.pointerId,action:el.dataset.dividerAction,start:point(e),old:{...state.dividers[selectedDivider]}};}else{let el=e.target.closest('[data-action]'),group=e.target.closest('[data-tray]');if(!el||!group)return;selected=Number(group.dataset.tray);const edge=el.dataset.action,now=Date.now();if(['n','s','e','w'].includes(edge)){if(lastEdgeClick&&lastEdgeClick.index===selected&&lastEdgeClick.edge===edge&&now-lastEdgeClick.time<450&&Math.hypot(e.clientX-lastEdgeClick.x,e.clientY-lastEdgeClick.y)<5){lastEdgeClick=null;drag=null;state.trays[selected]=GridlessEditor.expand(state.trays[selected],edge,state.trays.filter((_,i)=>i!==selected),state.width-2*state.clearance,state.depth-2*state.clearance,state.trayGap);update();return;}lastEdgeClick={index:selected,edge,time:now,x:e.clientX,y:e.clientY};}else lastEdgeClick=null;drag={kind:'tray',initial:state.trays.slice(),id:e.pointerId,action:el.dataset.action,start:point(e),old:{...state.trays[selected]}};}$('layout').setPointerCapture(e.pointerId);update(false);};
 $('layout').onpointermove=e=>{if(!drag)return;const p=point(e),dx=p.x-drag.start.x,dy=p.y-drag.start.y,W=state.width-2*state.clearance,D=state.depth-2*state.clearance;if(Math.abs(dx)+Math.abs(dy)>1)lastEdgeClick=null;if(drag.kind==='divider')state.dividers[selectedDivider]=GridlessEditor.dividerTransform(drag.old,drag.action,dx,dy,W,D,state.wall);else if(window.GridlessStudio){const result=window.GridlessStudio.resize(drag.initial,selected,drag.action,dx,dy,W,D,state.trayGap,state.smart!==false,e.altKey);state.trays=result.trays;guides=result.guides;}else{const result=GridlessEditor.transform(drag.old,drag.action,dx,dy,state.trays.filter((_,i)=>i!==selected),W,D,e.altKey?0:6,state.trayGap);state.trays[selected]=result.rect;guides=result.guides;}update();};
 $('layout').onpointerup=$('layout').onpointercancel=()=>{drag=null;guides=[];drawLayout();};
 $('layout').ondblclick=e=>{if(state.mode!=='individual')return;const el=e.target.closest('[data-action]'),group=e.target.closest('[data-tray]');if(!el||!group||!['n','s','e','w'].includes(el.dataset.action))return;selected=Number(group.dataset.tray);state.trays[selected]=GridlessEditor.expand(state.trays[selected],el.dataset.action,state.trays.filter((_,i)=>i!==selected),state.width-2*state.clearance,state.depth-2*state.clearance,state.trayGap);update();};
 $('th').onchange=()=>{const h=Number($('th').value),max=Math.min(state.drawerHeight,state.bedZ);if(!Number.isFinite(h)||h<=state.base+2){toast('Height must exceed the base by more than 2 mm.');drawTrayEditor();return;}state.trays[selected].height=Math.min(h,max);if(h>max)toast('Tray height limited to '+max+' mm.');update();};
 $('example').onclick=()=>{state=structuredClone(defaults);selected=0;sync();setView('2d');update();toast('805 × 429 × 80 mm example loaded.');};
 $('addTray').onclick=()=>{if(state.trays.length>=50){toast('Maximum 50 trays.');return;}let W=state.width-2*state.clearance,D=state.depth-2*state.clearance;for(let size of [100,60,30])for(let y=0;y<=D-size;y+=2)for(let x=0;x<=W-size;x+=2){let r={x,y,w:size,d:size};if(validTray(r,-1)){state.trays.push(r);selected=state.trays.length-1;update();return;}}toast('No free space. Resize or remove an existing tray first.');};
 $('remove').onclick=()=>{state.trays.splice(selected,1);selected=Math.min(selected,state.trays.length-1);update();};
 $('showCuts').onchange=()=>{drawLayout();if(view==='3d')render3d();};
 function setView(v){if(v==='2d'){$('piece').value='0';formats()}view=v;$('layout').style.display=v==='2d'?'':'none';$('preview').hidden=v!=='3d';$('view2d').classList.toggle('active',v==='2d');$('view3d').classList.toggle('active',v==='3d');$('hint').textContent=v==='2d'?'Drag freely • Double-click an edge to expand • Alt disables snap':'Drag a handle to edit · Drag background to orbit · Scroll to zoom';window.studioUI?.clear();if(v==='3d')buildPreview();}
 $('view2d').onclick=()=>setView('2d');$('view3d').onclick=()=>setView('3d');$('resetView').onclick=()=>{Object.assign(orbit,camera());if(view==='3d')render3d();else drawLayout();};
 async function getParts(){if(parts)return parts;const id=buildSerial,snapshot=structuredClone(state);$('busy').hidden=false;await new Promise(r=>setTimeout(r,40));try{const generated=await G.generateAsync(snapshot);if(id===buildSerial)parts=generated;return generated;}finally{$('busy').hidden=true;}}
 async function buildPreview(){try{await getParts();render3d();}catch(e){toast(e.message);}}
// Orthographic software rasterizer. Depth is resolved per sample, including intersecting walls.
function paint(canvas,meshes,s,cam,detail,focus,showCuts,fast=false){
 const box=canvas.getBoundingClientRect()
 if(!box.width||!box.height||!meshes.length)return
 const ratio=Math.min(fast?1.25:2,Math.sqrt((fast?560000:2000000)/(box.width*box.height)))
 const W=canvas.width=Math.round(box.width*ratio),H=canvas.height=Math.round(box.height*ratio)
 const ctx=canvas.getContext('2d'),frame=ctx.createImageData(W,H),pixels=frame.data
 const hits=canvas===$('preview')&&s===state?new Uint16Array(W*H):null;const depth=new Float32Array(W*H).fill(-Infinity)
 const layout=G.layout(s),r=layout[focus]||layout[0]
 if(!r)return
 const angle=cam.yaw,co=Math.cos(angle),si=Math.sin(angle),sp=Math.sin(cam.pitch),cp=Math.cos(cam.pitch)
 const project=([x,y,z])=>[x*co-y*si,(x*si+y*co)*sp-z*cp,(x*si+y*co)*cp+z*sp]
 const model=meshes.filter(p=>!cam.solo||p.tray===focus)
 const span=G.rounding(s,r).corner,high=G.trayHeight(s,r)
 // Orbit around the physical bounding box, independent of camera angle.
 const objects=cam.solo?[r]:layout
 const x0=Math.min(...objects.map(t=>t.x)),x1=Math.max(...objects.map(t=>t.x+t.w))
 const y0=Math.min(...objects.map(t=>t.y)),y1=Math.max(...objects.map(t=>t.y+t.d))
 const heightMax=Math.max(...objects.map(t=>G.trayHeight(s,t)))
 const diameter=Math.hypot(x1-x0,y1-y0,heightMax)
 const faces=[]
 for(const part of model){
 const tray=layout[part.tray];if(!tray)continue
 const [ox,oy,oz]=part.offset
 for(const f of part.polygons){
 const pp=f.v.map(([x,y,z])=>{
 const pt=project([x+ox,y+oy,z+oz])

 return pt
 })
 const [nx,ny,nz]=project(f.n)
 const light=Math.max(0,-.42*nx-.74*ny+.48*nz)
 const intensity=.57+.16*f.n[2]+.31*light+.08*Math.max(0,nz)+.10*nx
 let shadeColor=part.shade
 if(cam.joint&&s.snapLock&&f.v.every(([x,y,z])=>{
  const u=x+part.offset[0]-(part.shade==='#ff8039'?-1:1)*(cam.gap/2)-34
  const v=Math.min(y+oy-13,55-y-oy)-s.wall
  return u>=2.30&&u<=3.70&&v>=-.33&&v<=s.tolerance+.11&&z>0&&z<22
 }))shadeColor=part.shade==='#ff8039'?'#ffdf67':'#9b6040'
 for(let k=1;k<pp.length-1;k++)faces.push([pp[0],pp[k],pp[k+1],intensity,tray,shadeColor])
 }
 }
 const center=cam.pivot?project(cam.pivot):detail?project([r.x+cam.side/2,r.y+cam.side/2,cam.mid]):project([(x0+x1)/2,(y0+y1)/2,heightMax/2])
 // Fit the initial view once. Only explicit preset and fit actions reframe it.
 const fullW=x1-x0,fullD=y1-y0
 const baseAngle=cam.fitYaw??.35,basePitch=cam.fitPitch??.93
 const widthAtFit=fullW*Math.abs(Math.cos(baseAngle))+fullD*Math.abs(Math.sin(baseAngle))
 const heightAtFit=(fullD*Math.abs(Math.cos(baseAngle))+fullW*Math.abs(Math.sin(baseAngle)))*Math.sin(basePitch)+heightMax*Math.cos(basePitch)
 const fitScale=Math.min(.94*W/widthAtFit,Math.max(H*.6,H-106*ratio)/heightAtFit)
 const scale=cam.zoom*(cam.joint?Math.min(W/100,H/76):detail?Math.min(W*.90/(cam.side*1.42),H*.83/cam.extent):cam.allAngles?Math.min(.95*W,H-105*ratio)/diameter:fitScale)
 const X=W*(.5+cam.panX)-center[0]*scale,Y=H*(.5+cam.panY)-center[1]*scale-(detail?0:8*ratio)
 for(const [a,b,c,light,t,shadeColor] of faces){
 const x0=a[0]*scale+X,y0=a[1]*scale+Y,x1=b[0]*scale+X,y1=b[1]*scale+Y,x2=c[0]*scale+X,y2=c[1]*scale+Y
 const xMin=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),xMax=Math.min(W-1,Math.floor(Math.max(x0,x1,x2)))
 const yMin=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),yMax=Math.min(H-1,Math.floor(Math.max(y0,y1,y2)))
 const det=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2)
 if(xMin>xMax||yMin>yMax||Math.abs(det)<1e-8)continue
 const ax=(y1-y2)/det,ay=(x2-x1)/det,bx=(y2-y0)/det,by=(x0-x2)/det
 const height=G.trayHeight(s,t)
 const tint=shadeColor || (cam.color?colors[t.index%colors.length]:'#f9f8f4')
 const [red,green,blue]=[1,3,5].map(i=>parseInt(tint.slice(i,i+2),16))
 for(let y=yMin;y<=yMax;y++){
 let u=(xMin-x2)*ax+(y-y2)*ay,v=(xMin-x2)*bx+(y-y2)*by
 for(let x=xMin;x<=xMax;x++,u+=ax,v+=bx){
 if(u<-.000001||v<-.000001||u+v>1.000001)continue
 const i=y*W+x,d=u*a[2]+v*b[2]+(1-u-v)*c[2]
 if(d<depth[i])continue
 depth[i]=d;if(hits)hits[i]=t.index+1
 const dx=(x-X)/scale,dy=(y-Y)/scale,l=dy*sp+d*cp
 const px=co*dx+si*l-t.x,py=-si*dx+co*l-t.y,z=-dy*cp+d*sp
 const edge=Math.max(0,Math.min(px,t.w-px,py,t.d-py)-s.wall)
 const floor=Math.max(0,z-s.base)
 const ao=(.19/(1+edge/4)+.1/(1+edge/19))/(1+floor/4)
 const shade=light*(1-ao)*(.91+.09*z/height)+(z>height-.8?.10:0)
 const seam=showCuts&&((t.nx>1&&Math.abs(px-t.w*Math.round(px*t.nx/t.w)/t.nx)<.75/scale&&px>2&&px<t.w-2)||(t.ny>1&&Math.abs(py-t.d*Math.round(py*t.ny/t.d)/t.ny)<.75/scale&&py>2&&py<t.d-2))
 pixels[i*4]=seam?193:red*shade;pixels[i*4+1]=seam?85:green*shade;pixels[i*4+2]=seam?36:blue*shade;pixels[i*4+3]=255
 }
 }
 }
 ctx.putImageData(frame,0,0)
 if(hits)window.studioUI?.handles({project,X,Y,scale,W,H,co,si,sp,cp,hits,box})
}
function camera(detail=false){return {yaw:detail?.59:.35,pitch:detail?.69:.93,zoom:1,panX:0,panY:0,fitYaw:null,fitPitch:null,allAngles:false,solo:detail,color:true}}
const macro=camera(true)
let lastProfile,cornerSample
function renderCorner(fast=false){
 const focus=state.mode==='bento'?0:Math.max(0,selected)
 const r=G.layout(state)[focus],el=$('corner')
 if(!r||r.w<20||r.d<20||!Number.isFinite(state.wall)){el.hidden=true;$('readout').textContent='Select a tray';return}
 el.hidden=false
 const opt=G.rounding(state,r),h=G.trayHeight(state,r)
 const key=JSON.stringify([r.w,r.d,h,state.wall,state.base,state.lip,opt])
 if(key!==lastProfile){
 // Keep the actual radii and thicknesses. Shorten only the straight wall for the detail sample.
 const side=Math.min(r.w,r.d,Math.max(23,opt.corner+12,opt.bottom+12,state.wall*3+8))
 const height=Math.min(h,Math.max(side*.55,opt.bottom+opt.rim+3,state.base+opt.rim+3))
 const source=G.roundedBlank(r.w,r.d,height,state.wall,state.base,state.lip,opt)
 const polygons=G.intersection(source,G.box(-1,-1,-1,side+1.001,side+1.001,height+2))
 cornerSample={polygons,side,mid:height/2,extent:Math.hypot(side*1.414,height)*.90}
 lastProfile=key
 }
 const {polygons,side,mid,extent}=cornerSample
 Object.assign(macro,{side,mid,extent})
 $('readout').textContent=(state.mode==='bento'?'Bento':'Tray '+(focus+1))+' · Corner sample · Drag to rotate'
 paint(el,[{polygons,offset:[r.x,r.y,0],tray:focus}],state,macro,true,focus,false,fast)
}

function printerUI(){
 state.lip=Math.min(state.lip,state.wall/2);$("lip").value=state.lip;
 $('wall').value=$('thick').value=$('wallSlide').value=state.wall
 $('radius').value=$('cornerRadius').value=state.cornerRadius
 $('radiusSlide').max=Math.max(35,state.cornerRadius)
 $('radiusSlide').value=state.cornerRadius
 for(const [key,id,max] of [['rimRadius','rimSlide',Math.max(.1,Math.floor(state.wall*5+.0001)/10)],['bottomRadius','bottomSlide',250]]){
 state[key]=Math.max(0,Math.min(max,state[key]))
 $(key).max=max
 $(id).max=key==='rimRadius'?max:Math.min(250,Math.max(25,state[key],Math.floor(state.height/2)))
 $(key).value=$(id).value=state[key]
 $(key).disabled=$(id).disabled=key==='bottomRadius'&&!state.bottomEnabled
 }

 const name=Object.hasOwn(presets,state.printer)?state.printer:'custom'
 $('machine').value=name
 for(const k of ['bedX','bedY','bedZ'])$(k).disabled=name!=='custom'
 if(!state.wallTabs)state.snapLock=false
 $('snapLock').checked=!!state.snapLock
 $('snapLock').disabled=!state.wallTabs
 $('snapHelp').textContent=!state.wallTabs?'Enable wall tabs to use snap lock.':state.snapLock?'One vertical ridge per tab fits into a groove in the adjoining wall. Test a joint first.':'Optional vertical ridge and groove for split trays.'
}
$('machine').onchange=()=>{
 const name=state.printer=$('machine').value
 if(name!=='custom')[state.bedX,state.bedY,state.bedZ]=presets[name]
 sync();update()
}
$('snapLock').onchange=()=>{state.snapLock=state.wallTabs&&$('snapLock').checked;update()}
function updatePieces(errors,reset){
 if(reset){
 const list=errors.length?[]:G.layout(state)
 let html='<option value="0">Show all pieces</option><option value="separate">Separate pieces · 3D</option>',n=0
 for(const r of list)for(let y=0;y<(r.stack?2:r.ny);y++)for(let x=0;x<r.nx;x++){
  n++
  html+='<option value="'+n+'">Piece '+n+' · '+(state.mode==='bento'?'Bento':'Tray '+(r.index+1))+(r.stack?(y?' · upper':' · lower'):'')+(r.turn?' · rotated':'')+'</option>'
 }
 $('piece').innerHTML=html;$('piece').value='0'
 $('piecesBar').hidden=n<2&&!list.some(r=>r.turn)
 $('pieceNote').textContent=list.filter(r=>r.nx*r.ny>1||r.turn||r.stack).map(r=>r.stack?'Tray '+(r.index+1)+' · 2 levels':(state.mode==='bento'?'Bento':'Tray '+(r.index+1))+(r.nx*r.ny>1?' splits into ':' · ')+(r.nx*r.ny)+' piece'+(r.nx*r.ny>1?'s':'')+(r.turn?' (rotated)':'')).join('   /   ')
 if(errors.length&&view==='3d')setView('2d')
 }
 formats()
}
function formats(){
 const one=Number($('piece').value)>0
 const opts=$('format').options
 if(!opts)return
 opts[0].textContent=one?'STL · single piece':'STL files · ZIP'
 opts[1].textContent=one?'3MF · single piece':'3MF · separate pieces'
 if(opts[3])opts[3].disabled=one;if(one&&$('format').value==='plates')$('format').value='3mf';opts[2].disabled=one
 if(one&&$('format').value==='assembly')$('format').value='3mf'
}
$('piece').onchange=()=>{formats();Object.assign(orbit,camera());setView('3d')}
function render3d(fast=false){
 if(!parts||view!=='3d')return
 const pick=Number($('piece').value)
 if(pick>0&&parts[pick-1]){
 const p=G.printPart(parts[pick-1]),[w,d,height]=p.size
 const single={...state,mode:'individual',height,trays:[{x:0,y:0,w,d,height}]}
 paint($('preview'),[{...p,tray:0,offset:[0,0,0]}],single,orbit,false,0,false,fast)
 }else if($('piece').value==='separate'){
 const layout=G.layout(state),gap=24
 let maxW=0,maxD=0,rows=[],offset=0
 for(const r of layout){
 rows.push(offset);offset+=(r.stack?2*r.d+2*gap:r.d+r.ny*gap)
 maxW=Math.max(maxW,r.w+(r.nx-1)*gap)
 }
 const expanded=parts.map(p=>{
 const r=layout[p.tray],origin=p.offset
 return {...p,offset:[origin[0]-r.x+p.ix*gap,origin[1]-r.y+rows[p.tray]+p.iy*gap+(r.stack&&origin[2]>0?r.d+gap:0),r.stack?0:origin[2]],tray:0}
 })
 const height=Math.max(...layout.map(r=>G.trayHeight(state,r)))
 const spread={...state,mode:'individual',trays:[{x:0,y:0,w:maxW,d:offset-gap,height}]}
 paint($('preview'),expanded,spread,orbit,false,0,false,fast)
 }else paint($('preview'),parts,state,orbit,false,0,$('showCuts').checked,fast)
}
function bindOrbit(id,cam,draw){
 const el=$(id),touches=new Map()
 let done,queued=0
 function request(){
 if(!queued)queued=requestAnimationFrame(()=>{queued=0;draw(true)})
 }
 function finish(){
 if(queued)cancelAnimationFrame(queued)
 queued=0;clearTimeout(done);draw()
 }
 el.onpointerdown=e=>{
 el.setPointerCapture(e.pointerId)
 touches.set(e.pointerId,[e.clientX,e.clientY])
 }
 el.onpointermove=e=>{
 const p=touches.get(e.pointerId)
 if(!p)return
 const dx=e.clientX-p[0],dy=e.clientY-p[1],bounds=el.getBoundingClientRect()
 if(touches.size===2){
 const q=[...touches.entries()].find(([key])=>key!==e.pointerId)[1]
 const a=Math.hypot(p[0]-q[0],p[1]-q[1]),b=Math.hypot(e.clientX-q[0],e.clientY-q[1])
 if(a>3)cam.zoom=Math.max(.45,Math.min(6,cam.zoom*b/a))
 cam.panX+=dx/(2*bounds.width);cam.panY+=dy/(2*bounds.height)
 }else if(e.shiftKey||e.buttons===4){
 cam.panX+=dx/bounds.width;cam.panY+=dy/bounds.height
 }else{
 cam.yaw+=dx*.006;cam.pitch=Math.max(.025,Math.min(Math.PI/2,cam.pitch+dy*.006))
 }
 touches.set(e.pointerId,[e.clientX,e.clientY]);request()
 }
 el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{if(touches.delete(e.pointerId)&&!touches.size)finish()}
 el.addEventListener('wheel',e=>{e.preventDefault();cam.zoom=Math.max(.45,Math.min(6,cam.zoom*Math.exp(-e.deltaY*.0015)));request();clearTimeout(done);done=setTimeout(finish,140)},{passive:false})
 el.ondblclick=()=>{Object.assign(cam,camera());finish()}
}
bindOrbit('preview',orbit,render3d)
window.addEventListener('resize',()=>render3d())

 function download(name,data,type){let a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type}));a.href=url;a.download=name;a.click();window.gridEvent?.("design_export",{file_format:name.split(".").pop()});setTimeout(()=>URL.revokeObjectURL(url),10000);}
 $('save').onclick=()=>{download('gridless-project.json',JSON.stringify(state,null,2),'application/json');toast('Project saved.');};$('load').onclick=()=>$('file').click();$('file').onchange=async()=>{try{const f=$('file').files[0];if(!f)return;if(f.size>6000000)throw Error('Project file is too large.');const next=hydrate(JSON.parse(await f.text()));state=next;selected=0;sync();update();toast('Project opened.');}catch(e){toast(e.message);}$('file').value='';};
 $('export').onclick=async()=>{try{$('export').disabled=true;const pick=Number($('piece').value)||0,snapshot=structuredClone(state),format=$('format').value,stamp=new Date().toISOString().replace(/[:.]/g,'-');await new Promise(r=>setTimeout(r,0));const generated=await G.generateAsync(snapshot),ps=pick?[generated[pick-1]]:generated;
if(format==='plates'&&window.GridlessStudio){window.studioUI.plates(ps,snapshot);return}
if(!ps[0])throw Error('Choose a valid piece.');
if(pick&&format==='zip'){download('gridless-piece-'+pick+'-'+ps[0].name+'.stl',G.stl(ps[0]),'model/stl');toast('Piece '+pick+' exported.');return;}if(format==='zip'){const readme=`Gridless by Kakareco Lab\nAll dimensions are in millimetres. Print flat, open side up.\nDovetails assemble vertically, through the base. Fit has not been physically tested; print a joint sample first.\nPrint volume: ${snapshot.bedX} x ${snapshot.bedY} x ${snapshot.bedZ}\nWall ${snapshot.wall}; base ${snapshot.base}; joint clearance ${snapshot.tolerance}\n\nPieces:\n${ps.map(p=>`Piece ${p.number} · ${p.name}: ${G.printPart(p).size.map(n=>n.toFixed(2)).join(' x ')} mm; assembly position ${p.offset.map(n=>n.toFixed(2)).join(', ')}`).join('\n')}`;download('gridless-'+stamp+'-print-parts.zip',G.zip([...ps.map(p=>[p.name+'.stl',G.stl(p)]),['assembly.txt',readme],['project.json',JSON.stringify(snapshot,null,2)]]),'application/zip');}else download('gridless-'+stamp+(pick?'-piece-'+pick+'.3mf':format==='assembly'?'-assembled.3mf':'-parts.3mf'),G.threeMF(ps,format==='assembly'&&!pick,snapshot),'model/3mf');toast(ps.length===1?'One piece exported.':ps.length+' pieces exported.');}catch(e){toast(e.message);}finally{$('export').disabled=!!G.validate(state).length;}};

function ensureDividers(){if(!Array.isArray(state.dividers))state.dividers=G.dividers(state).map(d=>({...d}));}
function drawDividerEditor(){const ds=G.dividers(state);$('dividerList').innerHTML=ds.map((d,i)=>`<button data-divider-select="${i}" class="tray-card ${i===selectedDivider?'active':''}">Divider ${i+1} · ${d.axis==='v'?'vertical':'horizontal'} · ${d.length} mm</button>`).join('');const d=ds[selectedDivider];for(const [id,k] of [['dx','x'],['dy','y'],['dl','length']]){$(id).disabled=!d;$(id).value=d?d[k]:'';}$('removeDivider').disabled=!d;}
$('dividerList').onclick=e=>{const b=e.target.closest('[data-divider-select]');if(b){selectedDivider=Number(b.dataset.dividerSelect);update(false);}};
for(const [id,k] of [['dx','x'],['dy','y'],['dl','length']])$(id).onchange=()=>{ensureDividers();const n=Number($(id).value);if(!Number.isFinite(n)||(k==='length'&&n<10)){drawDividerEditor();return;}state.dividers[selectedDivider][k]=n;update();};
for(const [id,axis] of [['addVertical','v'],['addHorizontal','h']])$(id).onclick=()=>{ensureDividers();if(state.dividers.length>=40){toast('Maximum 40 dividers.');return;}const W=state.width-2*state.clearance,D=state.depth-2*state.clearance;state.dividers.push({axis,x:axis==='v'?W/2:state.wall,y:axis==='v'?state.wall:D/2,length:(axis==='v'?D:W)-2*state.wall});selectedDivider=state.dividers.length-1;update();};
$('removeDivider').onclick=()=>{ensureDividers();state.dividers.splice(selectedDivider,1);selectedDivider=Math.max(0,selectedDivider-1);update();};
$('applyGrid').onclick=()=>{delete state.dividers;ensureDividers();selectedDivider=0;update();toast('Rows and columns applied. Dividers can now be edited.');};

for(const [id,key] of [['rimSlide','rimRadius'],['bottomSlide','bottomRadius']]){
 $(id).oninput=()=>{
 if($(id).disabled)return
 state[key]=Number($(id).value)
 update()
 }
}
for(const [id,key] of [['thick','wall'],['wallSlide','wall'],['radius','cornerRadius'],['radiusSlide','cornerRadius']]){
 $(id)[id.endsWith('Slide')?'oninput':'onchange']=()=>{
 const n=Number($(id).value)
 if(n>=(key==='wall'?1:0)&&n<=(key==='wall'?6:250))state[key]=n
 update()
 }
}

bindOrbit("corner",macro,renderCorner);$("corner").ondblclick=()=>{Object.assign(macro,camera(true));renderCorner()};window.addEventListener("resize",()=>renderCorner());
// Generate a small split sample with the export engine, independent of drawer size.
const jointView={...camera(),yaw:-.27,pitch:1.07,side:68,mid:11,extent:68,joint:true}
let sampleKey='',sampleParts=[],sampleState,tabDetail=false,assembled=false,sampleTimer
function drawJoint(fast=false){
 const canvas=$('jointPreview')
 if(!sampleParts.length||!canvas.getContext)return
 const gap=assembled?0:Math.max(8,sampleState.joints?sampleState.jointDepth+4:0)
 jointView.gap=gap; jointView.pivot=tabDetail?[37,55-sampleState.wall,11]:null
 const meshes=sampleParts.map((part,i)=>({...part,offset:[part.offset[0]+(i?gap:-gap)/2,part.offset[1]+13,0],shade:i?'#fff1d7':'#ff8039'}))
 paint(canvas,meshes,sampleState,jointView,true,0,false,fast)
}
function resetJoint(){
 tabDetail=false;$('tabDetail').setAttribute('aria-pressed','false');$('tabDetail').classList.remove('active')
 Object.assign(jointView,{yaw:-.27,pitch:1.07,zoom:1,panX:0,panY:0})
 drawJoint()
}
function syncJoint(){
 for(const key of ['base','jointWidth','jointDepth','tolerance']){
  const disabled=key==='tolerance'?!state.joints&&!state.wallTabs:key!=='base'&&!state.joints
  $(key).disabled=$(key+'Slide').disabled=disabled
  $(key+'Slide').value=$(key).value=state[key]
 }
 $('lipRow').hidden=state.rimRadius>0
 $('tabDetail').disabled=!state.wallTabs
 if(!state.wallTabs&&tabDetail)resetJoint()
 $('snapRow').hidden=!state.wallTabs
 if($('construction').hidden||!$('jointPreview').getContext)return
 const {wall,base,joints,wallTabs,snapLock,jointWidth,jointDepth,tolerance,lip,rimRadius}=state
 const model={wall,base,joints,wallTabs,snapLock,jointWidth,jointDepth,tolerance,lip,rimRadius,
  width:68,depth:42,clearance:0,height:22,bedMargin:0,bedX:55,bedY:55,bedZ:55,
  cornerRadius:2,bottomEnabled:false,bottomRadius:0,mode:'individual',trays:[{x:0,y:0,w:68,d:42}]}
 const key=JSON.stringify(model)
 if(key===sampleKey){if(sampleParts.length&&$('jointPreview').width===0)drawJoint();return}
 sampleKey=key
 clearTimeout(sampleTimer)
 sampleTimer=setTimeout(async()=>{
  try{
   const meshes=await G.generateAsync(model)
   if(key!==sampleKey)return
   sampleState=model;sampleParts=meshes
   $('jointNote').textContent='Sample seam · Drag to rotate · Scroll to zoom'
   drawJoint()
  }catch(e){
   if(key!==sampleKey)return
   sampleParts=[];$('jointPreview').width=1
   $('jointNote').textContent=e.message
  }
 },65)
}
for(const k of ['base','jointWidth','jointDepth','tolerance']){
 $(k+'Slide').oninput=()=>{if(!$(k+'Slide').disabled){state[k]=Number($(k+'Slide').value);update()}}
}
for(const id of ['apart','joined'])$(id).onclick=()=>{
 assembled=id==='joined'
 for(const button of ['apart','joined']){
  $(button).classList.toggle('active',button===id)
  $(button).setAttribute('aria-pressed',String(button===id))
 }
 drawJoint()
}
$('tabDetail').onclick=()=>{
 if(tabDetail){resetJoint();return}
 tabDetail=true
 $('tabDetail').setAttribute('aria-pressed','true')
 $('tabDetail').classList.add('active')
 Object.assign(jointView,{yaw:.4,pitch:.52,zoom:2.5,panX:0,panY:0})
 drawJoint()
}
bindOrbit('jointPreview',jointView,drawJoint)
$('jointReset').onclick=$('jointPreview').ondblclick=resetJoint
window.addEventListener('resize',()=>drawJoint())

sync();update();
