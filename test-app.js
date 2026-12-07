const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const elements=new Map(),downloads=[],blobs=new Map();let id=0;
const element=key=>{if(!elements.has(key))elements.set(key,{value:'',checked:key==='showCuts',hidden:false,disabled:false,style:{},dataset:{},classList:{toggle(){},add(){},remove(){}},addEventListener(name,fn){this['on'+name]=fn},setAttribute(){},setPointerCapture(){},getScreenCTM(){return {inverse(){return null}}},click(){if(this.download)downloads.push({name:this.download,blob:blobs.get(this.href)});else this.onclick?.()}});return elements.get(key)};
const context={GridlessGeometry:require('./geometry'),GridlessEditor:require('./editor'),structuredClone,console,Blob,DOMPoint:class{constructor(x,y){this.x=x;this.y=y}matrixTransform(){return this}},setTimeout:fn=>{fn();return 1},clearTimeout(){},localStorage:{getItem(){return null},setItem(){}},URL:{createObjectURL(blob){const key='blob:'+id++;blobs.set(key,blob);return key},revokeObjectURL(){}},document:{getElementById:element,createElement:()=>element('download'+id)},window:{addEventListener(){}}};
vm.createContext(context);vm.runInContext(fs.readFileSync('app.js','utf8'),context);
function entries(blob){return blob.arrayBuffer().then(buf=>{const b=Buffer.from(buf),out={};let p=0;while(b.readUInt32LE(p)===0x04034b50){const n=b.readUInt16LE(p+26),extra=b.readUInt16LE(p+28),size=b.readUInt32LE(p+18),start=p+30+n+extra;out[b.subarray(p+30,p+30+n).toString()]=b.subarray(start,start+size);p=start+size;}return out})}
(async()=>{
 assert.equal(element('trayCount').textContent,8);assert.equal(element('partCount').textContent,10);
 assert.equal(element('trayGap').value,0.5);assert.equal(element('cornerRadius').value,5);assert.equal(element('rimRadius').value,0.8);
 assert.equal(element('drawerHeight').value,80);assert.equal(element('height').value,65);
 for(const action of ['n','s','w','e','nw','ne','sw','se'])assert(element('layout').innerHTML.includes('data-action="'+action+'"'));
 element('tx').value=-15;element('tx').onchange();assert.equal(element('export').disabled,true);assert(element('layout').innerHTML.includes('#ba2929'));
 element('tx').value=0;element('tx').onchange();assert.equal(element('export').disabled,false);
 element('tw').value=219;element('tw').onchange();
 element('format').value='3mf';await element('export').onclick();let files=await entries(downloads.at(-1).blob),project=JSON.parse(files['Metadata/project.json']);assert.equal(project.trays[0].w,219);assert.equal(project.trays.length,8);
 let xml=files['3D/3dmodel.model'].toString();assert.equal((xml.match(/<object /g)||[]).length,10);assert.equal((xml.match(/<item /g)||[]).length,10);
 for(const object of xml.matchAll(/<object .*?<vertices>(.*?)<\/vertices><triangles>(.*?)<\/triangles>/g)){let verts=[...object[1].matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"\/>/g)].map(v=>v.slice(1).map(Number));assert(verts.length>0&&verts.flat().every(Number.isFinite));for(const t of object[2].matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"\/>/g))assert(t.slice(1).every(n=>+n<verts.length));}
 element('format').value='zip';await element('export').onclick();files=await entries(downloads.at(-1).blob);assert.equal(Object.keys(files).filter(k=>k.endsWith('.stl')).length,10);assert.equal(JSON.parse(files['project.json']).trays[0].w,219);
 for(const [name,b] of Object.entries(files))if(name.endsWith('.stl')){const count=b.readUInt32LE(80);assert.equal(b.length,84+50*count);for(let i=0;i<count;i++)for(let j=0;j<12;j++)assert(Number.isFinite(b.readFloatLE(84+50*i+4*j)));}
 assert(/\d{4}-\d{2}-\d{2}/.test(downloads.at(-1).name));
 element('example').onclick();assert.equal(element('tw').value,220);
 element('th').value=95;element('th').onchange();assert.equal(element('th').value,80);
 element('th').value=35;element('th').onchange();element('format').value='3mf';await element('export').onclick();files=await entries(downloads.at(-1).blob);project=JSON.parse(files['Metadata/project.json']);assert.equal(project.trays[0].height,35);
 let restored=vm.runInContext('hydrate('+JSON.stringify(project)+')',context);assert.equal(restored.trays[0].height,35);
 element('bento').onclick();element('applyGrid').onclick();element('dl').value=200;element('dl').onchange();element('dx').value=300;element('dx').onchange();await element('export').onclick();files=await entries(downloads.at(-1).blob);project=JSON.parse(files['Metadata/project.json']);assert.equal(project.dividers[0].length,200);assert.equal(project.dividers[0].x,300);restored=vm.runInContext('hydrate('+JSON.stringify(project)+')',context);assert.equal(restored.dividers[0].length,200);
 element('drawerHeight').value=30;element('drawerHeight').onchange();assert.equal(element('height').value,30);element('individual').onclick();assert.equal(element('th').value,30);
 element('example').onclick();element('trayGap').value=2;element('trayGap').onchange();assert.equal(element('export').disabled,true);
 element('example').onclick();element('tw').value=180;element('tw').onchange();const edgeEvent={pointerId:1,clientX:100,clientY:100,target:{closest:s=>s==='[data-action]'?{dataset:{action:'e'}}:s==='[data-tray]'?{dataset:{tray:'0'}}:null}};element('layout').onpointerdown(edgeEvent);element('layout').onpointerup();element('layout').onpointerdown(edgeEvent);element('layout').onpointerup();assert.equal(element('tw').value,220.5);
 element('example').onclick();element('bottomEnabled').checked=true;element('bottomEnabled').onchange();
 element('trayRounding').checked=true;element('trayRounding').onchange();
 element('tray-cornerRadius').value=7;element('tray-cornerRadius').onchange();
 element('tray-bottomEnabled').checked=false;element('tray-bottomEnabled').onchange();
 element('format').value='assembly';await element('export').onclick();files=await entries(downloads.at(-1).blob);
 project=JSON.parse(files['Metadata/project.json']);assert.equal(project.bottomEnabled,true);assert.equal(project.trays[0].cornerRadius,7);assert.equal(project.trays[0].bottomEnabled,false);
 restored=vm.runInContext('hydrate('+JSON.stringify(project)+')',context);assert.equal(restored.trays[0].bottomEnabled,false);assert.equal(restored.cornerRadius,5);
 element('file').files=[{size:2000,text:async()=>JSON.stringify(require('./gridless-drawer-test.json'))}];await element('file').onchange();
 assert.equal(element('trayGap').value,0);assert.equal(element('cornerRadius').value,0);assert.equal(element('rimRadius').value,0);
 element('trayGap').value=.5;element('trayGap').onchange();assert.equal(element('export').disabled,true);
 element('fitGap').onclick();assert.equal(element('export').disabled,false);
 assert.equal(vm.runInContext('state.trays[2].w',context),159.5);
 console.log('PASS legacy hydration, fit gap, rounding control overrides and project round trip.');
 console.log('PASS new app height limits, height/divider 3MF metadata and reopening, drawer reduction, gap validation and pointer double-click.');
 console.log('PASS app initialization, 8 resize handles, invalid state highlighting/export lock, edited layout in STL ZIP and 3MF, 10 mesh objects, XML indices, binary STL records, timestamped exports and example restore.');
})().catch(e=>{console.error(e);process.exitCode=1});
