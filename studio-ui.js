'use strict'
;(()=>{
const S=window.GridlessStudio,dialog=$('studioDialog'),current=()=>state.trays[selected]
let backup=null,projection=null,gesture=null,bitmap=null,contour=null
function panel(id,title){
 for(const p of ['catalog','library','photo','styling','packing'])$(p).hidden=p!==id
 $('panelTitle').textContent=title
 $('studioError').textContent=''
 dialog.showModal()
}
$('dismiss').onclick=()=>dialog.close()
function refresh(errors){
 const r=current()
 $('smart').checked=state.smart!==false
 $('smart').disabled=state.mode!=='individual'
 $('plates').disabled=!!errors.length
 $('modules').hidden=state.mode!=='individual'
 $('tools').hidden=!r||state.mode!=='individual'
 if(state.mode==='individual')$('modeHelp').textContent=$('smart').checked?'Drag a shared edge to resize adjacent trays. Hold Alt for free resizing.':'Drag trays or their edges. Hold Alt to disable snapping.'
 if(!r)return
 $('stack').checked=!!r.stack
 $('featureStatus').textContent='Tray '+(selected+1)+[r.stack?'2 levels · total '+G.trayHeight(state,r)+' mm · square bases':'',r.insert?'Pocket '+r.insert.depth+' mm':'',r.mark?.text,r.pattern].filter(Boolean).map(v=>' · '+v).join('')
}
$('smart').onchange=()=>{state.smart=$('smart').checked;update(false);persist()}
function change(patch){
 const before=current(),next={...before,...patch}
 state.trays[selected]=next
 const errors=G.validate(state)
 if(errors.length&&Object.values(patch).some(Boolean)){
  state.trays[selected]=before
  if(dialog.open)$('studioError').textContent=errors[0];else toast(errors[0])
  refresh(G.validate(state))
  return
 }
 dialog.close();update()
 if(!errors.length&&view!=='3d')setView('3d')
}
$('stack').onchange=()=>change({stack:$('stack').checked})
let choice,turned
const filter=$('category'),grid=$('moduleGrid'),mw=$('moduleW'),md=$('moduleD')
for(const name of new Set(['All modules',...S.modulesList.map(m=>m.category)]))filter.add(new Option(name,name))
function dimensions(){
 $('studioError').textContent=''
 const n=turned?choice.rows:choice.cols,m=turned?choice.cols:choice.rows
 const size=(input,count)=>((input.valueAsNumber+state.trayGap)/count-state.trayGap).toFixed(1)
 $('moduleInfo').textContent=n*m+' tray'+(n*m===1?'':'s')+' · '+size(mw,n)+' × '+size(md,m)+' mm each · '+state.height+' mm high'
}
mw.oninput=md.oninput=dimensions
function showModules(){
 grid.replaceChildren()
 for(const [i,item] of S.modulesList.entries()){
  if(filter.selectedIndex&&item.category!==filter.value)continue
  const btn=document.createElement('button'),{w,d,cols,rows}=item
  let drawing=''
  for(let j=0;j<rows;j++)for(let k=0;k<cols;k++)drawing+='<rect rx="5" x="'+k*w/cols+'" y="'+j*d/rows+'" width="'+(w/cols-3)+'" height="'+(d/rows-3)+'" fill="'+colors[Math.floor(i/5)]+'" stroke="#35393d" stroke-width="2"/>'
  btn.innerHTML='<svg aria-hidden="true" viewBox="-2 -2 '+(w+4)+' '+(d+4)+'">'+drawing+'</svg>'+item.name+'<small>'+w+' × '+d+' mm</small>'
  btn.onclick=()=>{
   choice=item;turned=false;mw.value=w;md.value=d
   for(const b of grid.children)b.setAttribute('aria-pressed',String(b===btn))
   $('moduleName').textContent=item.name
   dimensions()
  }
  grid.append(btn)
 }
 grid.scrollTop=0;grid.firstChild.click()
}
filter.onchange=showModules
$('modules').onclick=()=>{
 panel('catalog','Module library')
 const r=current()
 $('fitModule').hidden=$('replaceModule').hidden=!r
 $('fitModule').textContent='Use tray '+(selected+1)+' size'
 $('replaceModule').textContent='Replace tray '+(selected+1)
 $('restoreModule').hidden=!backup
 showModules()
}
$('rotateModule').onclick=()=>{turned=!turned;[mw.value,md.value]=[md.value,mw.value];dimensions()}
$('fitModule').onclick=()=>{mw.value=current().w;md.value=current().d;dimensions()}
function placeModule(replace){
 try{
  const w=mw.valueAsNumber,d=md.valueAsNumber
  if(![w,d].every(v=>Number.isFinite(v)&&v>=20))throw Error('Enter two dimensions of at least 20 mm.')
  const result=S.addModule(state,{...choice,w:turned?d:w,d:turned?w:d},turned,replace?selected:-1)
  const next={...state,trays:result.trays},errors=G.validate(next)
  if(errors.length)throw Error(errors[0])
  backup=structuredClone(state);state=next;selected=result.index;dialog.close();update()
  toast(choice.name+' added. Undo in Modules.')
 }catch(e){$('studioError').textContent=e.message}
}
$('addModule').onclick=()=>placeModule(false)
$('replaceModule').onclick=()=>placeModule(true)
$('restoreModule').onclick=()=>$('undoLayout').click()
$('templates').onclick=()=>{
 panel('library','Layouts for your drawer')
 $('undoLayout').disabled=!backup
 $('options').replaceChildren()
 for(const [key,title] of Object.entries({kitchen:'Kitchen',office:'Office',workshop:'Workshop',bathroom:'Bathroom'})){
  const trays=S.template(state,key),W=state.width-2*state.clearance,D=state.depth-2*state.clearance
  const btn=document.createElement('button')
  btn.innerHTML='<svg viewBox="0 0 240 114" aria-hidden="true">'+trays.map((r,i)=>'<rect x="'+(r.x/W*240)+'" y="'+(r.y/D*114)+'" width="'+Math.max(0,r.w/W*240-2)+'" height="'+Math.max(0,r.d/D*114-2)+'" rx="3" fill="'+colors[i%6]+'"/>').join('')+'</svg>'+title+' · '+trays.length+' trays'
  btn.onclick=()=>{
   const next={...state,mode:'individual',trays}
   const errors=G.validate(next)
   if(errors.length){$('studioError').textContent=errors[0];return}
   backup=structuredClone(state);state=next;selected=0;sync();update();dialog.close()
  }
  $('options').append(btn)
 }
}
$('undoLayout').onclick=()=>{state=backup;backup=null;selected=selectedDivider=0;sync();update();dialog.close()}
function imprint(){
 const canvas=$('imprint'),ctx=canvas.getContext('2d'),text=$('lettering').value.trim()
 ctx.clearRect(0,0,canvas.width,100)
 ctx.font='bold 72px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
 ctx.fillText(text,450,53,875)
 return ctx.getImageData(0,0,900,100).data
}
$('lettering').oninput=imprint
for(const symbol of ['★','♥','⚡','✚','◆','✂','⚒','✿']){
 const b=document.createElement('button');b.textContent=symbol
 b.onclick=()=>{$('lettering').value=($('lettering').value+symbol).slice(0,18);imprint()}
 $('icons').append(b)
}
$('styleTool').onclick=()=>{
 const r=current()
 panel('styling','Tray '+(selected+1)+' · Text & patterns')
 $('lettering').value=r.mark?.text||'';$('pattern').value=r.pattern||''
 $('relief').value=r.mark?.raised===false?'cut':'raised';imprint()
}
$('applyStyle').onclick=()=>{
 const text=$('lettering').value.trim()
 let mark
 if(text){
  const data=imprint(),mask=new Uint8Array(90000)
  for(let i=0;i<mask.length;i++)mask[i]=data[4*i+3]>127?1:0
  const paths=S.trace(mask,900,100).map(l=>l.map(([x,y])=>[x,100-y]))
  mark={text,paths,raised:$('relief').value==='raised'}
  try{S.read({mark})}catch{$('studioError').textContent='Try a shorter label or a different symbol.';return}
 }
 change({mark,pattern:$('pattern').value||undefined})
}
function calibrate(){
 const b=contour&&S.bounds([contour]),width=+$('known').value
 $('scaleNote').textContent=b&&width>0?'Object · '+width+' × '+(width*b.d/b.w).toFixed(1)+' mm before clearance.':''
}
function detect(){
 if(!bitmap)return
 const canvas=$('silhouette'),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height
 ctx.putImageData(bitmap,0,0)
 contour=null
 try{
  contour=S.outline(bitmap.data,w,h,+$('threshold').value,$('invert').checked)
  ctx.beginPath();for(const [x,y] of contour)ctx.lineTo(x,y)
  ctx.closePath();ctx.strokeStyle='#ff5815';ctx.lineWidth=2;ctx.fillStyle='#ff813f55';ctx.fill();ctx.stroke()
  $('studioError').textContent=''
 }catch(e){$('studioError').textContent=e.message}
 calibrate()
}
$('insertTool').onclick=()=>{
 const a=current().insert
 panel('photo','Tray '+(selected+1)+' · Photo to Insert')
 bitmap=null;contour=null;$('imageFile').value='';$('silhouette').hidden=true
 $('known').value=a?.width||'';$('pocketDepth').value=a?.depth||8;$('fit').value=a?.fit??.5
 $('notch').checked=!!a?.finger;$('removePhoto').disabled=!a
 if(a){
  contour=a.paths[0]
  const b=S.bounds([contour]),c=$('silhouette'),ctx=c.getContext('2d')
  c.width=Math.ceil(b.w)+6;c.height=Math.ceil(b.d)+6;c.hidden=false
  ctx.beginPath();for(const [x,y] of contour)ctx.lineTo(x-b.x+3,b.d-y+b.y+3)
  ctx.closePath();ctx.fillStyle='#ff8140';ctx.fill()
 }
 calibrate()
}
$('imageFile').onchange=async()=>{
 const file=$('imageFile').files[0];if(!file)return
 bitmap=contour=null
 try{
  const img=await createImageBitmap(file),scale=Math.min(1,640/Math.max(img.width,img.height))
  const c=$('silhouette'),ctx=c.getContext('2d')
  c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));c.hidden=false
  ctx.drawImage(img,0,0,c.width,c.height);img.close()
  bitmap=ctx.getImageData(0,0,c.width,c.height);detect()
 }catch{$('studioError').textContent='Choose a readable PNG or JPEG.'}
}
$('threshold').oninput=$('invert').onchange=detect
$('known').oninput=calibrate
$('removePhoto').onclick=()=>change({insert:undefined})
$('applyPhoto').onclick=()=>{
 if(!contour){$('studioError').textContent='Choose a photo with one clear outline.';return}
 const insert={paths:[bitmap?contour.map(([x,y])=>[x,bitmap.height-y]):contour],width:+$('known').value,depth:+$('pocketDepth').value,fit:+$('fit').value,finger:$('notch').checked}
 try{S.read({insert})}catch{$('studioError').textContent='Enter width 3–1500 mm, depth 1–100 mm and fit 0–5 mm.';return}
 change({insert})
}
function plates(ps,s){
 const plan=S.pack(ps,s)
 panel('packing','Auto plates')
 $('plateInfo').textContent=ps.length+' pieces · '+plan.length+' plates · '+s.bedX+' × '+s.bedY+' mm · 5 mm between pieces'
 $('beds').innerHTML=plan.map((a,i)=>'<figure><svg viewBox="0 0 '+s.bedX+' '+s.bedY+'">'+a.map(t=>'<rect x="'+t.x+'" y="'+(s.bedY-t.y-t.d)+'" width="'+t.w+'" height="'+t.d+'" rx="2" fill="'+colors[ps[t.i].tray%6]+'"/><text text-anchor="middle" x="'+(t.x+t.w/2)+'" y="'+(s.bedY-t.y-t.d/2+4)+'" font-size="12">'+(t.i+1)+'</text>').join('')+'</svg><figcaption>Plate '+(i+1)+' · '+a.length+' pc</figcaption></figure>').join('')
 $('saveBeds').onclick=()=>download('Gridless-plates.zip',S.plateFiles(G,ps,s,plan),'application/zip')
}
$('plates').onclick=async()=>{
 const snapshot=structuredClone(state),id=buildSerial
 try{const ps=await getParts();if(id===buildSerial)plates(ps,snapshot)}catch(e){toast(e.message)}
}
// Gizmos share the rasterizer's projection and depth-tested picking buffer.
const svg=$('gizmo')
function clear(){svg.toggleAttribute('hidden',true);projection=null;gesture=null;svg.replaceChildren()}
function handles(p){
 if(view!=='3d'||$('piece').value!=='0')return clear()
 projection=p;svg.toggleAttribute('hidden',false)
 drawHandles()
}
function drawHandles(){
 if(!projection)return
 const {project,X,Y,scale,W,H,box}=projection
 const at=(x,y,z)=>{
  const [a,b]=project([x,y,z])
  return [(a*scale+X)*box.width/W,(b*scale+Y)*box.height/H]
 }
 svg.setAttribute('viewBox','0 0 '+box.width+' '+box.height)
 let html=''
 function dot(pt,action,id,label){
  html+='<g data-grab="'+action+'" data-id="'+id+'" transform="translate('+pt.join(' ')+')"><title>'+label+'</title><circle r="12" fill="transparent"/><circle r="'+(action==='move'?8:6)+'" fill="'+(action==='move'?'#202124':'#ff6825')+'" stroke="white" stroke-width="2"/></g>'
 }
 if(state.mode==='individual'){
  const r=current();if(!r){svg.innerHTML='';return}
  const {x,y,w,d}=r,z=G.trayHeight(state,r)
  const pts=[[x,y],[x+w,y],[x+w,y+d],[x,y+d]].map(([a,b])=>at(a,b,z))
  html+='<polygon points="'+pts.map(p=>p.join(',')).join(' ')+'" stroke="#212328" stroke-dasharray="5 3" stroke-width="1.5" fill="none"/>'
  for(const [action,u,v] of [['w',0,.5],['e',1,.5],['n',.5,0],['s',.5,1],['move',.5,.5]])dot(at(x+w*u,y+d*v,z),action,selected,action==='move'?'Move tray':'Resize tray')
  const [a,b]=pts.reduce((l,r)=>l[1]<r[1]?l:r)
  html+='<path d="M'+a+' '+b+'v-23" stroke="#222"/><text x="'+(a+11)+'" y="'+(b-19)+'">H</text>'
  dot([a,b-23],'height',selected,'Change height')
  $('hint').textContent='Tray '+(selected+1)+' · '+[w,d,z].map(v=>+v.toFixed(2)).join(' × ')+' mm · Black moves · Orange resizes · H sets height'
 }else{
  G.dividers(state).forEach((d,i)=>{
   const end=[d.x+(d.axis==='h'?d.length:0),d.y+(d.axis==='v'?d.length:0)]
   dot(at((d.x+end[0])/2,(d.y+end[1])/2,state.height),'move',i,'Move divider')
   if(i===selectedDivider){dot(at(d.x,d.y,state.height),'start',i,'Resize start');dot(at(...end,state.height),'end',i,'Resize end')}
  })
  $('hint').textContent='Black moves a divider · Orange resizes its ends'
 }
 svg.innerHTML=html
}
$('preview').addEventListener('pointerdown',e=>{
 if(!projection||state.mode!=='individual'||e.shiftKey||e.button!==0)return
 const {box,hits,W,H}=projection,rect=$('preview').getBoundingClientRect()
 const id=hits[Math.floor((e.clientY-rect.top)*H/box.height)*W+Math.floor((e.clientX-rect.left)*W/box.width)]-1
 if(id>=0&&id!==selected){selected=id;drawTrayEditor();refresh([]);drawHandles()}
})
svg.onpointerdown=e=>{
 const target=e.target.closest('[data-grab]')
 if(!target||gesture||!projection)return
 if(state.mode==='bento'){ensureDividers();selectedDivider=+target.dataset.id}
 gesture={action:target.dataset.grab,x:e.clientX,y:e.clientY,id:e.pointerId,trays:state.trays.slice(),ds:state.dividers?.slice()}
 svg.setPointerCapture(e.pointerId);drawHandles();e.preventDefault()
}
svg.onpointermove=e=>{
 if(!gesture||gesture.id!==e.pointerId||!projection)return
 const {scale,W,H,box,co,si,sp}=projection,{x,y,action,trays,ds}=gesture
 const u=(e.clientX-x)*W/box.width/scale,v=(e.clientY-y)*H/box.height/scale
 const dx=co*u+si*v/Math.max(.15,sp),dy=-si*u+co*v/Math.max(.15,sp)
 const w=state.width-2*state.clearance,d=state.depth-2*state.clearance
 if(state.mode==='bento')state.dividers[selectedDivider]=GridlessEditor.dividerTransform(ds[selectedDivider],action,dx,dy,w,d,state.wall)
 else if(action==='height')state.trays[selected]={...trays[selected],height:Math.max(state.base+3,Math.min(state.drawerHeight,state.bedZ,Math.round(G.trayHeight(state,trays[selected])-v)))}
 else state.trays=S.resize(trays,selected,action,dx,dy,w,d,state.trayGap,state.smart!==false,e.altKey).trays
 drawHandles()
}
svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=e=>{
 if(!gesture||gesture.id!==e.pointerId)return
 const errors=G.validate(state)
 if(errors.length||e.type==='pointercancel'){state.trays=gesture.trays;if(gesture.ds)state.dividers=gesture.ds;if(errors.length)toast(errors[0])}
 gesture=null;update()
}
window.studioUI={plates,refresh,clear,handles}
refresh(G.validate(state))
})()
