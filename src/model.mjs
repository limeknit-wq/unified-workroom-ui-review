export const states={active:'진행 중',waiting:'대기',done:'완료',unknown:'미확인'};
export const categories={projects:'프로젝트',sessions:'AI 세션',skills:'스킬'};
export const devices={mini:'맥미니',book:'맥북',win:'윈도우',cloud:'클라우드'};
export function parseCatalog(inputs){
 const records=[];
 for(const kind of Object.keys(categories)){
 const hit=/^\x60{3}json\r?\n([\s\S]+?)\r?\n\x60{3}$/m.exec(inputs[kind]||'');
 if(!hit)throw Error(kind+' JSON block missing');
 const rows=JSON.parse(hit[1]);if(!Array.isArray(rows))throw Error(kind+' not an array');
 for(const r of rows){if(!r||r.kind!==kind||!r.id||!r.title||!Object.hasOwn(states,r.state)||!Object.hasOwn(devices,r.device))throw Error('invalid '+kind);records.push(r);}
 }
 const ids=new Set(records.map(r=>r.id));
 if(ids.size!==records.length)throw Error('Duplicate record ID');
 for(const r of records){if(r.projectId&&!records.some(x=>x.id===r.projectId&&x.kind==='projects'))throw Error('Unknown project');if(r.kind==='sessions'&&(!['local','cloud'].includes(r.scope)||(r.scope==='cloud')!==(r.device==='cloud')))throw Error('Invalid scope');}
 validateCodes(records);
 return records;
}

export const key='workroom-preview-v1';
export function list(records,{kind,query='',status='all',device='all'}){
const exact=normalizeCode(query); if(exact)return records.filter(r=>r.kind===kind&&r.code===exact&&(status==='all'||r.state===status)&&(device==='all'||r.device===device||r.installed?.includes(device)));
const q=query.trim().normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
return records.filter(r=>r.kind===kind&&(status==='all'||r.state===status)&&(device==='all'||r.device===device||r.installed?.includes(device))&&q.every(x=>[r.code,r.title,r.description,r.next,r.provider,r.kind==='sessions'?toolLabel(r):'',r.kind==='sessions'?modelLabel(r):'',devices[r.device],r.kind==='sessions'?sessionLocation(r):'',states[r.state]].join(' ').normalize('NFKC').toLowerCase().includes(x)));
}
export function restore(raw,seed){
try{const v=JSON.parse(raw); if(Array.isArray(v)&&v.length===seed.length&&new Set(v.map(r=>r.id)).size===seed.length&&v.every(r=>Object.hasOwn(states,r.state)&&seed.some(x=>x.id===r.id)))return seed.map(x=>({...x,state:v.find(r=>r.id===x.id).state}));}catch{} return seed;
}
export function change(records,id,state){
if(!Object.hasOwn(states,state))throw Error('알 수 없는 상태');
return records.map(r=>r.id===id?{...r,state}:r);
}
export function groupSessions(rows){
 const groups=new Map();
 for(const row of rows){const id=row.groupId||'__unfiled';if(!groups.has(id))groups.set(id,{id,label:row.groupId?row.groupTitle:'',rows:[]});groups.get(id).rows.push(row);}
 return [...groups.values()];
}

export function sessionLocation(row){
 if(row.scope==='cloud')return '클라우드';
 if(row.scope==='local')return '로컬 · '+(devices[row.device]??'기기 미확인');
 return '위치 미확인';
}
export function executionStatus(observation, now=Date.now()){
 const unknown={label:'미확인',note:'실행을 확인할 신호가 아직 없어요.'};
 if(!observation)return unknown;
 const time=Date.parse(observation.observedAt);
 if(!Number.isFinite(time)||time>now)return unknown;
 const observedAt=new Date(time).toISOString();
 const validState=Object.hasOwn({running:1,waiting:1,ended:1},observation.state);
 if(observation.source!=='provider-live'||!validState)return {label:'미확인',note:'최근 활동만 확인했어요. 실행 여부를 뜻하지 않아요.',observedAt};
 if(now-time>180000)return {label:'미확인',note:'마지막 조회가 오래됐어요. 현재 실행 여부는 알 수 없어요.',observedAt};
 const labels={running:'실행 중',waiting:'입력 대기',ended:'실행 종료'};
 return {label:labels[observation.state],note:'실행 도구에서 직접 확인한 상태예요.',observedAt};
}

export const locationOrder=['cloud','win','mini','book'];
export function sessionAge(row,now=Date.now()){
 if(row.sourceArchived)return 'older';
 const ms=Date.parse(row.sourceUpdatedAt??'');
 if(!Number.isFinite(ms)||ms>now)return 'undated';
 return now-ms<=30*86400000?'recent':'older';
}
export function workLocations(records){
 const projects=records.filter(r=>r.kind==='projects');
 const sessions=records.filter(r=>r.kind==='sessions');
 return locationOrder.map(device=>{
  const here=sessions.filter(r=>r.scope==='cloud'?device==='cloud':r.device===device);
  return {device,projects:projects.flatMap(project=>{
   const rows=here.filter(s=>s.projectId===project.id);
   return rows.length||project.device===device?[{project,rows}]:[];
  }),standalone:here.filter(s=>!s.projectId)};
 });
}

export function skillLocations(records){
 const skills=records.filter(r=>r.kind==='skills');
 const has=(row,device)=>Array.isArray(row.installed)&&row.installed.includes(device);
 return {
  locations:locationOrder.map(device=>({device,rows:skills.filter(row=>has(row,device))})),
  unverified:skills.filter(row=>!locationOrder.some(device=>has(row,device))),
 };
}

const prefixes={projects:'P',sessions:'S',skills:'K'};
export function normalizeCode(value){
 const m=String(value??'').trim().normalize('NFKC').toUpperCase().match(/^([PSK])[- ]?([0-9]{1,6})$/);
 if(!m||Number(m[2])<1)return null;
 return m[1]+'-'+String(Number(m[2])).padStart(3,'0');
}
export function findByCode(records,input){
 const code=normalizeCode(input);
 return code?records.find(r=>r.code===code):undefined;
}
function validateCodes(records){
 const seen=new Set();
 for(const row of records){
  if(typeof row.code!=='string'||row.code!==normalizeCode(row.code)||row.code[0]!==prefixes[row.kind]||seen.has(row.code))throw Error('Invalid or duplicate catalog code: '+row.id);
  seen.add(row.code);
 }
}

export function toolLabel(row){return ({codex:'Codex',claude:'Claude Code',local:'로컬 도구'})[row?.provider]??'도구 미확인'}
export function modelLabel(row){
 const m=row?.model;
 if(m?.runtime==='local')return m.name?'로컬 모델 · '+m.name:'로컬 모델';
 if(m?.runtime==='cloud')return m.name?'클라우드 모델 · '+m.name:'클라우드 모델';
 return '모델 미확인';
}
