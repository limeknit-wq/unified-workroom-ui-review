import React,{useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {devices,categories,states,key,list,restore,change,parseCatalog,groupSessions,sessionLocation,executionStatus,workLocations,skillLocations,toolLabel,modelLabel,sessionAge} from './model.mjs';
import projects from '../catalog/projects.md?raw';
import sessions from '../catalog/sessions.md?raw';
import skills from '../catalog/skills.md?raw';
import './style.css';
import './sidebar-variants.css';
import './project-page.css';

// Use the chosen sidebar in the app and keep explicit comparison previews usable.
document.documentElement.dataset.sidebar ||= 'zed';

const reviewMode=true;
const icon={cloud:'M7 18h11a4 4 0 0 0 .5-7.97 6 6 0 0 0-11.6-1.2A4.6 4.6 0 0 0 7 18z',device:'M4 5h16v11H4z M8 20h8 M12 16v4',folder:'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',session:'M21 11.5a8 8 0 0 1-8 8H5l1.4-3A8 8 0 1 1 21 11.5z',skill:'m12 3 8 4.5v9L12 21l-8-4.5v-9z M4 7.5 12 12l8-4.5M12 12v9',search:'M15.5 15.5 21 21 M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z',chevron:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',back:'m14 6-6 6 6 6',panel:'M4 5h16v14H4z M10 5v14',arrow:'M6 12h12m-5-5 5 5-5 5',close:'m6 6 12 12M18 6 6 18'};
function Icon({name,size=18}){return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round"><path d={icon[name]}/></svg>}
function read(){try{return localStorage.getItem(key)}catch{return null}}
const kindIcon={projects:'folder',sessions:'session',skills:'skill'};
const origin=r=>r?.scope==='cloud'?'클라우드':devices[r?.device]??'미확인';
const provider=toolLabel;
const statusOrder=reviewMode?['waiting','active','done','unknown']:['waiting','active','done'];

function SessionProgress({rows,device,filter,setFilter}){
 const totals=Object.fromEntries(statusOrder.map(state=>[state,rows.filter(row=>row.state===state).length]));
 return <section className="session-progress" aria-labelledby="session-progress-heading">
  <header><h2 id="session-progress-heading">세션 현황</h2><span>{device==='all'?'모든 기기':devices[device]} · {rows.length}개</span></header>
  <div className="session-meter" aria-hidden="true">{statusOrder.filter(state=>totals[state]>0).map(state=><span key={state} data-state={state} style={{flexGrow:totals[state]}} />)}</div>
  <div className="progress-filters" role="group" aria-label="세션 상태 바로가기">
   <button type="button" aria-controls="project-sessions" aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>전체 <b>{rows.length}</b></button>
   {statusOrder.map(state=><button type="button" key={state} data-state={state} aria-controls="project-sessions" aria-pressed={filter===state}
    disabled={!totals[state]&&filter!==state} onClick={()=>setFilter(filter===state?'all':state)}>
    <i aria-hidden="true"/>{states[state]} <b>{totals[state]}</b>
   </button>)}
  </div>
 </section>;
}

function Handoff({item,records,pick}){
 if(!item?.handoff)return null;
 const h=item.handoff;
 const session=records.find(r=>r.code===h.sessionCode);
 return <section className="handoff" aria-labelledby="handoff-heading">
  <header><h2 id="handoff-heading">이어서 작업하기</h2>{h.asOf&&<time dateTime={h.asOf}>{h.asOf} 기준</time>}</header>
  <div className="handoff-grid">
   <section><h3>마지막으로 한 일</h3><ul>{h.last.map(t=><li key={t}>{t}</li>)}</ul></section>
   <section><h3>다음 할 일</h3><ol>{h.next.map(t=><li key={t}>{t}</li>)}</ol></section>
  </div>
  {h.files?.length>0&&<div className="handoff-files"><h3>관련 파일</h3><ul>{h.files.map(name=><li key={name}><code>{name}</code></li>)}</ul></div>}
  <div className="handoff-links">
   {session&&<button type="button" onClick={()=>pick(session.id)}>등록된 세션 {session.code} 보기</button>}
  </div>
  {h.originalNote&&<p className="handoff-note">{h.originalNote}</p>}
 </section>;
}

function App({seed,syncStatus}){
 const [records,setRecords]=useState(()=>reviewMode?seed:restore(read(),seed));
 const [view,setView]=useState('work'),[selected,setSelected]=useState(seed[0]?.id);
 const [selectedLocation,setSelectedLocation]=useState(null); const [closed,setClosed]=useState(()=>Object.fromEntries(['work','skills'].flatMap(tab=>['cloud','win','book'].map(lane=>[tab+':lane:'+lane,true])))),[query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[device,setDevice]=useState('all');
 const [drawer,setDrawer]=useState(true),[rail,setRail]=useState(true),[notice,setNotice]=useState(''),[sessionView,setSessionView]=useState('list');
 const [historyMode,setHistoryMode]=useState('recent');
 const search=useRef(null),heading=useRef(null);
 const current=records.find(r=>r.id===selected);
 const [now,setNow]=useState(()=>Date.now());
 useEffect(()=>{if(!current?.observation)return;setNow(Date.now());const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id)},[current?.observation]);
 const execution = current?.kind==='sessions' ? executionStatus(current.observation, now) : null;
 const groups=records.filter(r=>r.kind==='projects');
 const allSessions=records.filter(r=>r.kind==='sessions');
 const searching=query.trim().length>0;
 const matches=r=>list([r],{kind:r.kind,query}).length>0;
 const parent=current?.projectId?groups.find(r=>r.id===current.projectId):null;
 const firstOf=k=>records.find(r=>r.kind===k)?.id;
 const age=(r)=>sessionAge(r,now);
 const inScope=(r)=>!reviewMode||searching||historyMode==='all'||(
   historyMode==='focus'?Boolean(r.focus):historyMode==='recent'?Boolean(r.focus)||age(r)==='recent':!r.focus&&age(r)===historyMode
 );
 const scopedSessions=allSessions.filter(inScope).sort((a,b)=>Number(Boolean(b.focus))-Number(Boolean(a.focus))||
  (Date.parse(b.sourceUpdatedAt)||0)-(Date.parse(a.sourceUpdatedAt)||0));
 const scopedParents=new Set(scopedSessions.map(r=>r.projectId));
 const workRecords=!reviewMode||searching||historyMode==='all'?records:[
   ...groups.filter(r=>scopedParents.has(r.id)||((historyMode==='focus'||historyMode==='recent')&&r.focus)),...scopedSessions
 ];
 const historyCounts={older:allSessions.filter(r=>!r.focus&&age(r)==='older').length,undated:allSessions.filter(r=>!r.focus&&age(r)==='undated').length};
 useEffect(()=>{
  const sync=e=>{if(!reviewMode&&e.key===key){setRecords(restore(e.newValue,seed));setNotice('다른 탭의 변경을 반영했어요.')}};
  const keyboard=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setDrawer(true);setRail(true);requestAnimationFrame(()=>search.current?.focus())}if(e.key==='Escape'&&document.activeElement===search.current)setQuery('')};
  addEventListener('storage',sync);addEventListener('keydown',keyboard);return()=>{removeEventListener('storage',sync);removeEventListener('keydown',keyboard)};
 },[]);
 function save(id,state){const next=change(restore(read(),seed),id,state);try{localStorage.setItem(key,JSON.stringify(next));setRecords(next);setNotice('이 브라우저에만 저장했어요.')}catch{setNotice('브라우저 저장을 사용할 수 없어요.')}}
 function pick(id,lane){setSelected(id);setSelectedLocation(lane??null);setFilter('all');setDevice('all');setDrawer(false);requestAnimationFrame(()=>heading.current?.focus())}
 function tab(k){setView(k);setQuery('');setFilter('all');setDevice('all');setSelected(firstOf(k==='work'?'projects':k));setSelectedLocation(null);}
 function switchPanel(){if(matchMedia('(max-width: 720px)').matches){setDrawer(!drawer)}else{setRail(!rail);if(!rail)setDrawer(true)}}
 function sibling(r,lane){
  const location=typeof lane==='string'?lane:undefined;
  const chosen=r.id===selected&&(!location||(selectedLocation??r.device)===location);
  return <button key={r.id} type="button" className={'nav-row '+(chosen?'selected':'')} aria-current={chosen?'page':undefined} aria-description={r.kind==='sessions'?[sessionLocation(r),toolLabel(r),modelLabel(r)].join(', '):location?devices[location]:undefined} onClick={()=>pick(r.id,location)}><Icon name={kindIcon[r.kind]} size={16}/><span className="nav-identity"><span className="nav-title">{r.title}</span>{r.kind==='sessions'&&<small className="nav-tool" aria-hidden="true">{toolLabel(r)}{r.model?.runtime==='local'?' · 로컬 모델':''}</small>}</span><code className="row-code" aria-hidden="true">{r.code}</code></button>;
 }

 function group(title,id,children,lane){
   const groupKey=lane+':'+id,open=searching||!closed[groupKey],p=groups.find(x=>x.id===id);
   const chosen=id===selected&&(selectedLocation?selectedLocation===lane:p?.device===lane);
   return <div className="group" key={groupKey}><div className={'grouphead '+(chosen?'selected':'')}>
    <button type="button" className={'disclosure'+(!children.length?' empty-disclosure':'')} aria-label={title+(open?' 접기':' 펼치기')} aria-expanded={open&&children.length>0} disabled={searching||!children.length} onClick={()=>setClosed(v=>({...v,[groupKey]:!v[groupKey]}))}><Icon name={open?'down':'chevron'} size={14}/></button>
    <button type="button" className="groupname" aria-current={p&&chosen?'page':undefined} onClick={()=>p?pick(id,lane):setClosed(v=>({...v,[groupKey]:!v[groupKey]}))}><Icon name="folder" size={17}/><span>{title}</span>{p&&<code className="row-code" aria-hidden="true">{p.code}</code>}<small>{children.length}</small></button>
   </div>{open&&children.length>0&&<div className="nested">{groupSessions(children).map(bucket=>{if(!bucket.label)return <React.Fragment key={bucket.id}>{bucket.rows.map(sibling)}</React.Fragment>;const sub=groupKey+':'+bucket.id, expanded=searching||!closed[sub];return <div className="subgroup" key={bucket.id}><button type="button" className="subname" aria-expanded={expanded} disabled={searching} onClick={()=>setClosed(v=>({...v,[sub]:!v[sub]}))}><Icon name={expanded?'down':'chevron'} size={13}/><span>{bucket.label}</span></button>{expanded&&<div className="subrows">{bucket.rows.map(sibling)}</div>}</div>})}</div>}</div>;
 }
 function locationSection(lane,contents,emptyText){
    if(searching&&!contents.length)return null;
    const id=view+':lane:'+lane, open=searching||!closed[id],label=devices[lane];
    return <section className="location" data-lane={lane} key={id} aria-label={label}><button type="button" className="location-head" aria-expanded={open} disabled={searching} onClick={()=>setClosed(v=>({...v,[id]:!v[id]}))}><Icon name={open?'down':'chevron'} size={14}/><Icon name={lane==='cloud'?'cloud':'device'} size={16}/><strong>{label}</strong>{lane!=='cloud'&&<small>로컬</small>}</button>{open&&<div className="location-body">{contents.length?contents:<p className="rail-empty">{emptyText}</p>}</div>}</section>;
 }
 const skillGroups=skillLocations(records);
 const sections=view==='skills'?[
   ...skillGroups.locations.map(({device,rows})=>locationSection(device,rows.filter(r=>!searching||matches(r)).map(r=>sibling(r,device)),'등록된 스킬 없음')),
   ...(()=>{const rows=skillGroups.unverified.filter(r=>!searching||matches(r));return rows.length?[<section className="location" key="unknown" aria-label="설치 위치 미확인"><div className="section-caption">설치 위치 미확인</div><div className="location-body">{rows.map(r=>sibling(r))}</div></section>]:[]})()
 ].filter(Boolean):workLocations(workRecords).flatMap(({device:lane,projects,standalone})=>{
    const projectsFound=projects.flatMap(({project,rows})=>{
     const children=searching&&!matches(project)?rows.filter(matches):rows;
     return !searching||matches(project)||children.length?[group(project.title,project.id,children,lane)]:[];
    });
    const loose=searching?standalone.filter(matches):standalone;
    const contents=[...projectsFound,...(loose.length?[group('분류하지 않은 세션','ungrouped',loose,lane)]:[])];
    const section=locationSection(lane,contents,'등록된 항목 없음');
    return section?[section]:[];
 });

 const projectPage=current?.kind==='projects';
 const countedSessions=projectPage?list(scopedSessions.filter(r=>r.projectId===current.id),{kind:'sessions',device}):[];
 const extraSessions=projectPage&&!searching?allSessions.filter(r=>r.projectId===current.id&&!inScope(r)).length:0;
 const related=filter==='all'?countedSessions:countedSessions.filter(r=>r.state===filter);
 return <div className={'workspace'+(rail?'':' rail-hidden')+(drawer?' drawer-open':'')}>
  <aside aria-label="작업 목록"><div className="rail-head"><div className="brand"><span className="brand-mark"><Icon name="panel" size={18}/></span><span>통합 작업실</span></div><button type="button" className="icon-button rail-close" aria-label="사이드바 닫기" onClick={switchPanel}><Icon name="panel"/></button></div>
   <label className="search"><Icon name="search" size={17}/><input ref={search} type="search" aria-label="작업실 검색" placeholder="제목 또는 번호 검색" value={query} onChange={e=>setQuery(e.target.value)}/>{!query&&<kbd>Ctrl K</kbd>}</label>
   <nav className="tabs" aria-label="보기">{Object.entries({work:'작업 목록',skills:'스킬'}).map(([id,label])=><button type="button" key={id} aria-pressed={view===id} onClick={()=>tab(id)}>{label}</button>)}</nav>
   {reviewMode&&view==='work'&&<>
    <div className="history-switch" role="group" aria-label="작업 목록 범위">
    {Object.entries({recent:'최근 30일',focus:'이어갈 작업',all:'전체 기록'}).map(([mode,label])=><button key={mode} type="button" aria-pressed={!searching&&historyMode===mode} onClick={()=>{setHistoryMode(mode);setQuery('')}}>{label}</button>)}
    </div>
    <details className="history-archive"><summary>이전 기록 · 날짜 미확인 <span>{historyCounts.older+historyCounts.undated}</span></summary>
     <div className="history-switch">{Object.entries({older:'이전 기록',undated:'날짜 미확인'}).map(([mode,label])=><button key={mode} type="button" aria-pressed={!searching&&historyMode===mode} onClick={()=>{setHistoryMode(mode);setQuery('')}}>{label} {historyCounts[mode]}</button>)}</div>
    </details>
   </>}
   <div className="rail-list"><div className="section-caption">{searching?'전체 기록에서 검색':view==='skills'?'설치 위치별 스킬':reviewMode&&historyMode==='recent'?'최근 30일 · 이어갈 작업 포함':'실행 위치별 작업'}</div>
    {sections.length?sections:<p className="rail-empty">일치하는 항목이 없어요.</p>}</div>
   {reviewMode&&syncStatus&&<details className="sync-health"><summary>자동 반영 확인 시각 · 예시</summary>
    {['win','mini'].map(d=><div key={d}>{devices[d]} <span>{syncStatus[d]&&Number.isFinite(Date.parse(syncStatus[d]))?new Date(syncStatus[d]).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'미확인'}</span></div>)}
   </details>}
   <div className="rail-foot"><i/>{'UI 검토본'}<span>{'가상 데이터'}</span></div></aside>
  <main><div className="topbar"><button type="button" className="icon-button toggle" aria-label="작업 목록 열기" onClick={switchPanel}><Icon name="panel"/></button>
    <div className="crumb">{parent?<><button type="button" onClick={()=>pick(parent.id)}>{parent.title}</button><Icon name="chevron" size={13}/><span>세션</span></>:<span>{current?categories[current.kind]:'작업실'}</span>}</div><span className="top-note">가상 작업 목록</span></div>
   <div className={'detail'+(projectPage?' project-page':'')} data-lane={selectedLocation??current?.device}>{current?<><div className="headline">
    <div className="subject"><Icon name={kindIcon[current.kind]} size={20}/><span>{current.kind==='sessions'?provider(current)||'세션':categories[current.kind]}</span><code className="detail-code">{current.code}</code></div><h1 ref={heading} tabIndex={-1}>{current.title}</h1><p>{current.description}</p></div>
    {reviewMode&&<Handoff item={current} records={records} pick={pick}/>}
    <div className="record-overview">
    {current.next&&!current.handoff&&<section className="next"><h2>다음 할 일</h2><p>{current.next}</p></section>}
    <dl className="facts">
     <div><dt>{current.kind==='skills'?'선택 위치':'원본 위치'}</dt><dd>{current.kind==='sessions'?sessionLocation(current):current.kind==='skills'?(devices[selectedLocation]??'전체 설치 목록'):origin(current)}</dd></div>
     {reviewMode?<div><dt>진행 상태</dt><dd>{states[current.state]} <small>예시 기록</small></dd></div>:<div><dt><label htmlFor="record-state">진행 상태</label></dt><dd className="state-edit"><span className={'dot '+current.state}/><select id="record-state" aria-label={current.title+' 상태'} value={current.state} onChange={e=>save(current.id,e.target.value)}>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><small>미리보기 · 직접 설정</small></dd></div>}
     {current.kind==='sessions'&&<><div><dt>작업 도구</dt><dd>{toolLabel(current)}</dd></div><div><dt>사용 모델</dt><dd className={current.model?.runtime==='local'?'model-local':undefined}>{modelLabel(current)}</dd></div></>}
     {execution&&<div className="execution"><dt>실행 상태</dt><dd><strong>{execution.label}</strong><span>{execution.note}</span>{execution.observedAt&&<time dateTime={execution.observedAt}>{new Date(execution.observedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})} KST</time>}</dd></div>}
     {current.backup&&<div><dt>백업</dt><dd>{current.backup}</dd></div>}
     {current.kind==='skills'&&<div><dt>설치 위치</dt><dd>{current.installed?.map(v=>devices[v]).filter(Boolean).join(' · ')||'미확인'}</dd></div>}
     {current.source&&<div><dt>원본</dt><dd>{current.source}</dd></div>}
     {current.scope&&<div><dt>이어가기</dt><dd>{current.scope==='local'?'원본 기기에서 열기':'클라우드 세션에서 열기'}<small>{reviewMode?'예시 · 실제 세션 없음':'예시 · 연결 없음'}</small></dd></div>}
     {reviewMode&&current.kind==='sessions'&&<div><dt>원본 수정일</dt><dd>{current.sourceUpdatedAt?<time dateTime={current.sourceUpdatedAt}>{new Date(current.sourceUpdatedAt).toLocaleDateString('ko-KR',{timeZone:'Asia/Seoul'})}</time>:'미확인'}{current.sourceArchived&&<small>원본 보관됨</small>}</dd></div>}
    </dl>
    </div>

    {projectPage&&<SessionProgress rows={countedSessions} device={device} filter={filter} setFilter={setFilter}/>}
    {extraSessions>0&&<button className="history-more" type="button" onClick={()=>setHistoryMode('all')}>이 프로젝트의 전체 세션 보기 ({extraSessions}개 더)</button>}
    {projectPage&&<section className="sessions" id="project-sessions"><h2>세션 <span>{related.length}</span></h2><div className="section-head"><div className="session-views" role="group" aria-label="세션 보기 방식">
      {Object.entries({list:'목록',board:'상태 보드'}).map(([id,label])=><button key={id} type="button" aria-pressed={sessionView===id} onClick={()=>setSessionView(id)}>{label}</button>)}
    </div><div className="filters"><select aria-label="세션 상태 필터" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">모든 상태</option>{Object.entries(states).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><select aria-label="세션 기기 필터" value={device} onChange={e=>setDevice(e.target.value)}><option value="all">모든 기기</option>{Object.entries(devices).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></div></div>
      {sessionView==='board'&&related.length>0&&<div className="session-board">{statusOrder.filter(state=>filter==='all'||state===filter).map(state=>{
        const rows=related.filter(r=>r.state===state);
        return <section key={state} className="board-column" data-state={state} aria-label={states[state]}><h3>{states[state]} <span>{rows.length}</span></h3>
          {rows.length?<ul>{rows.map(r=><li key={r.id}><button className="board-session" type="button" onClick={()=>pick(r.id)}><strong>{r.title}</strong><code className="row-code">{r.code}</code><small>{provider(r)} · {sessionLocation(r)}</small></button></li>)}</ul>:<p>세션 없음</p>}
        </section>
      })}</div>}
      {sessionView==='list'&&(
      related.length>0&&<div className="session-list">{groupSessions(related).map(bucket=><div className="list-group" key={bucket.id}>{bucket.label&&<h3>{bucket.label}</h3>}{bucket.rows.map(r=><button key={r.id} type="button" className="session-line" onClick={()=>pick(r.id)}><Icon name="session" size={17}/><span><strong>{r.title} <code className="row-code">{r.code}</code></strong><small>{provider(r)} · {sessionLocation(r)}{r.model?.runtime==='local'?' · 로컬 모델':''}</small></span><span className="line-state"><i className={'dot '+r.state}/>{states[r.state]}</span><Icon name="arrow" size={16}/></button>)}</div>)}</div>)}
      {!related.length&&<p className="empty">이 조건에 맞는 세션이 없어요.</p>}</section>}
    <p className="notice" role="status">{notice}</p>
   </>:<p className="empty">왼쪽 목록에서 항목을 선택해 주세요.</p>}</div></main></div>;
}
const now = Date.now();
const seed = parseCatalog({projects,sessions,skills}).map(record => {
 if (record.kind !== 'sessions' || !Number.isFinite(record.exampleAgeDays)) return record;
 return {...record, sourceUpdatedAt:new Date(now-record.exampleAgeDays*86400000).toISOString()};
});
const syncStatus = {win:new Date(now-3*60000).toISOString(),mini:new Date(now-60000).toISOString()};
createRoot(document.getElementById('root')).render(<App seed={seed} syncStatus={syncStatus}/>);
