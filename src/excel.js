const OrbExcel=(()=>{
'use strict';
const operations={sounding:'SOUNDING CORRECTION',transfer:'C12.2 SLUDGE TRANSFER',burn:'C12.3 INCINERATOR',evap:'C12.4 EVAPORATION',sludgeshore:'C12.1 SLUDGE TO SHORE',wells:'D BILGE WELLS TO TANK',ows:'D15.1 OWS OVERBOARD',bilgeshore:'D15.2 BILGE TO SHORE',inventory:'C11 WEEKLY INVENTORY',sealopen:'I SEAL OPEN',sealclose:'I SEAL CLOSE',owstest:'I OWS TEST',note:'I FREE NOTE',bunker:'H BUNKER',collection:'C11.4 MANUAL COLLECTION',drain:'C12.2 WATER DRAIN TO BILGE TK',failure:'F OWS FAILURE',lobunker:'H LO BUNKER',bilgeslop:'D15.3 BILGE TO SLOP',sludgeslop:'C12.4 SLUDGE TO SLOP'};
const col=i=>{let s='';while(i){i--;s=String.fromCharCode(65+i%26)+s;i=Math.floor(i/26);}return s};
const slots=[[21,22,23],[24,25,26],[27,28,29],...Array.from({length:9},(_,i)=>[39+3*i,40+3*i,41+3*i])].map(a=>a.map(col));
const serial=s=>{if(!s)return null;const d=Date.parse(String(s).slice(0,19)+'Z');if(!Number.isFinite(d))throw Error('Invalid event date: '+s);return Math.round((d-Date.UTC(1899,11,30))/1000)/86400;};
const number=x=>OrbEngine.num(x);
// Reason for column S of a sounding row. The workbook flags every ROB variance without a reason,
// the app accepts gains allowed by the tank policy. An unexplained variance stays without a reason.
function soundingReason(r){
 const note=String(r.event.note||'').trim();
 if(note)return note;
 return r.operationalGains.length&&!r.warnings.some(w=>w.startsWith('UNEXPLAINED ROB'))?'Routine accumulation':'';
}
function makeEdits(ship){
 const results=OrbEngine.replay(ship).results,events=results.map(r=>r.event),tanks=[...ship.tanks.filter(t=>t.role==='bilge'),...ship.tanks.filter(t=>t.role==='sludge')],bunks=[...(ship.bunkerTanks||[])];
 if(ship.tanks.filter(t=>t.role==='bilge').length!==1||tanks.length!==6)throw Error('The V12 workbook supports one IOPP 3.3 bilge tank and five IOPP 3.1 sludge tanks. Configure six ORB tanks or load the new training profile. Your browser data has not changed.');
 if(events.length>1500)throw Error('The V12 workbook has 1,500 input rows; export a smaller record history or back up JSON.');
 const names=new Set(tanks.map(t=>t.name.trim().toUpperCase()));if(names.size!==tanks.length)throw Error('ORB tank names must be distinct.');
 for(const e of events){
  if(!operations[e.type])throw Error('The Excel workbook cannot export '+OrbEngine.def(e.type)?.name+'. Use JSON / operations CSV for that event.');
  if(['bunker','lobunker'].includes(e.type)){for(const b of e.bunker||[])if(!bunks.some(t=>t.name.trim().toUpperCase()===String(b.name).trim().toUpperCase()))bunks.push({name:b.name,capacity:null});}
  if(e.type==='ows'&&number(e.oil)>0&&e.recovery!==tanks[1].id)throw Error('V12 routes recovered oil to the first sludge slot (BSOT). Set that tank as the recovered oil destination before exporting.');
  if(e.type==='sounding'&&Object.entries(e.readings||{}).some(([id,r])=>!tanks.some(t=>t.id===id)&&((r.mode==='cm'&&number(r.cm)!==null)||number(r.volume)!==null)))throw Error('V12 only exports the six ORB tank ROB measurements. A monitoring/slop tank reading is present; keep its original data via JSON backup.');
 }
 if(bunks.length>12)throw Error('V12 Excel allows 12 bunker/LO tank slots per vessel. The saved operation history remains unchanged.');
 const recordedValves=[...new Set(ship.events.filter(e=>!e.voided&&['sealopen','sealclose'].includes(e.type)&&String(e.valve||'').trim()).map(e=>String(e.valve).trim()))];const setting={B5:ship.name,B6:ship.imo||'NOT SET',B7:ship.chief||'',B8:ship.second||'',B9:'',B10:ship.fourth||'',B11:ship.valves||(recordedValves.length===1?recordedValves[0]:''),B12:number(ship.rates.incinerator),B13:number(ship.rates.sludge),B14:number(ship.rates.bilge),B15:number(ship.rates.ows),B16:ship.tanks.find(t=>t.role==='slop')?.name||'DECK SLOP TANK',B54:number(ship.robTolerance)??0.01};
 const input={}, lookup=Object.fromEntries(tanks.map(t=>[t.id,t.name.toUpperCase()]));
 tanks.forEach((t,i)=>{setting['B'+(20+i)]=t.name.toUpperCase();setting['C'+(20+i)]=t.name.toUpperCase();setting['D'+(20+i)]=number(t.capacity);setting['F'+(20+i)]=number(t.evapRate);});
 slots.forEach((_,i)=>{setting['B'+(56+i)]=bunks[i]?.name||null;setting['C'+(56+i)]=number(bunks[i]?.capacity);});
 const put=(r,a,v)=>{if(v!==undefined&&v!==null&&v!=='')input[a+r]=v;};
 events.forEach((e,i)=>{
  const r=i+5,d=serial(e.when),full=['bunker','lobunker','failure'].includes(e.type),time=s=>s?full?serial(s):Math.round((serial(s)%1)*86400)/86400:null;
  put(r,'A',Math.floor(d));if(!e.dateOnly)put(r,'B',Math.round((d%1)*86400)/86400);put(r,'C',operations[e.type]);put(r,'J',lookup[e.source]);put(r,'K',lookup[e.dest]);put(r,'L',number(e.quantity));put(r,'M',time(e.start));put(r,'N',time(e.stop));put(r,'O',number(e.oil??(e.type.endsWith('slop')?e.slopRob:null)));put(r,'P',e.position);put(r,'Q',e.positionStop);put(r,'R',e.seal||e.receipt);put(r,'S',e.type==='sounding'?soundingReason(results[i]):e.port||e.note);put(r,'T',['bunker','lobunker'].includes(e.type)?OrbEngine.bunkerDescription(e):e.grade);
  if(e.type==='note'&&e.extraLines){const lines=String(e.extraLines).split(/\r?\n/).filter(Boolean);if(lines.length>4)throw Error('Excel supports four continuation lines in a free note. Keep original details via JSON backup.');lines.forEach((line,j)=>put(r,['T','P','Q','R'][j],line));}
  if(e.type==='sounding'&&e.unusedQuantity!==undefined)put(r,'L',number(e.unusedQuantity));
  if(e.type==='sounding')tanks.forEach((t,k)=>{const read=e.readings?.[t.id];if(!read)return;put(r,col(4+k),read.mode==='cm'?OrbEngine.interpolate(t.calibration,read.cm,e.trim):number(read.volume));});
  if(e.type==='evap'&&number(e.observedRob)!==null){put(r,'BN',e.note);let k=tanks.findIndex(t=>t.id===e.source);if(k>=0)put(r,col(4+k),number(e.observedRob));}
  if(e.type==='owstest'&&e.testResult!=='satisfactory')throw Error('V12 OWS test wording assumes satisfactory test results. Enter the actual non-satisfactory result in a supported free-note row before exporting, or use JSON.');
  if(e.voided)put(r,'AL','VOID');else if(e.late||e.corrects){put(r,'AL',e.late?'LATE':'CORRECTION');put(r,'AK',Math.floor(d));}
  if(['bunker','lobunker'].includes(e.type))for(const b of e.bunker||[]){const k=bunks.findIndex(t=>t.name.trim().toUpperCase()===String(b.name).trim().toUpperCase());put(r,slots[k][1],number(b.added));put(r,slots[k][2],number(b.now));}
 });
 return {setting,input};
}
const encoder=new TextEncoder(),decoder=new TextDecoder();
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let j=0;j<8;j++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0});
function crc(parts){let c=0xffffffff;for(const a of parts)for(let i=0;i<a.length;i++)c=crcTable[(c^a[i])&255]^(c>>>8);return (c^0xffffffff)>>>0}
const get16=(a,p)=>new DataView(a.buffer,a.byteOffset,a.byteLength).getUint16(p,true),get32=(a,p)=>new DataView(a.buffer,a.byteOffset,a.byteLength).getUint32(p,true);
const bytes=n=>new Uint8Array(n),set=(a,p,n,len)=>{const v=new DataView(a.buffer,a.byteOffset,a.byteLength);len===2?v.setUint16(p,n,true):v.setUint32(p,n,true)};
// parts: array of byte arrays, handled as one stream.
async function transform(parts,kind){const C=kind==='inflate'?DecompressionStream:CompressionStream;return new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new C('deflate-raw'))).arrayBuffer());}
function readZip(a){let end=a.length-22;while(end>=Math.max(0,a.length-65557)&&get32(a,end)!==0x06054b50)end--;if(end<0)throw Error('Invalid workbook package');let p=get32(a,end+16),count=get16(a,end+10),entries=[];for(let k=0;k<count;k++){if(get32(a,p)!==0x02014b50)throw Error('Invalid workbook directory');let len=get16(a,p+28),extra=get16(a,p+30),comment=get16(a,p+32),off=get32(a,p+42),method=get16(a,p+10),size=get32(a,p+20),raw=get32(a,p+24),name=decoder.decode(a.subarray(p+46,p+46+len)),start=off+30+get16(a,off+26)+get16(a,off+28);entries.push({name,method,compressed:a.slice(start,start+size),size:raw,crc:get32(a,p+16)});p+=46+len+extra+comment;}return entries;}
function writeZip(entries){let blocks=[],central=[],offset=0;for(let e of entries){let nm=encoder.encode(e.name),local=bytes(30+nm.length),dir=bytes(46+nm.length);
 set(local,0,0x04034b50,4);set(local,4,20,2);set(local,6,0x800,2);set(local,8,e.method,2);set(local,14,e.crc,4);set(local,18,e.compressed.length,4);set(local,22,e.size,4);set(local,26,nm.length,2);local.set(nm,30);
 set(dir,0,0x02014b50,4);set(dir,4,20,2);set(dir,6,20,2);set(dir,8,0x800,2);set(dir,10,e.method,2);set(dir,16,e.crc,4);set(dir,20,e.compressed.length,4);set(dir,24,e.size,4);set(dir,28,nm.length,2);set(dir,42,offset,4);dir.set(nm,46);
 blocks.push(local,e.compressed);central.push(dir);offset+=local.length+e.compressed.length;}
 const centralSize=central.reduce((n,e)=>n+e.length,0),end=bytes(22);set(end,0,0x06054b50,4);set(end,8,entries.length,2);set(end,10,entries.length,2);set(end,12,centralSize,4);set(end,16,offset,4);return new Blob([...blocks,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});}
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const inputs=new Set([...Array.from({length:20},(_,i)=>col(i+1)),'AK','AL','BN',...slots.flatMap(x=>x.slice(1))]);
function patchSheet(str,edits,clearInputs=false){
 let seen=new Set();
 let result=str.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,(match,attrs,body)=>{
  let a=attrs.match(/\br="([A-Z]+)(\d+)"/);if(!a)return match;const address=a[1]+a[2],has=Object.hasOwn(edits,address),clear=clearInputs&&+a[2]>=5&&inputs.has(a[1])&&!/<f\b/.test(body||'');
  if(!has&&!clear)return match;if(has)seen.add(address);let v=has?edits[address]:null;
  attrs=attrs.replace(/\s+t="[^"]*"/g,'');
  if(v==null||v==='')return '<c'+attrs+'/>';
  if(typeof v==='number')return '<c'+attrs+'><v>'+v+'</v></c>';
  return '<c'+attrs+' t="inlineStr"><is><t xml:space="preserve">'+escape(v)+'</t></is></c>';
 });
 let missing=Object.keys(edits).filter(k=>!seen.has(k));if(missing.length)throw Error('Excel cells not available: '+missing.slice(0,5).join(', '));return result;
}
// The packed template stores filled-down formulas as shared formulas to keep the download small.
// Microsoft Excel removes shared formulas that refer to another sheet, so they are written out in full here.
// Groups from tools/shareform.py are numbered from 100000 up. Excel's own groups have lower numbers and stay as they are.
const packedCell=/<c r="[A-Z]+(\d+)"[^>]*>(<f t="shared"(?: ref="[^"]*")? si="(\d{6,})"(?:\/>|>([^<]*)<\/f>))/g;
// Splits a formula at its relative row numbers: ['IF(A', 5, '="",$B', 5, ')']. Text in quotes and rows with $ do not move.
function splitFormula(formula){
 const parts=[''];
 formula.split('"').forEach((text,i)=>{
  if(i)parts[parts.length-1]+='"';
  let last=0;
  if(i%2===0)for(const m of text.matchAll(/(?:^|[^A-Za-z0-9_.$])\$?[A-Z]{1,3}(\d+)(?![A-Za-z0-9_(])/g)){
   const end=m.index+m[0].length;
   parts[parts.length-1]+=text.slice(last,end-m[1].length);parts.push(Number(m[1]),'');last=end;
  }
  parts[parts.length-1]+=text.slice(last);
 });
 return parts;
}
// Returns the sheet as UTF-8 byte arrays of about 1 MB, so a phone does not need one very long string.
function expandFormulas(xml){
 const groups=new Map(),out=[];let text='',last=0;
 for(const m of xml.matchAll(packedCell)){
  const row=Number(m[1]),end=m.index+m[0].length;
  if(m[4]!==undefined)groups.set(m[3],{row,parts:splitFormula(m[4])});
  const group=groups.get(m[3]);if(!group)throw Error('Invalid workbook template: Formula group '+m[3]);
  const move=row-group.row;
  text+=xml.slice(last,end-m[2].length)+'<f>';
  for(const p of group.parts)text+=typeof p==='number'?p+move:p;
  text+='</f>';last=end;
  if(text.length>1e6){out.push(encoder.encode(text));text='';}
 }
 out.push(encoder.encode(text+xml.slice(last)));return out;
}
async function exportWorkbook(arr,ship){const plan=makeEdits(ship),entries=readZip(arr);
 const sheets={'xl/worksheets/sheet3.xml':xml=>patchSheet(xml,plan.setting),'xl/worksheets/sheet4.xml':xml=>patchSheet(xml,plan.input,true),'xl/worksheets/sheet6.xml':xml=>xml,'xl/worksheets/sheet7.xml':xml=>xml};
 for(const [name,patch] of Object.entries(sheets)){
  const e=entries.find(e=>e.name===name);if(!e)throw Error('Missing template part '+name);
  const raw=e.method===0?e.compressed:await transform([e.compressed],'inflate'),data=expandFormulas(patch(decoder.decode(raw)));
  e.size=data.reduce((n,a)=>n+a.length,0);e.crc=crc(data);e.compressed=await transform(data,'deflate');e.method=8;
 }return writeZip(entries);}
return {makeEdits,exportWorkbook,expandFormulas,patchSheet,readZip,writeZip,slots};
})();
if(typeof module!=='undefined')module.exports=OrbExcel;

