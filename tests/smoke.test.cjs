const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=path.resolve(__dirname,'..');
const sourceHtml=fs.readFileSync(path.join(root,'docs','index.html'),'utf8');
const scripts=[...sourceHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
assert.equal(scripts.length,2);
const nodes=new Map(),store=new Map();
class Node{constructor(id){this.id=id;this.innerHTML='';this.textContent='';this.listeners={};this.open=false;this.hidden=false;this.className='';}addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)}showModal(){this.open=true}close(){this.open=false}focus(){}querySelector(){return {focus(){}}}scrollIntoView(){}insertAdjacentHTML(_,s){this.innerHTML=s+this.innerHTML}}
function get(id){if(id==='trend')return null;if(!nodes.has(id))nodes.set(id,new Node(id));return nodes.get(id)}
const sandbox=()=>({console,TextEncoder,TextDecoder,document:{getElementById:get},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},window:{scrollTo(){},addEventListener(){}},setTimeout:()=>0,clearTimeout(){},confirm:()=>true,prompt:()=>null,FormData:class{constructor(f){this.values=f?.values||{when:'2026-12-19T10:00',trim:'0',officer:'',note:''}}get(k){return this.values[k]??(k.startsWith('mode_')?'m3':'')}getAll(k){return Array.isArray(this.values[k])?this.values[k]:[]}has(k){return k in this.values}entries(){return Object.entries(this.values)}}});
const c=vm.createContext(sandbox());
vm.runInContext(scripts[0],c);
const orig=vm.runInContext('({E:OrbEngine,p:OrbExampleProfile,r:OrbEngine.replay(OrbExampleProfile)})',c);
const src=scripts[1].replace(/persist\(\);render\(\);\}\)\(\);\s*$/,'globalThis.__test={ship,result,recordRows,recordTable,signatureText,draftTextHtml,operationInput,durationPanel,changeView,setType:x=>operationType=x,newProfile,activateVessel};persist();render();})();');
vm.runInContext(src,c);const t=c.__test;
assert.equal(JSON.stringify(t.result()),JSON.stringify(orig.r));
assert.equal(t.result().results.length,171);
// Example vessel: every record replays without errors and all balances stay within capacity.
for(const r of orig.r.results){
 assert.equal(r.errors.length,0,r.event.id+': '+r.errors.join('; '));
 for(const tank of orig.p.tanks){const level=r.after[tank.id];assert(level>=0&&level<=tank.capacity,r.event.id+': '+tank.id+' '+level);}
}
// Only the first full sounding has a variance outside the gain policy (no opening value for one tank). Its reason is recorded.
const variance=(rs,kind)=>rs.filter(r=>r.warnings.some(w=>w.startsWith(kind+' ROB'))).map(r=>r.event.id).join();
assert.equal(variance(orig.r.results,'UNEXPLAINED'),'');
assert.equal(variance(orig.r.results,'DOCUMENTED'),'row-0007');
// Excel export: the workbook needs a time on every row, start and stop on every burn and a reason for every ROB gain.
const {makeEdits}=vm.runInContext('OrbExcel',c);
const {input:cells}=makeEdits(orig.p);
orig.r.results.forEach((r,i)=>{
 const row=i+5,e=r.event;
 assert(cells['B'+row]!==undefined,e.id+': no time');
 if(e.type==='burn')assert(cells['M'+row]!==undefined&&cells['N'+row]!==undefined,e.id+': no start/stop');
 if(e.type==='sounding'&&r.operationalGains.length)assert.equal(cells['S'+row],e.note||'Routine accumulation',e.id);
});
// A typed reason is kept, an unexplained variance gets no reason, a missing time stays missing and is flagged.
const edited=JSON.parse(JSON.stringify(orig.p)),record=id=>edited.events.find(e=>e.id===id);
record('row-0011').note='Purifier sludge';delete record('row-0007').note;
Object.assign(record('row-0012'),{when:'2024-10-19',dateOnly:true});
const editedCells=makeEdits(edited).input;
assert.equal(editedCells.S11,'Purifier sludge');assert.equal(editedCells.S7,undefined);assert.equal(editedCells.B12,undefined);
c.edited=edited;
const untimed=vm.runInContext('OrbEngine.replay(edited)',c).results.find(r=>r.event.id==='row-0012');
assert(untimed.warnings.some(w=>w.includes('The Excel workbook needs a time for this row')));
// The transfer shown in the README keeps its quantity and draft text.
const shown=orig.r.results.find(r=>r.event.id==='row-0030');
assert.equal(shown.event.quantity,0.75);assert(shown.lines[0].text.startsWith('0.75 M3 SLUDGE TRANSFERRED FROM'));
t.changeView('records');let html=get('content').innerHTML;
assert(html.includes('<em class="draft-placeholder settings-placeholder" title="Complete this field in Settings">[Chief Engineer Name · Settings]</em>'));
assert(html.includes('Training 4/E'));
assert(!html.includes('C/E [NAME]'));
const burns=orig.r.results.filter(r=>r.event.type==='burn');assert(burns.length>0);
for(const r of burns){
 const rows=t.recordRows(r);const table=t.recordTable([r],true);
 if(r.estimate!==null){assert(rows.some(l=>l.calc));assert(table.includes('<span class="draft-duration">'+rows.find(l=>l.calc).calc+'</span>'))}
}
assert(t.draftTextHtml('BURNT IN INCINERATOR FOR 5 HOURS 0 MIN')==='BURNT IN INCINERATOR FOR <span class="draft-duration">5 HOURS 0 MIN</span>');
assert(t.draftTextHtml('<unsafe> [VALVES]').includes('&lt;unsafe&gt; <em class="draft-placeholder settings-placeholder"'));
t.setType('burn');html=t.operationInput();
assert(html.includes('placeholder="[Fourth Engineer Name · Settings]"'));
t.setType('sealopen');html=t.operationInput();
assert(html.includes('placeholder="[Second Engineer Name · Settings]"'));
assert(html.includes('placeholder="[OWS Valve Designation · Settings]"'));
assert(!html.includes('value="[OWS Valve Designation'));
const mock={event:{type:'ows',when:'2026-01-01T10:00'},lines:[{signature:true}]};
assert(t.signatureText(mock,mock.lines[0]).some(x=>x.includes('[Second Engineer Name · Settings]')));
t.ship().chief='Chief Example';t.ship().second='Second Example';assert(t.signatureText(mock,mock.lines[0]).some(x=>x.includes('Chief Example')));assert(t.signatureText(mock,mock.lines[0]).some(x=>x.includes('Second Example')));
assert(t.durationPanel({rateName:'Incinerator',rate:null,estimate:null,duration:null}).includes('[Incinerator Max · Settings]'));
for(const view of ['dashboard','operations','soundings','records','learn','inputGuide','settings']){t.changeView(view);assert(get('content').innerHTML.length>1000,view);}
t.activateVessel(orig.p.id,'dashboard');
const initial=t.ship().id;
t.newProfile();assert.notEqual(t.ship().id,initial);
function click(dataset,id=''){const b={type:'button',id,dataset};for(const fn of get('content').listeners.click)fn({target:{closest:()=>b}});}
click({cancelSetup:'1'});assert(get('setup-confirm-dialog').open);
click({setupDismiss:'1'});assert.notEqual(t.ship().id,initial);
click({cancelSetup:'1'});click({setupConfirm:'cancel'});assert.equal(t.ship().id,initial);
// Back up and restore: the JSON file goes through the page's own restore handler.
const backup=JSON.stringify({version:1,selected:'restored',ships:[{...JSON.parse(JSON.stringify(orig.p)),id:'restored',name:'M/V RESTORE TEST'}]});
const input={files:[{text:async()=>backup}],value:'x'};
(async()=>{
await get('backupInput').onchange({target:input});
assert.equal(get('notify').textContent,'Backup restored');
assert.equal(t.ship().name,'M/V RESTORE TEST');
assert.equal(JSON.parse(store.get('saltshell.smart-orb.v1')).selected,'restored');
// An older stored example is replaced once, on page load and on restore. The user's own vessel keeps every byte.
const KEY='saltshell.smart-orb.v1',plain=x=>JSON.parse(JSON.stringify(x));
const oldExample=plain(orig.p);delete oldExample.exampleVersion;oldExample.events[0].when='2024-10-12';oldExample.events.push({id:'added',type:'note',when:'2024-12-20T10:00',note:'Added by the user'});
const own={...plain(orig.p),id:'own',name:'M/V OWN VESSEL'};delete own.exampleProfile;delete own.exampleVersion;
const old=()=>JSON.stringify({version:1,selected:'own',lastOwnVessel:'own',ships:[oldExample,own]});
const openPage=()=>{get('notify').textContent='';const page=vm.createContext(sandbox());for(const s of scripts)vm.runInContext(s,page);return JSON.parse(store.get(KEY));};
const checkUpdated=d=>{
 assert.equal(JSON.stringify(d.ships[0]),JSON.stringify(orig.p));
 assert.equal(JSON.stringify(d.ships[1]),JSON.stringify(own));
 assert.equal(d.ships.length,2);assert.equal(d.selected,'own');
};
store.set(KEY,old());
checkUpdated(openPage());assert.equal(get('notify').textContent,'The example vessel was updated.');
checkUpdated(openPage());assert.equal(get('notify').textContent,'');
await get('backupInput').onchange({target:{files:[{text:async()=>old()}],value:'x'}});
checkUpdated(JSON.parse(store.get(KEY)));assert.equal(get('notify').textContent,'Backup restored. The example vessel was updated.');
// The packed template gives back every sheet of the original workbook, byte for byte.
const zlib=require('zlib'),{Buffer:B}=require('buffer');
const X=vm.runInContext('OrbExcel',c);
const workbook=name=>new Map(X.readZip(new Uint8Array(fs.readFileSync(path.join(root,'assets/workbook',name)))).map(e=>[e.name,zlib.inflateRawSync(e.compressed)]));
const original=workbook('Smart-ORB-Template.xlsx'),packed=workbook('Smart-ORB-Template-packed.xlsx');
assert.deepEqual([...packed.keys()],[...original.keys()]);
for(const [name,data] of packed){
 const full=/worksheets\/sheet\d+\.xml$/.test(name)?B.concat(X.expandFormulas(data.toString('utf8'))):data;
 assert(full.equals(original.get(name)),name+' differs from the original template. Run tools/shareform.py.');
}
console.log('PASS: example replay matches, 171 events, all seven views, role-specific placeholders, recorded officers retained and settings values used, empty inputs remain empty, duration tags for '+burns.length+' burn entries.');
})().catch(e=>{console.error(e);process.exit(1)});
