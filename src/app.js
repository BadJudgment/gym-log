import * as cloud from './cloud.js';
import {KIND,FAM,GROUPS,RAW,TPL,STEP,DAYS,SPLITS,EQUIP_DEF} from './data.js';
import {ACH,ACH_GROUPS,ACH_BY_ID,scan,targetOf,descOf,medal} from './achievements.js';
import {figureSVG,hasFigure,INFO} from './figures.js';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const S={sessions:[],active:null,prefs:{unit:'lb',rest:90,last:{},lastB:{},step:{},custom:[],customMoves:[],plan:null,equip:null,rotate:true},rest:null};
let MV={},VR={};
function buildLib(){
  MV={};VR={};
  for(const [id,name,g,lo,hi,vs] of RAW){MV[id]={id,name,g,lo,hi,vars:[]};for(const t of vs.split('|')){const [k,vid,vn]=t.split(':');VR[vid]={id:vid,name:vn,k,m:id};MV[id].vars.push(vid)}}
  for(const m of S.prefs.customMoves||[]) if(!MV[m.id]) MV[m.id]={id:m.id,name:m.name,g:m.g,lo:+m.lo||8,hi:+m.hi||12,vars:[],custom:1};
  for(const v of S.prefs.custom||[]) if(MV[v.m]&&!VR[v.id]){VR[v.id]={id:v.id,name:v.name,k:v.k,m:v.m,custom:1};MV[v.m].vars.push(v.id)}
}
buildLib();

const U=()=>S.prefs.unit;
const stepOf=v=>+(S.prefs.step[v]??STEP[U()][VR[v]?.k||'M']);
const e1=(w,r)=>w*(1+r/30);
const n=x=>+x||0;
const fmtN=x=>(Math.round(x*10)/10).toLocaleString();
const day=t=>new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'});
const dayL=t=>new Date(t).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

function best(sets,v){const k=VR[v]?.k;
  if(k==='A')return Math.max(...sets.map(s=>-n(s.w)*100+n(s.r)));
  if(k==='W')return Math.max(...sets.map(s=>n(s.w)>0?1000+e1(n(s.w),n(s.r)):n(s.r)));
  return Math.max(...sets.map(s=>e1(n(s.w),n(s.r))));}
function fmtSets(sets,v){
  if(!sets.length)return '';
  const k=VR[v]?.k,u=U(),ws=new Set(sets.map(s=>n(s.w))),rs=new Set(sets.map(s=>n(s.r)));
  const wl=w=>k==='A'?`${fmtN(w)} ${u} assist`:k==='W'?(w?`+${fmtN(w)} ${u}`:'bodyweight'):`${fmtN(w)} ${u}`;
  if(ws.size===1&&rs.size===1)return `${sets.length} × ${n(sets[0].r)} at ${wl(n(sets[0].w))}`;
  if(ws.size===1)return `${wl(n(sets[0].w))}: ${sets.map(s=>n(s.r)).join(', ')} reps`;
  return sets.map(s=>`${fmtN(n(s.w))}×${n(s.r)}`).join(', ')+' '+u;
}
function hist(v,skip){const out=[];for(const s of S.sessions){if(s.id===skip)continue;const sets=[];for(const e of s.ex)if(e.v===v)sets.push(...e.sets);if(sets.length)out.push({t:s.start,sets})}return out.sort((a,b)=>b.t-a.t)}
function bestEver(v,skip){const h=hist(v,skip);return h.length?Math.max(...h.map(x=>best(x.sets,v))):null}

function target(m,v,cnt){
  const M=MV[m],V=VR[v],h=hist(v),step=stepOf(v),inv=V.k==='A',bw=V.k==='W',lo=M.lo,hi=M.hi;
  if(!h.length){
    let other=null;
    for(const x of M.vars){if(x===v)continue;const hh=hist(x);if(hh.length&&(!other||hh[0].t>other.t))other={v:x,...hh[0]}}
    return{sets:Array.from({length:cnt||3},()=>({w:bw?0:'',r:hi})),last:null,other,
      msg:bw?`Aim for ${hi} clean reps a set. Beat it next time.`:`First time on this one. Pick a weight you can move for ${hi} reps with 1–2 left in the tank. That's your baseline.`};
  }
  const L=h[0].sets,N=cnt||L.length,ws=L.map(s=>n(s.w));
  const top=inv?Math.min(...ws):Math.max(...ws),topSets=L.filter(s=>n(s.w)===top);
  let sets,msg;
  if(bw&&!top){sets=Array.from({length:N},(_,i)=>({w:0,r:n((L[i]||L.at(-1)).r)+1}));msg='Beat every set by one rep.'}
  else if(topSets.every(s=>n(s.r)>=hi)){const w=inv?Math.max(0,top-step):top+step;sets=Array.from({length:N},()=>({w,r:lo}));
    msg=inv?`You hit ${hi}+ on every set, so take ${step} ${U()} less assist. Start at ${lo} reps and build back up.`:`You hit ${hi}+ on every set, so add ${step} ${U()}. Start at ${lo} reps and build back up.`}
  else{sets=Array.from({length:N},(_,i)=>{const p=L[i]||L.at(-1);return{w:top,r:Math.min(hi,Math.max(lo,n(p.r)+1))}});
    msg=`Same weight, one more rep per set. When every set reaches ${hi}, the weight goes ${inv?'down':'up'}.`}
  const sc=h.slice(0,3).map(x=>best(x.sets,v));
  const stall=sc.length===3&&sc[0]<=sc[1]&&sc[1]<=sc[2];
  return{sets,last:h[0],msg,stall};
}

/* ---------- storage: this device first, your account when signed in ---------- */
const LS='gymlog.v1',LQ='gymlog.queue';
let Q=[];try{Q=JSON.parse(localStorage.getItem(LQ)||'[]')}catch{}
const ACC={ready:!cloud.configured,user:null,profile:null,recovery:false,mode:'signup',pendingAdd:null,msg:''};
function status(t){$('#status').textContent=t}
function mirror(){try{localStorage.setItem(LS,JSON.stringify({sessions:S.sessions,active:S.active,prefs:S.prefs}))}catch{}}
function loadLocal(){try{const d=JSON.parse(localStorage.getItem(LS)||'null');if(d){S.sessions=d.sessions||[];S.active=d.active||null;Object.assign(S.prefs,d.prefs||{})}}catch{}buildLib()}
function saveQ(){try{localStorage.setItem(LQ,JSON.stringify(Q))}catch{}}
function enqueue(op){Q=Q.filter(x=>!(x.t===op.t&&x.id===op.id));Q.push(op);saveQ();flush()}
let flushing=false;
async function flush(){
  if(flushing||!ACC.profile||!navigator.onLine)return syncStatus();
  flushing=true;syncStatus();
  try{while(Q.length){const op=Q[0];
    if(op.t==='p')await cloud.pushPrefs(S.prefs);
    else if(op.t==='w'){const s=S.sessions.find(x=>x.id===op.id);if(s)await cloud.pushWorkout(s,summarize(s))}
    else if(op.t==='d')await cloud.deleteWorkout(op.id);
    Q.shift();saveQ()}}
  catch(e){console.warn('sync',e)}
  flushing=false;syncStatus();
}
function syncStatus(){status(!cloud.configured?'Saved on this device':!ACC.ready?'Connecting…':!ACC.profile?'Not signed in':!navigator.onLine?'Offline, will sync':Q.length?'Syncing…':'Synced')}
setInterval(flush,30000);addEventListener('online',flush);addEventListener('offline',syncStatus);
const saveSession=s=>{mirror();enqueue({t:'w',id:s.id})};
const delSession=id=>{mirror();enqueue({t:'d',id})};
const savePrefs=()=>{mirror();enqueue({t:'p'})};
function saveActive(){mirror()}

/* What friends see in the feed: exercise names, set counts and PRs. Weights stay in the details. */
function summarize(s){
  const prior=S.sessions.filter(o=>o.start<s.start);
  const ex=s.ex.map(e=>{let pb=null;for(const o of prior)for(const oe of o.ex)if(oe.v===e.v){const b=best(oe.sets,e.v);pb=pb===null?b:Math.max(pb,b)}
    return{n:VR[e.v]?.name||e.v,g:MV[e.m]?.g||'',s:e.sets.length,pr:pb!==null&&best(e.sets,e.v)>pb}});
  const earned=achScan().earned,ach=Object.keys(earned).filter(id=>earned[id].sid===s.id);
  return{mins:Math.max(0,Math.round(((s.end||s.start)-s.start)/6e4)),sets:ex.reduce((x,e)=>x+e.s,0),prs:ex.filter(e=>e.pr).length,ex,ach};
}

/* ---------- account ---------- */
let curUid=null;
async function onUser(user){
  ACC.ready=true;ACC.user=user;
  if(!user){ACC.profile=null;curUid=null;syncStatus();route();return}
  if(curUid===user.id)return;curUid=user.id;
  try{ACC.profile=await cloud.myProfile();if(ACC.profile)await pullAndMerge()}catch(e){ACC.msg='Could not load your account: '+e.message}
  syncStatus();route();refreshSocial();
}
async function pullAndMerge(){
  const r=await cloud.pullMine();
  const ids=new Set(r.sessions.map(s=>s.id)),gone=new Set(Q.filter(x=>x.t==='d').map(x=>x.id));
  const localOnly=S.sessions.filter(s=>!ids.has(s.id));
  S.sessions=[...r.sessions.filter(s=>s&&s.id&&!gone.has(s.id)),...localOnly];
  if(r.prefs&&Object.keys(r.prefs).length&&!Q.some(x=>x.t==='p'))Object.assign(S.prefs,r.prefs);else Q.push({t:'p'});
  for(const s of localOnly)if(!Q.some(x=>x.t==='w'&&x.id===s.id))Q.push({t:'w',id:s.id});
  saveQ();buildLib();mirror();flush();
}
function initAccount(){
  const add=new URLSearchParams(location.search).get('add');
  if(add&&/^[a-z0-9_]{3,20}$/.test(add)){ACC.pendingAdd=add;history.replaceState(null,'',location.pathname+'#friends')}
  if(!cloud.configured){syncStatus();return}
  syncStatus();
  cloud.onAuth((ev,user)=>{if(ev==='PASSWORD_RECOVERY'){ACC.recovery=true;location.hash='#friends'}setTimeout(()=>onUser(user),0)});
}

/* ---------- achievements ---------- */
let achCache=null;
function achScan(){
  const key=S.sessions.length+'|'+(S.sessions.at(-1)?.id||'')+'|'+U();
  if(!achCache||achCache.key!==key)achCache={key,...scan(S.sessions,{best,fam:v=>FAM[VR[v]?.k]||'',group:m=>MV[m]?.g,vol,weekStart,unit:U()})};
  return achCache;
}
// Everything you've earned: from your history, plus friend badges and anything already saved to your account.
function myAch(){
  const out={...achScan().earned};
  for(const [id,t] of Object.entries(S.prefs.ach||{}))if(!out[id])out[id]={t};
  for(const r of SOC.ach)if(r.user_id===ACC.profile?.id&&!out[r.id])out[r.id]={t:+new Date(r.earned_at)};
  return out;
}
function achProgress(a){const st={...achScan().st,friends:SOC.fr.friends.length};return[Math.min(st[a.stat]||0,targetOf(a,U())),targetOf(a,U())]}
const achDate=t=>new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
function checkSocialAch(){
  if(!SOC.loaded)return;const have=myAch(),now=Date.now(),got=[];
  for(const a of ACH)if(a.stat==='friends'&&!have[a.id]&&SOC.fr.friends.length>=targetOf(a,U())){(S.prefs.ach||={})[a.id]=now;got.push(a)}
  if(got.length){savePrefs();toast('Achievement unlocked: '+got.map(a=>a.name).join(', '))}
}
async function syncAch(){
  if(!ACC.profile||!SOC.achOk)return;
  const mine=new Set(SOC.ach.filter(r=>r.user_id===ACC.profile.id).map(r=>r.id)),have=myAch();
  const missing=Object.entries(have).filter(([id])=>!mine.has(id)&&ACH_BY_ID[id]).map(([id,x])=>({id,t:x.t}));
  if(!missing.length)return;
  try{await cloud.pushAchievements(missing);for(const m of missing)SOC.ach.push({user_id:ACC.profile.id,id:m.id,earned_at:new Date(m.t).toISOString()})}catch(e){console.warn('achievements',e)}
}
function badgeGrid(earned,showLocked){
  return ACH_GROUPS.map(([g,label])=>{const list=ACH.filter(a=>a.g===g&&(showLocked||earned[a.id]));if(!list.length)return'';
    return`<div class="sec">${label}</div><div class="ach">${list.map(a=>{const e=earned[a.id];let sub;
      if(e)sub=esc(achDate(e.t));else{const [c,t]=achProgress(a);sub=t>1?`<span class="mini"><i style="width:${c/t*100}%"></i></span>${fmtN(c)} / ${fmtN(t)}`:'Locked'}
      return`<button class="badge${e?'':' locked'}" data-act="achinfo" data-id="${a.id}" data-own="${showLocked?1:''}">${medal(a,!!e)}<b>${esc(a.name)}</b><span>${sub}</span></button>`}).join('')}</div>`}).join('');
}
function vAchievements(){
  const e=myAch(),n=Object.keys(e).filter(id=>ACH_BY_ID[id]).length;
  return`<div class="card"><div class="row"><h2 class="sp">Achievements</h2><span class="num" style="font-size:28px">${n}<span class="muted" style="font-size:18px"> / ${ACH.length}</span></span></div>
   <p class="muted small">${ACC.profile?'Friends see these on your profile and when you unlock a new one.':'Create an account on the Friends tab to share these with friends.'}</p>${badgeGrid(e,true)}</div>`;
}
function vNextAch(){
  const e=myAch(),got=Object.keys(e).filter(id=>ACH_BY_ID[id]).length;
  let next=ACH.filter(a=>!e[a.id]&&a.stat!=='friends'&&targetOf(a,U())>1).map(a=>{const [c,t]=achProgress(a);return{a,c,t,f:c/t}}).filter(x=>x.f>0).sort((x,y)=>y.f-x.f).slice(0,2);
  if(!next.length)next=ACH.filter(a=>!e[a.id]&&a.stat!=='friends').slice(0,2).map(a=>{const [c,t]=achProgress(a);return{a,c,t,f:c/t}});
  return`<div class="card nexta"><div class="row"><h3 class="sp">Achievements</h3><span class="muted small">${got} of ${ACH.length}</span><a class="btnlink sm" href="#achievements">See all</a></div>${next.map(x=>`<button class="who" style="width:100%;background:none;text-align:left;padding:10px 0" data-act="achinfo" data-id="${x.a.id}" data-own="1">${medal(x.a,false,'sm')}<span class="sp"><b>${esc(x.a.name)}</b><br><span class="muted small">${esc(descOf(x.a,U()))}</span>${x.t>1?`<span class="mini" style="margin-top:6px"><i style="width:${x.f*100}%"></i></span>`:""}</span><span class="small muted">${x.t>1?fmtN(x.c)+" / "+fmtN(x.t):""}</span></button>`).join('')}</div>`;
}

/* ---------- friends ---------- */
const SOC={ach:[],achOk:false,at:0,loaded:false,fr:{friends:[],incoming:[],outgoing:[]},feed:[],nudged:new Set(),inbox:[],err:'',busy:false};
async function refreshSocial(){
  if(!ACC.profile||SOC.busy)return;SOC.busy=true;
  try{const [fr,feed,sent,inbox]=await Promise.all([cloud.friendList(),cloud.feed(Date.now()-182*864e5),cloud.nudgesSentToday(),cloud.unseenNudges()]);
    Object.assign(SOC,{fr,feed,nudged:new Set(sent),inbox,loaded:true,err:'',at:Date.now()})}
  catch(e){SOC.err=e.message}
  try{SOC.ach=await cloud.visibleAchievements();SOC.achOk=true}catch(e){SOC.achOk=false;console.warn('achievements unavailable',e.message)}
  checkSocialAch();await syncAch();
  SOC.busy=false;
  if(cur()==='friends'||(cur()==='today'&&!S.active)){const y=scrollY;route();scrollTo(0,y)}
}
setInterval(()=>{if(document.visibilityState==='visible')refreshSocial()},120000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){refreshSocial();flush()}});
const people=()=>{const m={};if(ACC.profile)m[ACC.profile.id]=ACC.profile;for(const p of SOC.fr.friends)m[p.id]=p;return m};
const nameOf=p=>p?(p.display_name||'@'+p.username):'Someone';
function streakOf(times){const weeks=new Set(times.map(weekStart)),wk=weekStart(Date.now());let n=0,w=weeks.has(wk)?wk:weekStart(wk-864e5);while(weeks.has(w)){n++;w=weekStart(w-864e5)}return n}
/* ---------- ui helpers ---------- */
let toastT;
function toast(msg,undo){const el=$('#toast');clearTimeout(toastT);el.innerHTML=`<div class="toast" role="status"><span>${esc(msg)}</span>${undo?'<button data-act="undo">Undo</button>':''}</div>`;toast.undo=undo;toastT=setTimeout(()=>{el.innerHTML='';toast.undo=null},6000)}
function sheet(html){$('#ovl').innerHTML=html?`<div class="ov" data-act="closeov"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`:'';if(html)$('#ovl .sheet button, #ovl .sheet input')?.focus({preventScroll:true})}
function ask(q,yes,label='Yes'){ask.fn=yes;sheet(`<h3>${esc(q)}</h3><div class="row" style="margin-top:16px"><button class="ghost" data-act="closeov">Cancel</button><button class="pri" data-act="askyes">${esc(label)}</button></div>`)}
const kindTag=v=>`<span class="tag k">${esc(KIND[VR[v]?.k]||'')}</span>`;
const thumb=v=>hasFigure(v)?figureSVG(v):'';
const akaOf=v=>INFO[v]?.[0]||'';
// The exercise info sheet: a large moving diagram, other names, and how to do it. back: 'swap:<i>' returns to the swap list.
function exInfo(v,back=''){
  const V=VR[v];if(!V)return;const M=MV[V.m]||Object.values(MV).find(m=>m.vars.includes(v)),I=INFO[v];
  sheet(`<div class="figbig">${hasFigure(v)?figureSVG(v,'anim'):`<p class="muted small">No diagram for your own versions yet.</p>`}</div>
  <h3>${esc(V.name)}</h3><p class="muted small" style="margin:2px 0 10px">${esc(KIND[V.k]||'')}${M?` · ${esc(M.g)} · ${esc(M.name)}`:''}</p>
  ${I?`<p style="margin:0 0 8px"><b>Also called:</b> ${esc(I[0])}</p><p style="margin:0 0 8px">${esc(I[1])}</p>`:''}
  ${hasFigure(v)?`<p class="muted small" style="margin:0">Faded figure: where you start. Solid: where you finish. Orange: the part that moves.</p>`:''}
  <div class="row" style="margin-top:16px"><span class="sp"></span>${back?`<button class="ghost" data-act="exback" data-back="${esc(back)}">Back</button>`:''}<button class="ghost" data-act="closeov">Close</button></div>`);
}

/* ---------- stats ---------- */
function weekStart(t){const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()}
function vol(s){let x=0;for(const e of s.ex){const k=VR[e.v]?.k;if(k==='A')continue;for(const z of e.sets)x+=n(z.w)*n(z.r)}return x}
function stats(){
  const now=Date.now(),wk=weekStart(now),streak=streakOf(S.sessions.map(s=>s.start));
  let prs=0;
  for(const s of S.sessions){if(now-s.start>30*864e5)continue;for(const e of s.ex){const prev=S.sessions.filter(o=>o.start<s.start);let pb=null;for(const o of prev)for(const oe of o.ex)if(oe.v===e.v){const b=best(oe.sets,e.v);pb=pb===null?b:Math.max(pb,b)}if(pb!==null&&best(e.sets,e.v)>pb)prs++}}
  return{week:S.sessions.filter(s=>s.start>=wk).length,streak,total:S.sessions.length,prs};
}

/* ---------- views ---------- */
const plan=()=>S.prefs.plan&&SPLITS[S.prefs.plan.days]?S.prefs.plan:null;
const split=()=>{const p=plan();return p&&(SPLITS[p.days].find(x=>x[0]===p.split)||SPLITS[p.days][0])};
const eqOK=v=>(S.prefs.equip||EQUIP_DEF).includes(VR[v].k);
function weekNo(){const p=plan();return p?Math.max(0,Math.round((weekStart(Date.now())-weekStart(p.start))/(7*864e5))):0}
const blockNo=()=>Math.floor(weekNo()/4);
function pickVer(m){
  const M=MV[m],ok=M.vars.filter(eqOK),pool=ok.length?ok:M.vars,last=S.prefs.last[m];
  if(plan()&&S.prefs.rotate!==false){
    if(last&&pool.includes(last)&&(S.prefs.lastB||{})[m]===blockNo())return last;
    const weighted=pool.filter(v=>VR[v].k!=='W'),rot=(weighted.length?weighted:pool).slice(0,3);
    return rot[blockNo()%rot.length];
  }
  return last&&pool.includes(last)?last:pool[0];
}
function dayMoves(key){const w=weekNo(),bl=blockNo(),used=new Set(),out=[];
  DAYS[key][1].forEach((opts,i)=>{const st=(i<2?bl:w)%opts.length;for(let j=0;j<opts.length;j++){const m=opts[(st+j)%opts.length];if(MV[m]&&!used.has(m)){used.add(m);out.push(m);break}}});return out}
function groupSets(){const wk=weekStart(Date.now()),c={},lastT={};GROUPS.forEach(g=>{c[g]=0;lastT[g]=0});
  for(const s of S.sessions)for(const e of s.ex){const g=MV[e.m]?.g;if(!g)continue;if(s.start>=wk)c[g]+=e.sets.length;lastT[g]=Math.max(lastT[g],s.start)}
  if(S.active)for(const e of S.active.ex){const g=MV[e.m]?.g;if(g){const d=e.sets.filter(x=>x.d).length;c[g]+=d;if(d)lastT[g]=Date.now()}}
  return{c,lastT}}
function newEx(m,v,cnt){v=v||pickVer(m);const t=target(m,v,cnt);return{k:uid(),m,v,sets:t.sets.map(s=>({w:s.w,r:s.r,d:false}))}}
// Workout time that counts: the clock stops while the workout is paused.
const activeMs=a=>Math.max(0,(a.paused||Date.now())-a.start-(a.pausedMs||0));
function pauseWorkout(){const a=S.active;if(!a||a.paused)return;a.paused=Date.now();if(S.rest){a.restLeft=Math.max(0,S.rest.end-Date.now());a.restLen=S.rest.len;S.rest=null}saveActive();route()}
function resumeWorkout(){const a=S.active;if(!a||!a.paused)return;a.pausedMs=(a.pausedMs||0)+Date.now()-a.paused;delete a.paused;if(a.restLeft>0)S.rest={end:Date.now()+a.restLeft,len:a.restLen||90};delete a.restLeft;delete a.restLen;saveActive();route()}
function startWorkout(name,moves,pd){S.active={id:'s'+uid(),name,start:Date.now(),...(pd!=null?{plan:pd,split:plan().split}:{}),ex:moves.filter(m=>MV[m]).map(m=>newEx(m))};saveActive();route()}
function nextTpl(){const last=[...S.sessions].sort((a,b)=>b.start-a.start)[0];const cyc=['Push','Pull','Legs'];if(!last)return'Full body';const i=cyc.indexOf(last.name);return i>=0?cyc[(i+1)%3]:last.name==='Upper'?'Lower':last.name==='Lower'?'Upper':'Push'}

function vToday(){
  if(!S.active){
    const st=stats(),rec=nextTpl(),sorted=[...S.sessions].sort((a,b)=>b.start-a.start);
    const lastOf=name=>sorted.find(s=>s.name===name);
    return`${vBanners()}<div class="hero">
      <div class="stat"><div class="num">${st.week}</div><div>workouts this week</div></div>
      <div class="stat"><div class="num">${st.streak}</div><div>week streak</div></div>
      <div class="stat"><div class="num">${st.prs}</div><div>PRs in 30 days</div></div>
      <div class="stat"><div class="num">${st.total}</div><div>workouts logged</div></div></div>
      ${vNextAch()}
      ${vPlan()}
      ${vBalance()}
      <details ${plan()?'':'open'} style="margin-top:22px"><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center"><h2 style="font-size:26px">${plan()?'Other workouts':'Or pick a single workout'}</h2></summary>
      <div class="grid">${TPL.map(([name,ms])=>{const l=lastOf(name);return`<button class="tpl${name===rec?' rec':''}" data-act="tpl" data-n="${esc(name)}">
        <div class="row"><b>${esc(name)}</b>${name===rec?'<span class="tag">Up next</span>':''}</div>
        <span>${ms.map(m=>esc(MV[m].name)).join(' · ')}</span>
        <span>${l?'Last done '+esc(day(l.start)):'Not done yet'}</span></button>`}).join('')}
        <button class="tpl" data-act="tpl" data-n=""><b>Empty workout</b><span>Add exercises as you go.</span></button></div></details>`;
  }
  const a=S.active;
  return`<div class="wk"><div class="row"><input id="wname" aria-label="Workout name" value="${esc(a.name)}"><span class="sp"></span><span class="muted" id="elapsed"></span>${a.paused?`<button class="pri sm" data-act="resume">▶ Resume</button>`:`<button class="ghost sm" data-act="pause" aria-label="Pause workout">❚❚ Pause</button>`}</div>
    ${a.paused?`<div class="paused" role="status"><b>Workout paused.</b> The clock is stopped and everything you've logged is saved, even if you close the app. Tap Resume when you're back.</div>`:''}
    <div class="row" style="margin-top:8px"><button class="ghost sm" data-act="cancel">Discard</button><span class="sp"></span><button class="ghost sm" data-act="add">Add exercise</button><button class="pri sm" data-act="finish">Finish workout</button></div></div>
    ${a.ex.map((e,i)=>card(e,i)).join('')||'<div class="empty muted">No exercises yet.</div>'}
    <button class="ghost" style="width:100%" data-act="add">Add exercise</button>`;
}
function vPlan(){
  const p=plan(),sp=split(),opts=p?SPLITS[p.days]:[];
  let h=`<div class="card"><h2>Your plan</h2><p class="muted" style="margin:6px 0 10px">How many days a week do you train? You'll get a split built for that, and the exercises rotate so you don't get stuck on the same machines.</p>
   <div class="row" role="group" aria-label="Days per week">${[2,3,4,5,6].map(d=>`<button class="${p&&p.days===d?'pri':'ghost'}" aria-pressed="${!!(p&&p.days===d)}" data-act="pdays" data-d="${d}">${d} days</button>`).join('')}</div>`;
  if(!p)return h+'</div>';
  if(opts.length>1)h+=`<div class="row" style="margin-top:10px" role="group" aria-label="Split">${opts.map(o=>`<button class="sm ${o[0]===sp[0]?'swap':'ghost'}" data-act="psplit" data-s="${o[0]}">${esc(o[1])}</button>`).join('')}</div>`;
  const w=weekNo(),left=4-w%4,wk=weekStart(Date.now());
  h+=`<p style="margin:10px 0 4px">${esc(sp[3])}</p><p class="muted small" style="margin:0 0 12px">Week ${w+1} of your plan. Extra exercises change every week; your main lifts${S.prefs.rotate!==false?' and the machine or weight you do them on':''} change in ${left} week${left>1?'s':''}, when a new 4-week block starts.</p>
   <div class="grid">${sp[2].map((key,i)=>{const done=S.sessions.some(s=>s.plan===i&&s.split===sp[0]&&s.start>=wk),nx=i===(p.next||0)%sp[2].length;
     return`<button class="tpl${nx?' rec':''}" data-act="pday" data-i="${i}"><div class="row"><b>Day ${i+1} · ${esc(DAYS[key][0])}</b>${nx?'<span class="tag">Up next</span>':''}${done?'<span class="tag g">Done this week</span>':''}</div>
     <span>${dayMoves(key).map(m=>esc(VR[pickVer(m)].name)).join(' · ')}</span></button>`}).join('')}</div></div>`;
  return h;
}
function vBalance(){
  if(!S.sessions.length)return'';
  const {c,lastT}=groupSets(),now=Date.now();
  const first=Math.min(...S.sessions.map(s=>s.start)),stale=now-first>10*864e5?GROUPS.filter(g=>now-lastT[g]>10*864e5):[];
  return`<div class="card"><h2>This week by muscle</h2><p class="muted small">Finished sets per muscle group since Monday. About 10 a week per group is a solid target for growth.</p>
  ${GROUPS.map(g=>`<div class="vb"><span>${g}</span><i class="${c[g]?'':'z'}" style="width:${c[g]?Math.min(100,c[g]/10*100):100}%;${c[g]>=10?'background:var(--good)':''}"></i><span>${c[g]} / 10 sets</span></div>`).join('')}
  ${stale.length?`<p class="small" style="margin:10px 0 0"><b style="color:var(--acc2)">Falling behind:</b> ${stale.map(esc).join(', ')} not trained in 10+ days.</p>`:''}</div>`;
}
function card(e,i){
  const M=MV[e.m],V=VR[e.v];if(!M||!V)return'';
  const t=target(e.m,e.v,e.sets.length),k=V.k,u=U(),pb=bestEver(e.v);
  let run=-1;
  const wl=k==='A'?`${u} assist`:k==='W'?`+${u}`:u;
  const rows=e.sets.map((s,j)=>{let pr='';if(s.d&&pb!==null){const b=best([s],e.v);if(b>pb&&b>run){pr='<span class="pr">PR</span>';run=b}}
    return`<tr class="${s.d?'done':''}"><td>${j+1}</td><td><input inputmode="decimal" type="number" step="any" min="0" aria-label="Set ${j+1} weight" data-f="w" data-i="${i}" data-j="${j}" value="${esc(s.w)}" placeholder="${k==='W'?'0':'–'}"></td>
    <td><input inputmode="numeric" type="number" min="0" aria-label="Set ${j+1} reps" data-f="r" data-i="${i}" data-j="${j}" value="${esc(s.r)}"></td>
    <td><button class="chk${s.d?' on':''}" aria-label="Set ${j+1} done" aria-pressed="${s.d}" data-act="done" data-i="${i}" data-j="${j}">✓</button>${pr}</td></tr>`}).join('');
  const goal=t.last?`<b>Today:</b> ${esc(fmtSets(t.sets,e.v))} <span class="muted">· last ${esc(day(t.last.t))}: ${esc(fmtSets(t.last.sets,e.v))}</span>`:
    `<b>New exercise.</b>${t.other?` <span class="muted">Last on ${esc(VR[t.other.v].name)} (${esc(day(t.other.t))}): ${esc(fmtSets(t.other.sets,t.other.v))}</span>`:''}`;
  const doneSets=e.sets.filter(s=>s.d);
  const now=doneSets.length&&k!=='A'?doneSets.reduce((x,s)=>x+n(s.w)*n(s.r),0):0;
  const lastV=t.last&&k!=='A'?t.last.sets.reduce((x,s)=>x+n(s.w)*n(s.r),0):0;
  const steps=[...new Set([STEP[u][k],2.5,5,10,15,20,stepOf(e.v)])].sort((a,b)=>a-b);
  return`<article class="ex"><header>${hasFigure(e.v)?`<button class="figbtn" data-act="exinfo" data-v="${esc(e.v)}" aria-label="What is ${esc(V.name)}?">${thumb(e.v)}</button>`:''}<div class="sp"><div class="grp">${esc(M.g)} · ${esc(M.name)} · ${M.lo}–${M.hi} reps</div><h3>${esc(V.name)}</h3>${hasFigure(e.v)?`<button class="linkish small" data-act="exinfo" data-v="${esc(e.v)}">How to do it</button>`:''}</div>
    <button class="swap sm" data-act="swap" data-i="${i}">⇄ Swap</button></header>
    <div class="tgt">${goal}<p>${esc(t.msg)}${t.stall?' <b>Stuck for 3 sessions.</b> Try a swap to another version for a few weeks, or drop about 10% and build back.':''}</p></div>
    <table class="sets"><thead><tr><th>Set</th><th>${esc(wl)}</th><th>Reps</th><th>Done</th></tr></thead><tbody>${rows}</tbody></table>
    ${now&&lastV?`<div class="small ${now>=lastV?'':'muted'}" style="${now>=lastV?'color:var(--good);font-weight:600':''}">Volume ${fmtN(now)} ${u} of last time's ${fmtN(lastV)}${now>lastV?' — beat it':''}</div>`:''}
    <div class="row"><button class="ghost sm" data-act="addset" data-i="${i}">+ Set</button><button class="ghost sm" data-act="rmset" data-i="${i}">− Set</button>
    <label class="row small" style="display:flex;gap:6px">Step <select class="sm" style="width:auto;min-height:36px" data-act-change="step" data-i="${i}" aria-label="Weight step">${steps.map(s=>`<option ${s===stepOf(e.v)?'selected':''}>${s}</option>`).join('')}</select></label>
    <span class="sp"></span><button class="ghost sm" data-act="up" data-i="${i}" aria-label="Move up">↑</button><button class="ghost sm" data-act="rmex" data-i="${i}">Remove</button></div></article>`;
}
function swapSheet(i){
  const e=S.active.ex[i],M=MV[e.m],fams=['Machines','Free weights','Bodyweight'];
  const anyDone=e.sets.some(s=>s.d);
  sheet(`<h3>Swap ${esc(M.name)}</h3><p class="muted small">${anyDone?'Sets you already finished stay logged on the current version; the rest move to the new one.':'Your target is worked out from your history on whichever version you pick.'}</p>
  ${fams.map(f=>{const vs=M.vars.filter(v=>FAM[VR[v].k]===f);if(!vs.length)return'';return`<div class="sec">${f}</div>`+vs.map(v=>{const h=hist(v)[0];
    return`<div class="optw"><button class="opt${v===e.v?' cur':''}" data-act="pick" data-i="${i}" data-v="${esc(v)}">${thumb(v)}<span class="sp">${esc(VR[v].name)}${akaOf(v)?`<small>Also: ${esc(akaOf(v))}</small>`:''}<small>${h?'Last '+esc(day(h.t))+': '+esc(fmtSets(h.sets,v)):'Not logged yet'}</small></span>${kindTag(v)}</button>${hasFigure(v)?`<button class="ghost sm info" data-act="exinfo" data-v="${esc(v)}" data-back="swap:${i}" aria-label="How to do ${esc(VR[v].name)}">?</button>`:''}</div>`}).join('')}).join('')}
  <div class="row" style="margin-top:16px"><a href="#library" data-act="closeov" class="small" style="color:var(--acc2)">Add your own version</a><span class="sp"></span><button class="ghost" data-act="closeov">Close</button></div>`);
}
function addSheet(q=''){
  sheet(`<h3>Add exercise</h3><input id="q" placeholder="Search, e.g. curl, leg or pec deck" value="${esc(q)}" aria-label="Search exercises" style="margin:8px 0"><div id="qlist">${addList(q)}</div>`);
  const el=$('#q');el.focus();el.setSelectionRange(q.length,q.length);
}
function addList(q){q=q.trim().toLowerCase();
  return GROUPS.map(g=>{const ms=Object.values(MV).filter(m=>m.g===g&&(!q||m.name.toLowerCase().includes(q)||m.vars.some(v=>VR[v].name.toLowerCase().includes(q)||akaOf(v).toLowerCase().includes(q))));
    return ms.length?`<div class="sec">${g}</div>`+ms.map(m=>{const v=S.prefs.last[m.id]||m.vars[0];const hit=q&&m.vars.find(x=>!m.name.toLowerCase().includes(q)&&!VR[x].name.toLowerCase().includes(q)&&akaOf(x).toLowerCase().includes(q));
      return`<button class="opt" data-act="addm" data-m="${esc(m.id)}">${thumb(hit||v)}<span class="sp">${esc(m.name)}${hit?`<small>Matches ${esc(VR[hit].name)}: ${esc(akaOf(hit))}</small>`:''}<small>${esc(VR[v]?.name||'')}</small></span><span class="muted small">${m.vars.length} versions</span></button>`}).join(''):''}).join('')||'<p class="muted">Nothing matches. Add it under Exercises.</p>';}

function vHistory(){
  const ss=[...S.sessions].sort((a,b)=>b.start-a.start);
  if(!ss.length)return`<h2>History</h2><div class="empty"><p class="muted">Finished workouts land here, with every set, swap and PR.</p><a href="#today">Start your first workout</a></div>`;
  return`<h2 style="margin-bottom:14px">History</h2>`+ss.map(s=>{const mins=Math.round((s.end-s.start)/6e4),sets=s.ex.reduce((x,e)=>x+e.sets.length,0);
    return`<div class="hist"><div class="row"><h3>${esc(s.name||'Workout')}</h3><span class="muted small">${esc(dayL(s.start))}</span><span class="sp"></span><button class="ghost sm" data-act="delsess" data-id="${esc(s.id)}">Delete</button></div>
    <div class="muted small">${mins} min · ${sets} sets · ${fmtN(vol(s))} ${U()} volume</div>
    <ul>${s.ex.map(e=>`<li>${esc(VR[e.v]?.name||e.v)} <span>${esc(fmtSets(e.sets,e.v))}</span></li>`).join('')}</ul></div>`}).join('');
}

let selM=null;
function vProgress(){
  if(!S.sessions.length)return`<h2>Progress</h2><div class="empty"><p class="muted">Log a workout and your strength charts, weekly volume and records show up here.</p><a href="#today">Start a workout</a></div>${vAchievements()}`;
  const st=stats(),used=new Set();for(const s of S.sessions)for(const e of s.ex)if(MV[e.m])used.add(e.m);
  const ms=[...used];if(!selM||!used.has(selM))selM=ms[0];
  const wk=weekStart(Date.now());
  const realW=Array.from({length:8},(_,i)=>{const d=new Date(wk);d.setDate(d.getDate()-(7-i)*7);return d.getTime()});
  const wv=realW.map(w=>({w,v:S.sessions.filter(s=>weekStart(s.start)===w).reduce((x,s)=>x+vol(s),0)}));
  const mx=Math.max(1,...wv.map(x=>x.v));
  const M=MV[selM];
  const rowsV=M.vars.map(v=>{const h=hist(v);if(!h.length)return'';const k=VR[v].k;let bs=null,bv=-1e9;for(const x of h)for(const s of x.sets){const b=best([s],v);if(b>bv){bv=b;bs=s}}
    return`<tr><td>${esc(VR[v].name)}</td><td>${esc(KIND[k])}</td><td>${esc(fmtSets([bs],v).replace(/^1 × /,''))}</td><td>${k==='A'||k==='W'?'–':fmtN(e1(n(bs.w),n(bs.r)))+' '+U()}</td><td>${h.length}</td></tr>`}).join('');
  return`<div class="hero">
      <div class="stat"><div class="num">${st.total}</div><div>workouts logged</div></div>
      <div class="stat"><div class="num">${st.streak}</div><div>weeks in a row</div></div>
      <div class="stat"><div class="num">${st.prs}</div><div>PRs in 30 days</div></div></div>
    ${vAchievements()}
    <div class="card"><div class="row"><h2 class="sp">Strength by exercise</h2>
    <select id="selm" aria-label="Exercise" style="width:auto">${ms.map(m=>`<option value="${esc(m)}" ${m===selM?'selected':''}>${esc(MV[m].name)}</option>`).join('')}</select></div>
    <p class="muted small">Estimated one-rep max for each version you've logged, so you can see machine and free-weight progress side by side.</p>
    <svg id="chart" role="img" aria-label="Estimated one-rep max over time"></svg>
    <div class="scroll"><table class="stack" style="margin-top:10px;font-size:15px"><thead><tr><th style="text-align:left">Version</th><th style="text-align:left">Type</th><th style="text-align:left">Best set</th><th style="text-align:left">Est. 1RM</th><th style="text-align:left">Sessions</th></tr></thead><tbody>${rowsV}</tbody></table></div></div>
    <div class="card"><h2>Weekly volume</h2><p class="muted small">Weight × reps across every set, last 8 weeks.</p>
    ${wv.map(x=>`<div class="vb"><span>${esc(day(x.w))}</span><i class="${x.v?'':'z'}" style="width:${x.v?Math.max(2,x.v/mx*100):100}%"></i><span>${x.v?fmtN(x.v):'–'}</span></div>`).join('')}</div>`;
}
function drawChart(){
  const svg=$('#chart');if(!svg||!selM)return;
  const W=svg.clientWidth,H=260,M=MV[selM];
  const cols=['var(--acc)','var(--ink)','var(--blue)','var(--good)','var(--mut)'];
  const series=M.vars.filter(v=>!['A','W'].includes(VR[v].k)).map(v=>({v,pts:hist(v).map(x=>({t:x.t,y:best(x.sets,v)})).sort((a,b)=>a.t-b.t)})).filter(s=>s.pts.length);
  if(!series.length){svg.innerHTML=`<text x="${W/2}" y="${H/2}" text-anchor="middle" fill="var(--mut)" font-size="14">Charts show weighted versions only.</text>`;return}
  const all=series.flatMap(s=>s.pts),t0=Math.min(...all.map(p=>p.t)),t1=Math.max(...all.map(p=>p.t));
  let y0=Math.min(...all.map(p=>p.y)),y1=Math.max(...all.map(p=>p.y));const pad=Math.max(5,(y1-y0)*.15);y0=Math.max(0,y0-pad);y1+=pad;
  const gw=Math.min(150,W*.36),L=40,R=W-gw-8,T=12,B=H-26;
  const X=t=>t1===t0?(L+R)/2:L+(t-t0)/(t1-t0)*(R-L),Y=y=>B-(y-y0)/(y1-y0)*(B-T);
  let g='';
  for(let i=0;i<=3;i++){const y=y0+(y1-y0)*i/3;g+=`<line x1="${L}" x2="${R}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--line)"/><text x="${L-6}" y="${Y(y)+4}" text-anchor="end" font-size="12" fill="var(--mut)">${Math.round(y)}</text>`}
  g+=`<text x="${L}" y="${H-6}" font-size="12" fill="var(--mut)">${esc(day(t0))}</text>`;if(t1!==t0)g+=`<text x="${R}" y="${H-6}" font-size="12" fill="var(--mut)" text-anchor="end">${esc(day(t1))}</text>`;
  const labs=series.map((s,i)=>({i,y:Y(s.pts.at(-1).y)})).sort((a,b)=>a.y-b.y);
  for(let i=1;i<labs.length;i++)if(labs[i].y-labs[i-1].y<30)labs[i].y=labs[i-1].y+30;
  series.forEach((s,i)=>{const c=cols[i%cols.length];g+=`<polyline fill="none" stroke="${c}" stroke-width="2.5" points="${s.pts.map(p=>X(p.t)+','+Y(p.y)).join(' ')}"/>`+s.pts.map(p=>`<circle cx="${X(p.t)}" cy="${Y(p.y)}" r="3.5" fill="${c}"/>`).join('');
    const ly=labs.find(l=>l.i===i).y,lp=s.pts.at(-1),nm=VR[s.v].name;
    g+=`<line x1="${X(lp.t)}" y1="${Y(lp.y)}" x2="${R+8}" y2="${ly}" stroke="${c}" stroke-dasharray="2 3"/><text x="${R+12}" y="${ly}" font-size="12" fill="var(--ink)"><tspan font-weight="600">${Math.round(lp.y)} ${U()}</tspan><tspan x="${R+12}" dy="14" fill="var(--mut)">${esc(nm.length>20?nm.slice(0,19)+'…':nm)}</tspan></text>`});
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.innerHTML=g;
}
const chartRO=new ResizeObserver(()=>drawChart());

function vLibrary(){
  const moves=Object.values(MV);
  return`${vAccountCard()}<h2>Exercises</h2><p class="muted">Every exercise is a movement with several versions. Swapping keeps a separate history per version, so a machine number never gets mixed up with a dumbbell one. Tap a version to see a diagram and the other names it goes by.</p>
  ${GROUPS.map(g=>`<div class="sec">${g}</div>`+moves.filter(m=>m.g===g).map(m=>`<div class="mv"><b>${esc(m.name)}</b> <span class="muted small">${m.lo}–${m.hi} reps</span>
    <div class="row">${m.vars.map(v=>`<span class="tag k" title="${esc(KIND[VR[v].k])}">${VR[v].custom?esc(VR[v].name):`<button class="chipbtn" data-act="exinfo" data-v="${esc(v)}">${esc(VR[v].name)}</button>`}${VR[v].custom?` <button class="sm" style="min-height:24px;padding:0 4px;background:transparent" data-act="delvar" data-v="${esc(v)}" aria-label="Delete ${esc(VR[v].name)}">×</button>`:''}</span>`).join('')}</div></div>`).join('')).join('')}
  <div class="card" style="margin-top:24px"><h2>Add your own</h2><p class="muted small">A machine your gym has that isn't listed, or a new movement entirely.</p>
  <form id="cf" style="display:grid;gap:10px">
   <label>Name<input id="cname" required placeholder="e.g. Plate-loaded incline press"></label>
   <label>Type<select id="ckind">${Object.entries(KIND).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
   <label>Version of<select id="cmove"><option value="">A new movement…</option>${moves.map(m=>`<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('')}</select></label>
   <div id="newm" class="grid"><label>Muscle group<select id="cgroup">${GROUPS.map(g=>`<option>${g}</option>`).join('')}</select></label>
     <label>Rep range low<input id="clo" type="number" inputmode="numeric" value="8"></label><label>Rep range high<input id="chi" type="number" inputmode="numeric" value="12"></label></div>
   <button class="pri">Add exercise</button></form></div>
  <div class="card"><h2>Settings</h2><div class="grid" style="margin-top:10px">
   <label>Units<select id="unit"><option value="lb" ${U()==='lb'?'selected':''}>Pounds (lb)</option><option value="kg" ${U()==='kg'?'selected':''}>Kilograms (kg)</option></select></label>
   <label>Rest timer (seconds)<input id="restsec" type="number" inputmode="numeric" value="${esc(S.prefs.rest)}"></label></div>
   <div class="row" style="margin-top:8px"><label class="row" style="display:flex;color:var(--ink);font-size:15px;min-height:44px;margin-right:10px"><input type="checkbox" id="restsnd" ${S.prefs.restSound!==false?'checked':''}> Sound when rest is over</label>
   <label class="row" style="display:flex;color:var(--ink);font-size:15px;min-height:44px;margin-right:10px"><input type="checkbox" id="restvibe" ${S.prefs.restVibe!==false?'checked':''}> Vibrate (Android)</label>
   <button class="ghost sm" data-act="testchime">Test</button></div>
   <fieldset style="border:1px solid var(--line);border-radius:12px;margin:14px 0 0;padding:10px 14px"><legend class="small muted">Equipment I use</legend>
   <div class="row">${Object.entries(KIND).map(([k,v])=>`<label class="row" style="display:flex;color:var(--ink);font-size:15px;min-height:44px;margin-right:10px"><input type="checkbox" id="eq-${k}" ${(S.prefs.equip||EQUIP_DEF).includes(k)?'checked':''}> ${v}</label>`).join('')}</div>
   <p class="muted small" style="margin:4px 0 0">Your plan only picks versions you've ticked. You can still swap to anything.</p></fieldset>
   <label class="row" style="display:flex;color:var(--ink);font-size:15px;min-height:44px;margin-top:8px"><input type="checkbox" id="rot" ${S.prefs.rotate!==false?'checked':''}> Switch the machine or weight for each lift every 4 weeks</label>
   <p class="muted small">Changing units only changes labels and step sizes; numbers you've logged stay as entered.</p>
   <div class="row"><button class="ghost" data-act="export">Copy my data</button><button class="ghost" data-act="import">Import data</button></div></div>`;
}

/* ---------- routing / render ---------- */
const VIEWS={today:vToday,friends:vFriends,history:vHistory,progress:vProgress,library:vLibrary,achievements:()=>vAchievements()};
function cur(){const h=location.hash.slice(1);return VIEWS[h]?h:'today'}
function route(){
  const v=cur();
  const nv=v==='achievements'?'progress':v;document.querySelectorAll('nav a').forEach(a=>a.toggleAttribute('aria-current',a.getAttribute('href')==='#'+nv));
  chartRO.disconnect();
  $('#view').innerHTML=VIEWS[v]();
  if(v==='progress'&&$('#chart'))chartRO.observe($('#chart'));
  if(v==='friends'&&ACC.profile&&Date.now()-SOC.at>10000)refreshSocial();
  tick();
}
window.addEventListener('hashchange',()=>{route();scrollTo(0,0)});

/* ---------- timers ---------- */
// Rest-over chime, made with Web Audio so there is no sound file. Phones only allow audio after a tap,
// so the audio is unlocked when a set is ticked (or the test button is pressed).
let actx=null;
function audioUnlock(){try{if(navigator.audioSession)navigator.audioSession.type='transient';actx=actx||new (window.AudioContext||window.webkitAudioContext)();if(actx.state!=='running')actx.resume()}catch{}}
function chime(){
  if(S.prefs.restSound!==false&&actx){try{if(actx.state!=='running')actx.resume();const t0=actx.currentTime+.02;
    for(const [f,dt] of [[880,0],[1318.5,.18],[1760,.36]]){const o=actx.createOscillator(),g=actx.createGain();o.type='sine';o.frequency.value=f;
      g.gain.setValueAtTime(0,t0+dt);g.gain.linearRampToValueAtTime(.35,t0+dt+.015);g.gain.exponentialRampToValueAtTime(.001,t0+dt+.45);o.connect(g).connect(actx.destination);o.start(t0+dt);o.stop(t0+dt+.5)}}catch{}}
  if(S.prefs.restVibe!==false)try{navigator.vibrate?.([200,100,200])}catch{}
}
function mmss(s){s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function tick(){
  const el=$('#elapsed');if(el&&S.active)el.textContent=(S.active.paused?'Paused · ':'')+mmss(activeMs(S.active)/1000);
  const r=S.rest,box=$('#rest');
  if(!r){if(box.innerHTML)box.innerHTML='';return}
  const left=(r.end-Date.now())/1000;
  if(left<=0&&!r.rang){r.rang=1;if(left>-5)chime()}
  if(left<=-20){S.rest=null;box.innerHTML='';return}
  if(!box.firstChild)box.innerHTML=`<div class="restbar" role="timer"><div class="in"><div><div class="small" id="rlab"></div><div class="num" id="rnum"></div></div><span class="sp"></span><button data-act="rest30">+30s</button><button data-act="restskip">Skip</button></div><div class="pg"><i id="rpg"></i></div></div>`;
  $('#rlab').textContent=left>0?'Rest':'Rest over — next set';
  $('#rnum').textContent=left>0?mmss(left):'Go';
  $('#rnum').style.color=left>0?'':'var(--acc)';
  $('#rpg').style.width=Math.max(0,Math.min(100,(1-left/r.len)*100))+'%';
}
setInterval(tick,1000);

/* ---------- actions ---------- */
const A={
  tpl(b){if(S.active)return;const name=b.dataset.n;const t=TPL.find(x=>x[0]===name);startWorkout(name||'Workout',t?t[1]:[]);if(!t)addSheet()},
  swap(b){swapSheet(+b.dataset.i)},
  pdays(b){const d=+b.dataset.d,p=S.prefs.plan;S.prefs.plan={days:d,split:SPLITS[d][0][0],start:p?.start||weekStart(Date.now()),next:0};savePrefs();route();
    if(ACC.profile&&ACC.profile.weekly_goal!==d)cloud.updateProfile({weekly_goal:d}).then(p=>{ACC.profile=p}).catch(()=>{})},
  psplit(b){S.prefs.plan={...S.prefs.plan,split:b.dataset.s,next:0};savePrefs();route()},
  pday(b){if(S.active)return;const i=+b.dataset.i,key=split()[2][i];startWorkout(DAYS[key][0],dayMoves(key),i)},
  pick(b){const i=+b.dataset.i,v=b.dataset.v,e=S.active.ex[i];if(v===e.v){sheet('');return}
    S.prefs.last[e.m]=v;(S.prefs.lastB||(S.prefs.lastB={}))[e.m]=blockNo();savePrefs();
    const done=e.sets.filter(s=>s.d),left=e.sets.length-done.length;
    if(done.length){e.sets=done;if(left>0)S.active.ex.splice(i+1,0,newEx(e.m,v,left))}
    else S.active.ex[i]=newEx(e.m,v,e.sets.length);
    sheet('');saveActive();route();toast('Swapped to '+VR[v].name)},
  done(b){const e=S.active.ex[+b.dataset.i],s=e.sets[+b.dataset.j];
    if(!s.d&&(s.r===''||s.r==null)){toast('Enter your reps first');return}
    if(!s.d&&VR[e.v].k!=='W'&&VR[e.v].k!=='A'&&(s.w===''||s.w==null)){toast('Enter the weight first');return}
    audioUnlock();s.d=!s.d;if(s.d&&S.active.paused){resumeWorkout();toast('Workout resumed')}if(s.d){const len=n(S.prefs.rest)||90;S.rest={end:Date.now()+len*1000,len}}
    saveActive();const y=scrollY;route();scrollTo(0,y)},
  addset(b){const e=S.active.ex[+b.dataset.i],l=e.sets.at(-1);e.sets.push({w:l?l.w:'',r:l?l.r:'',d:false});saveActive();const y=scrollY;route();scrollTo(0,y)},
  rmset(b){const e=S.active.ex[+b.dataset.i];if(e.sets.length>1){e.sets.pop();saveActive();const y=scrollY;route();scrollTo(0,y)}},
  up(b){const i=+b.dataset.i,x=S.active.ex;if(i>0){[x[i-1],x[i]]=[x[i],x[i-1]];saveActive();route()}},
  rmex(b){const i=+b.dataset.i,x=S.active.ex,old=x[i];x.splice(i,1);saveActive();route();toast('Removed '+VR[old.v].name,()=>{S.active.ex.splice(i,0,old);saveActive();route()})},
  add(){addSheet()},
  addm(b){const m=b.dataset.m;S.active.ex.push(newEx(m));saveActive();sheet('');route();setTimeout(()=>document.querySelectorAll('.ex')[S.active.ex.length-1]?.scrollIntoView({block:'center'}),30)},
  pause(){pauseWorkout()},
  testchime(){audioUnlock();const s=S.prefs.restSound,v=S.prefs.restVibe;S.prefs.restSound=true;S.prefs.restVibe=true;chime();S.prefs.restSound=s;S.prefs.restVibe=v},
  resume(){resumeWorkout()},
  cancel(){ask('Discard this workout? Nothing from it will be saved.',()=>{S.active=null;S.rest=null;saveActive();route()},'Discard')},
  finish(){
    const a=S.active,ex=a.ex.map(e=>({m:e.m,v:e.v,sets:e.sets.filter(s=>s.d).map(s=>({w:n(s.w),r:n(s.r)}))})).filter(e=>e.sets.length);
    if(!ex.length){ask('No sets are ticked as done yet. Discard this workout?',()=>{S.active=null;saveActive();route()},'Discard');return}
    const merged=[];for(const e of ex){const p=merged.find(x=>x.v===e.v);p?p.sets.push(...e.sets):merged.push(e)}
    const s={id:a.id,name:a.name||'Workout',start:a.start,end:a.start+activeMs(a),ex:merged,...(a.plan!=null?{plan:a.plan,split:a.split}:{})};
    const pl=plan();if(a.plan!=null&&pl&&pl.split===a.split){pl.next=(a.plan+1)%split()[2].length;savePrefs()}
    const prs=merged.filter(e=>{const pb=bestEver(e.v);return pb!==null&&best(e.sets,e.v)>pb});
    const firsts=merged.filter(e=>bestEver(e.v)===null);
    const prev=[...S.sessions].filter(o=>o.name===s.name).sort((x,y)=>y.start-x.start)[0],had=myAch();
    S.sessions.push(s);saveSession(s);S.active=null;S.rest=null;saveActive();route();setTimeout(refreshSocial,4000);
    const v=vol(s),pv=prev?vol(prev):0,now=myAch(),unlocked=ACH.filter(a=>now[a.id]&&!had[a.id]);
    sheet(`<h2>Workout done</h2><div class="hero" style="margin:14px 0">
      <div class="stat"><div class="num">${Math.round((s.end-s.start)/6e4)}</div><div>minutes</div></div>
      <div class="stat"><div class="num">${merged.reduce((x,e)=>x+e.sets.length,0)}</div><div>sets</div></div>
      <div class="stat"><div class="num">${prs.length}</div><div>new PRs</div></div></div>
      ${pv?`<p><b>${fmtN(v)} ${U()}</b> volume vs ${fmtN(pv)} last ${esc(s.name)} — <b style="color:${v>=pv?'var(--good)':'var(--acc2)'}">${v>=pv?'+':''}${Math.round((v/pv-1)*100)}%</b></p>`:''}
      ${unlocked.length?`<div class="unlock"><div class="sec" style="margin-top:0">Achievement${unlocked.length>1?'s':''} unlocked</div>${unlocked.map(a=>`<div class="who">${medal(a,true,'sm')}<span class="sp"><b>${esc(a.name)}</b><br><span class="muted small">${esc(descOf(a,U()))}</span></span></div>`).join('')}${ACC.profile?'<p class="muted small" style="margin:6px 0 0">Your friends will see this.</p>':''}</div>`:''}
      ${prs.length?`<div class="sec">Personal records</div><ul>${prs.map(e=>`<li><b>${esc(VR[e.v].name)}</b> — ${esc(fmtSets(e.sets,e.v))}</li>`).join('')}</ul>`:''}
      ${firsts.length?`<div class="sec">Baselines set</div><p class="muted small">${firsts.map(e=>esc(VR[e.v].name)).join(', ')}. Next time you'll get a target to beat.</p>`:''}
      <button class="pri" style="width:100%;margin-top:14px" data-act="closeov">Done</button>`)},
  delsess(b){const id=b.dataset.id,i=S.sessions.findIndex(s=>s.id===id);if(i<0)return;const [s]=S.sessions.splice(i,1);delSession(id);route();toast('Workout deleted',()=>{S.sessions.push(s);saveSession(s);route()})},
  delvar(b){const v=b.dataset.v;ask(`Delete ${VR[v].name}? Logged sets stay in history.`,()=>{S.prefs.custom=S.prefs.custom.filter(x=>x.id!==v);if(S.prefs.last[VR[v].m]===v)delete S.prefs.last[VR[v].m];savePrefs();buildLib();route()},'Delete')},
  undo(){const f=toast.undo;$('#toast').innerHTML='';toast.undo=null;f&&f()},
  closeov(b,ev){if(b.classList.contains('ov')&&ev.target!==b)return;sheet('')},
  askyes(){const f=ask.fn;sheet('');f&&f()},
  rest30(){if(S.rest){S.rest.end=Math.max(S.rest.end,Date.now())+30000;S.rest.len+=30;S.rest.rang=0;tick()}},
  restskip(){S.rest=null;tick()},
  async export(){try{await navigator.clipboard.writeText(JSON.stringify({sessions:S.sessions,prefs:S.prefs}));toast('Copied your data')}catch{sheet(`<h3>Your data</h3><p class="muted small">Select all and copy.</p><textarea readonly style="min-height:200px">${esc(JSON.stringify({sessions:S.sessions,prefs:S.prefs}))}</textarea><button class="ghost" data-act="closeov" style="margin-top:10px">Close</button>`)}},
  import(){sheet(`<h3>Import data</h3><p class="muted small">Paste data copied from this app. Workouts are added; ones you already have are skipped.</p><textarea id="imp" aria-label="Data to import"></textarea><div class="row" style="margin-top:10px"><button class="ghost" data-act="closeov">Cancel</button><button class="pri" data-act="doimport">Import</button></div>`)},
  doimport(){try{const d=JSON.parse($('#imp').value);const have=new Set(S.sessions.map(s=>s.id));let c=0;
    for(const s of d.sessions||[]){if(s&&s.id&&Array.isArray(s.ex)&&!have.has(s.id)){const clean={id:String(s.id),name:String(s.name||'Workout'),start:+s.start,end:+s.end||+s.start,ex:s.ex.map(e=>({m:String(e.m),v:String(e.v),sets:(e.sets||[]).map(z=>({w:n(z.w),r:n(z.r)}))}))};S.sessions.push(clean);saveSession(clean);c++}}
    if(d.prefs){for(const k of ['customMoves','custom']){const ids=new Set((S.prefs[k]||[]).map(x=>x.id));for(const x of d.prefs[k]||[])if(x&&x.id&&!ids.has(x.id))S.prefs[k].push(x)}savePrefs();buildLib()}
    sheet('');route();toast(`Imported ${c} workouts`)}catch{toast('That doesn\'t look like data from this app')}}
};
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-act]');if(!b)return;
  if(b.tagName==='A'&&b.dataset.act==='closeov'){sheet('');return}
  const f=A[b.dataset.act];if(f){if(b.tagName==='BUTTON')ev.preventDefault();f(b,ev)}});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&$('#ovl').innerHTML)sheet('')});
document.addEventListener('input',ev=>{const t=ev.target;
  if(t.dataset.f&&S.active){const s=S.active.ex[+t.dataset.i]?.sets[+t.dataset.j];if(s){s[t.dataset.f]=t.value===''?'':+t.value;saveActive()}}
  else if(t.id==='wname'&&S.active){S.active.name=t.value;saveActive()}
  else if(t.id==='q')$('#qlist').innerHTML=addList(t.value);});
document.addEventListener('change',ev=>{const t=ev.target;
  if(t.dataset.actChange==='step'){const e=S.active.ex[+t.dataset.i];S.prefs.step[e.v]=+t.value;savePrefs();
    if(!e.sets.some(s=>s.d)){e.sets=newEx(e.m,e.v,e.sets.length).sets;saveActive()}route()}
  else if(t.id==='selm'){selM=t.value;route()}
  else if(t.id==='unit'){S.prefs.unit=t.value;S.prefs.step={};savePrefs();toast('Units set to '+t.value)}
  else if(t.id==='restsec'){S.prefs.rest=Math.max(10,n(t.value)||90);savePrefs();toast('Rest timer saved')}
  else if(t.id.startsWith('eq-')){const k=t.id.slice(3),set=new Set(S.prefs.equip||EQUIP_DEF);t.checked?set.add(k):set.delete(k);S.prefs.equip=[...set];savePrefs()}
  else if(t.id==='restsnd'){S.prefs.restSound=t.checked;savePrefs()}
  else if(t.id==='restvibe'){S.prefs.restVibe=t.checked;savePrefs()}
  else if(t.id==='rot'){S.prefs.rotate=t.checked;savePrefs()}
  else if(t.id==='cmove')$('#newm').style.display=t.value?'none':''});
document.addEventListener('submit',ev=>{if(ev.target.id!=='cf')return;ev.preventDefault();
  const name=$('#cname').value.trim();if(!name)return;const k=$('#ckind').value;let m=$('#cmove').value;
  if(!m){const lo=n($('#clo').value)||8,hi=Math.max(lo,n($('#chi').value)||12);m='cm-'+uid();S.prefs.customMoves.push({id:m,name,g:$('#cgroup').value,lo,hi})}
  S.prefs.custom.push({id:'cv-'+uid(),name,k,m});savePrefs();buildLib();route();toast('Added '+name)});

/* ---------- friends & account views ---------- */
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function vBanners(){
  let h='';
  if(SOC.inbox.length){const P=people(),names=[...new Set(SOC.inbox.map(x=>nameOf(P[x.from_user])))];
    h+=`<div class="banner"><div class="sp"><b>${esc(names.join(', '))} nudged you.</b> Time to get a workout in.</div><button class="sm pri" data-act="seen">Got it</button></div>`}
  let dismissed=false;try{dismissed=!!localStorage.getItem('gymlog.nohint')}catch{}
  if(!standalone()&&!dismissed)h+=`<div class="banner"><div class="sp"><b>Install the app.</b> ${isIOS()?'In Safari, tap the Share button, then <b>Add to Home Screen</b>.':'Open your browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.'}</div><button class="sm ghost" data-act="nohint">Hide</button></div>`;
  return h;
}
function vAuth(){
  if(ACC.recovery)return`<div class="card narrow"><h2>Set a new password</h2><form id="pwf" class="form"><label>New password<input id="npw" type="password" autocomplete="new-password" minlength="8" required></label><button class="pri">Save password</button></form></div>`;
  const up=ACC.mode==='signup';
  return`<div class="card narrow"><h2>${up?'Create your account':'Sign in'}</h2>
  <p class="muted">${up?'An account backs up your log and lets you add friends, see their workouts and keep each other on track.':'Welcome back.'}</p>
  <form id="authf" class="form">
   <label>Email<input id="em" type="email" autocomplete="email" required></label>
   <label>Password<input id="pw" type="password" autocomplete="${up?'new-password':'current-password'}" minlength="8" required></label>
   ${ACC.msg?`<p class="msg">${esc(ACC.msg)}</p>`:''}
   <button class="pri">${up?'Create account':'Sign in'}</button></form>
  <div class="row" style="margin-top:10px"><button class="ghost sm" data-act="authmode">${up?'I already have an account':'Create an account instead'}</button>${up?'':'<button class="ghost sm" data-act="forgot">Forgot password</button>'}</div>
  <p class="muted small">Your workouts on this phone are uploaded to your account when you sign in.</p></div>`;
}
function vUsername(){
  return`<div class="card narrow"><h2>Pick a username</h2><p class="muted">Friends add you by this name. 3–20 characters: lowercase letters, numbers and _.</p>
  <form id="unf" class="form"><label>Username<input id="un" autocapitalize="none" autocomplete="username" pattern="[a-z0-9_]{3,20}" required></label>
  <label>Name friends see<input id="dn" maxlength="40" autocomplete="nickname" placeholder="Optional"></label>
  ${ACC.msg?`<p class="msg">${esc(ACC.msg)}</p>`:''}<button class="pri">Continue</button></form></div>`;
}
function vFriends(){
  if(!cloud.configured)return`<h2>Friends</h2><p class="muted">Friends work in the online version of the app, once it's connected to its database.</p>`;
  if(!ACC.ready)return`<p class="muted">Connecting…</p>`;
  if(ACC.recovery||!ACC.user)return vAuth();
  if(!ACC.profile)return vUsername();
  const me=ACC.profile,F=SOC.fr,wk=weekStart(Date.now()),P=people();
  const byUser={};for(const w of SOC.feed)(byUser[w.user_id]||=[]).push(+new Date(w.started_at));
  const board=[me,...F.friends].map(p=>{const t=byUser[p.id]||[],done=t.filter(x=>x>=wk).length;return{p,done,goal:p.weekly_goal||3,streak:streakOf(t)}})
    .sort((a,b)=>b.done/b.goal-a.done/a.goal||b.streak-a.streak);
  const link=location.origin+location.pathname+'?add='+encodeURIComponent(me.username);
  const recent=SOC.feed.filter(w=>Date.now()-new Date(w.started_at)<14*864e5).slice(0,60);
  return`${vBanners()}
  <div class="row"><h2 class="sp">This week</h2><button class="ghost sm" data-act="refresh" aria-label="Refresh">${SOC.busy?'Loading…':'Refresh'}</button></div>
  ${SOC.err?`<p class="msg">Couldn't load friends: ${esc(SOC.err)}</p>`:''}
  <div class="card" style="margin-top:10px">${board.map(x=>{const mine=x.p.id===me.id,behind=x.done<x.goal,sent=SOC.nudged.has(x.p.id);
    const nb=SOC.ach.filter(r=>r.user_id===x.p.id&&ACH_BY_ID[r.id]).length;
    return`<div class="who"><div class="sp"><div class="row" style="gap:6px"><button class="linkish" data-act="profile" data-id="${esc(x.p.id)}"><b>${esc(nameOf(x.p))}${mine?' (you)':''}</b></button>${SOC.achOk?`<span class="tag k">${nb} badge${nb===1?'':'s'}</span>`:''}${x.streak>1?`<span class="tag k">${x.streak} week streak</span>`:''}</div>
      <div class="vb" style="grid-template-columns:minmax(0,1fr) 92px;margin:6px 0 0"><i class="${x.done?'':'z'}" style="width:${x.done?Math.min(100,x.done/x.goal*100):100}%;${x.done>=x.goal?'background:var(--good)':''}"></i><span>${x.done} of ${x.goal} days</span></div></div>
      ${mine?'':behind?`<button class="sm ${sent?'ghost':'swap'}" data-act="nudge" data-id="${esc(x.p.id)}" ${sent?'disabled':''}>${sent?'Nudged':'Nudge'}</button>`:'<span class="tag g">On track</span>'}</div>`}).join('')}
    ${F.friends.length?'':'<p class="muted small" style="margin:8px 0 0">Add friends below and they show up here with their weekly progress.</p>'}</div>
  ${F.incoming.length?`<h3 style="margin:18px 0 8px">Friend requests</h3>${F.incoming.map(p=>`<div class="who"><b class="sp">${esc(nameOf(p))} <span class="muted small">@${esc(p.username)}</span></b><button class="sm pri" data-act="accept" data-id="${esc(p.id)}">Accept</button><button class="sm ghost" data-act="unfriend" data-id="${esc(p.id)}">Decline</button></div>`).join('')}`:''}
  <div class="card" style="margin-top:18px"><h3>Add a friend</h3>
   <form id="addf" class="row" style="margin-top:8px"><input id="fu" class="sp" autocapitalize="none" placeholder="Their username" aria-label="Friend's username" value="${esc(ACC.pendingAdd||'')}"><button class="pri">Add</button></form>
   <p class="muted small" style="margin:10px 0 6px">Or send your invite link. It opens the app and adds you.</p>
   <div class="row"><code class="sp" style="font-size:14px">${esc(link)}</code><button class="sm ghost" data-act="invite" data-link="${esc(link)}">${navigator.share?'Share':'Copy'}</button></div>
   ${F.outgoing.length?`<p class="muted small" style="margin:12px 0 4px">Waiting for them to accept:</p>${F.outgoing.map(p=>`<div class="who"><span class="sp">@${esc(p.username)}</span><button class="sm ghost" data-act="unfriend" data-id="${esc(p.id)}">Cancel</button></div>`).join('')}`:''}</div>
  ${vRecentAch(P)}
  <h2 style="margin:22px 0 10px">Recent workouts</h2>
  ${recent.length?recent.map(w=>post(w,P)).join(''):'<p class="muted">Finished workouts from you and your friends show up here.</p>'}
  ${F.friends.length?`<details style="margin-top:18px"><summary class="muted" style="cursor:pointer;min-height:44px;display:flex;align-items:center">Manage friends</summary>${F.friends.map(p=>`<div class="who"><span class="sp">${esc(nameOf(p))} <span class="muted small">@${esc(p.username)}</span></span><button class="sm ghost" data-act="unfriend" data-id="${esc(p.id)}" data-confirm="1">Remove</button></div>`).join('')}</details>`:''}`;
}
function vRecentAch(P){
  if(!SOC.achOk)return'';
  const since=Date.now()-14*864e5,list=SOC.ach.filter(r=>ACH_BY_ID[r.id]&&P[r.user_id]&&+new Date(r.earned_at)>=since).slice(0,20);
  if(!list.length)return'';
  return`<h2 style="margin:22px 0 10px">Recent achievements</h2><div class="card">${list.map(r=>{const a=ACH_BY_ID[r.id],mine=r.user_id===ACC.profile.id;
    return`<button class="who" style="width:100%;background:none;text-align:left;padding:10px 0" data-act="profile" data-id="${esc(r.user_id)}">${medal(a,true,'sm')}<span class="sp"><b>${esc(nameOf(P[r.user_id]))}${mine?' (you)':''}</b> unlocked <b>${esc(a.name)}</b><br><span class="muted small">${esc(descOf(a,U()))}</span></span><span class="muted small">${esc(day(+new Date(r.earned_at)))}</span></button>`}).join('')}</div>`;
}
// Shows how the weight badges were counted: each workout's weight × reps total, oldest first.
function volBreakdown(a){
  const ss=[...S.sessions].sort((x,y)=>x.start-y.start);if(!ss.length)return'';
  let run=0;const rows=ss.map(s=>{const v=vol(s);run+=v;return{s,v,run}});
  const show=rows.length>12?rows.slice(-12):rows,cum=a.stat==='vol';
  return`<div style="width:100%;text-align:left;margin-top:8px"><div class="sec" style="margin-top:4px">How it's counted</div>
   <p class="muted small" style="margin:0 0 8px">Each set adds weight × reps (3 sets of 10 at 100 ${U()} = 3,000 ${U()}). Assisted machines and plain bodyweight sets add nothing.</p>
   ${rows.length>show.length?`<p class="muted small" style="margin:0 0 4px">Showing your last ${show.length} of ${rows.length} workouts.</p>`:''}
   <div class="scroll"><table style="font-size:14px"><thead><tr><th style="text-align:left">Workout</th><th style="text-align:right">This workout</th>${cum?'<th style="text-align:right">Running total</th>':''}</tr></thead>
   <tbody>${show.map(x=>`<tr><td>${esc(x.s.name||'Workout')}<br><span class="muted">${esc(day(x.s.start))}</span></td><td style="text-align:right">${fmtN(x.v)}</td>${cum?`<td style="text-align:right">${fmtN(x.run)}</td>`:''}</tr>`).join('')}</tbody></table></div>
   <p class="small muted" style="margin:8px 0 0">Every set is listed in the History tab.</p></div>`;
}
const RX=[['fire','🔥'],['strong','💪'],['clap','👏']];
function post(w,P){
  const p=P[w.user_id],sm=w.summary||{},mine=w.user_id===ACC.profile.id,myR=w.reactions.find(r=>r.user_id===ACC.profile.id);
  const ex=Array.isArray(sm.ex)?sm.ex:[];
  return`<article class="hist"><div class="row"><b class="sp">${esc(nameOf(p))}${mine?' (you)':''}</b><span class="muted small">${esc(dayL(+new Date(w.started_at)))}</span></div>
   <h3 style="margin-top:4px">${esc(w.name)}</h3>
   <div class="muted small">${n(sm.mins)} min · ${n(sm.sets)} sets${n(sm.prs)?` · <b style="color:var(--acc2)">${n(sm.prs)} PR${n(sm.prs)>1?'s':''}</b>`:''}</div>
   <ul>${ex.slice(0,10).map(e=>`<li>${esc(e.n)} <span>× ${n(e.s)}</span>${e.pr?' <b style="color:var(--acc2)">PR</b>':''}</li>`).join('')}</ul>
   ${(Array.isArray(sm.ach)?sm.ach:[]).filter(id=>ACH_BY_ID[id]).map(id=>`<div class="who" style="border:0;padding:6px 0 0">${medal(ACH_BY_ID[id],true,'sm')}<span>Unlocked <b>${esc(ACH_BY_ID[id].name)}</b></span></div>`).join('')}
   <div class="row" style="margin-top:10px">${RX.map(([k,ic])=>{const c=w.reactions.filter(r=>r.kind===k).length,on=myR?.kind===k;
     return mine?(c?`<span class="tag k">${ic} ${c}</span>`:''):`<button class="sm ${on?'pri':'ghost'}" aria-pressed="${on}" data-act="react" data-o="${esc(w.user_id)}" data-w="${esc(w.id)}" data-k="${k}">${ic}${c?' '+c:''}</button>`}).join('')}
     <span class="sp"></span>${mine||p?.share_details?`<button class="sm ghost" data-act="detail" data-o="${esc(w.user_id)}" data-w="${esc(w.id)}">Sets</button>`:''}</div></article>`;
}
function vAccountCard(){
  if(!cloud.configured)return'';
  if(!ACC.profile)return`<div class="card"><h2>Account</h2><p class="muted">Sign in to back up your log and add friends.</p><a class="btnlink" href="#friends">Sign in or create an account</a></div>`;
  const p=ACC.profile;
  return`<div class="card"><h2>Account</h2><p class="muted" style="margin:4px 0 12px">@${esc(p.username)} · ${esc(ACC.user?.email||'')}</p>
   <form id="accf" class="grid"><label>Name friends see<input id="adn" maxlength="40" value="${esc(p.display_name)}"></label>
   <label>Weekly goal (days)<select id="agoal">${[1,2,3,4,5,6,7].map(d=>`<option ${d===p.weekly_goal?'selected':''}>${d}</option>`).join('')}</select></label></form>
   <label class="row" style="display:flex;color:var(--ink);font-size:15px;min-height:44px;margin-top:8px"><input type="checkbox" id="ashare" ${p.share_details?'checked':''}> Friends can see my weights and reps</label>
   <p class="muted small" style="margin:0 0 10px">Off: friends still see which exercises you did, set counts and PRs.</p>
   <div class="row"><button class="ghost sm" data-act="signout">Sign out</button><span class="sp"></span><button class="ghost sm" style="color:var(--acc2)" data-act="delacct">Delete account</button></div></div>`;
}
async function busy(btn,fn){if(btn){btn.disabled=true}try{await fn()}catch(e){toast(e.message||'Something went wrong')}finally{if(btn)btn.disabled=false}}
Object.assign(A,{
  exinfo(b){exInfo(b.dataset.v,b.dataset.back||'')},
  exback(b){const[k,i]=b.dataset.back.split(':');if(k==='swap'&&S.active?.ex[+i])swapSheet(+i);else sheet('')},
  achinfo(b){const a=ACH_BY_ID[b.dataset.id];if(!a)return;const own=!!b.dataset.own,e=own?myAch()[a.id]:null;let st='';
    if(own){const ws=e?.sid&&S.sessions.find(x=>x.id===e.sid);
      if(e)st=`<p><b>Unlocked ${esc(achDate(e.t))}</b>${ws?`<br><span class="muted">Earned in your ${esc(ws.name||'Workout')} workout on ${esc(dayL(ws.start))}</span>`:''}</p>`;
      else{const [c,t]=achProgress(a);st=`<p class="muted">${t>1?`Progress: ${fmtN(c)} / ${fmtN(t)}`:'Not unlocked yet'}</p>${t>1?`<span class="mini" style="height:10px"><i style="width:${c/t*100}%"></i></span>`:''}`}
      if(a.stat==='vol'||a.stat==='volSession')st+=volBreakdown(a);}
    sheet(`<div style="display:grid;justify-items:center;text-align:center;gap:8px">${medal(a,own?!!e:true,'lg')}<h2>${esc(a.name)}</h2><p style="margin:0">${esc(descOf(a,U()))}</p>${st}</div><button class="ghost" data-act="closeov" style="width:100%;margin-top:16px">Close</button>`)},
  profile(b){const id=b.dataset.id,p=people()[id];if(!p)return;const mine=id===ACC.profile.id;
    const earned={};for(const r of SOC.ach)if(r.user_id===id&&ACH_BY_ID[r.id])earned[r.id]={t:+new Date(r.earned_at)};
    if(mine)Object.assign(earned,myAch());const nE=Object.keys(earned).filter(k=>ACH_BY_ID[k]).length;
    sheet(`<h2>${esc(nameOf(p))}${mine?' (you)':''}</h2><p class="muted" style="margin:4px 0 10px">@${esc(p.username)} · ${nE} of ${ACH.length} achievements</p>
      ${SOC.achOk?(nE?badgeGrid(earned,false):'<p class="muted">No achievements yet.</p>'):'<p class="muted">Achievements aren\'t set up on the server yet.</p>'}
      <button class="ghost" data-act="closeov" style="width:100%;margin-top:16px">Close</button>`)},
  nohint(){try{localStorage.setItem('gymlog.nohint','1')}catch{}route()},
  seen(){const ids=SOC.inbox.map(x=>x.id);SOC.inbox=[];route();cloud.markNudgesSeen(ids).catch(()=>{})},
  authmode(){ACC.mode=ACC.mode==='signup'?'signin':'signup';ACC.msg='';route()},
  forgot(){const em=$('#em')?.value.trim();if(!em){ACC.msg='Type your email first, then tap Forgot password.';route();return}
    busy(null,async()=>{await cloud.sendReset(em);ACC.msg='Check your email for a link to reset your password.';route()})},
  refresh(b){busy(b,refreshSocial)},
  nudge(b){const id=b.dataset.id;busy(b,async()=>{await cloud.nudge(id);SOC.nudged.add(id);route();toast('Nudge sent')})},
  accept(b){busy(b,async()=>{await cloud.acceptFriend(b.dataset.id);await refreshSocial();toast('Friend added')})},
  unfriend(b){const go=()=>busy(b,async()=>{await cloud.removeFriend(b.dataset.id);await refreshSocial()});b.dataset.confirm?ask('Remove this friend? You stop seeing each other\'s workouts.',go,'Remove'):go()},
  async invite(b){const link=b.dataset.link;
    if(navigator.share){try{await navigator.share({title:'Gym Log',text:'Add me on Gym Log so we can keep each other on track:',url:link})}catch{}return}
    try{await navigator.clipboard.writeText(link);toast('Invite link copied')}catch{toast('Copy the link above')}},
  react(b){const {o,w,k}=b.dataset,post=SOC.feed.find(x=>x.user_id===o&&x.id===w);if(!post)return;const me=ACC.profile.id,had=post.reactions.find(r=>r.user_id===me);
    post.reactions=post.reactions.filter(r=>r.user_id!==me);if(had?.kind!==k)post.reactions.push({owner:o,workout_id:w,user_id:me,kind:k});
    const y=scrollY;route();scrollTo(0,y);(had?.kind===k?cloud.unreact(o,w):cloud.react(o,w,k)).catch(e=>toast(e.message))},
  detail(b){const {o,w}=b.dataset;busy(b,async()=>{const d=o===ACC.profile.id?S.sessions.find(s=>s.id===w):await cloud.workoutDetail(o,w);
    if(!d||!Array.isArray(d.ex)){toast('Details are private');return}const post=SOC.feed.find(x=>x.user_id===o&&x.id===w),names=post?.summary?.ex||[];
    sheet(`<h3>${esc(d.name||'Workout')}</h3><ul class="dl">${d.ex.map((e,i)=>`<li><b>${esc(VR[e.v]?.name||names[i]?.n||e.v)}</b><br><span class="muted">${esc(fmtSets((e.sets||[]).map(z=>({w:n(z.w),r:n(z.r)})),e.v))}</span></li>`).join('')}</ul><button class="ghost" data-act="closeov" style="margin-top:12px">Close</button>`)})},
  signout(){const out=async()=>{S.sessions=[];S.active=null;Q=[];saveQ();try{localStorage.removeItem(LS)}catch{}curUid=null;ACC.profile=null;try{await cloud.signOut()}catch{}location.reload()};
    const pending=Q.length;ask(pending?`${pending} change${pending>1?'s haven\'t':' hasn\'t'} synced yet and will be lost. Sign out anyway?`:'Sign out? Your log stays in your account and is removed from this phone.',out,'Sign out')},
  delacct(){ask('Delete your account? Your synced workouts, friends and reactions are erased for good. The log on this phone stays until you clear it.',async()=>{try{await cloud.deleteAccount();Q=[];saveQ();toast('Account deleted');ACC.profile=null;ACC.user=null;curUid=null;route()}catch(e){toast(e.message)}},'Delete for good')}
});
document.addEventListener('submit',ev=>{const f=ev.target;
  if(f.id==='authf'){ev.preventDefault();const em=$('#em').value.trim(),pw=$('#pw').value;ACC.msg='';
    busy(f.querySelector('button.pri'),async()=>{if(ACC.mode==='signup'){const r=await cloud.signUp(em,pw);if(r.needsConfirm){ACC.mode='signin';ACC.msg='Check your email and tap the confirmation link, then sign in here.';route()}}
      else await cloud.signIn(em,pw)}).catch(()=>{})}
  else if(f.id==='pwf'){ev.preventDefault();busy(f.querySelector('button'),async()=>{await cloud.setPassword($('#npw').value);ACC.recovery=false;toast('Password updated');route()})}
  else if(f.id==='unf'){ev.preventDefault();const un=$('#un').value.trim().toLowerCase(),dn=$('#dn').value.trim();ACC.msg='';
    busy(f.querySelector('button'),async()=>{try{ACC.profile=await cloud.createProfile(un,dn,plan()?.days||3)}catch(e){ACC.msg=e.code==='23505'?'That username is taken.':e.message;route();return}
      await pullAndMerge();route();refreshSocial()})}
  else if(f.id==='addf'){ev.preventDefault();const un=$('#fu').value.trim().toLowerCase();if(!un)return;
    busy(f.querySelector('button'),async()=>{const p=await cloud.findUser(un);if(!p){toast('No one with that username');return}if(p.id===ACC.profile.id){toast('That\'s you');return}
      const r=await cloud.requestFriend(p.id);ACC.pendingAdd=null;await refreshSocial();toast(r==='accepted'?'You\'re now friends':r==='exists'?'Request already sent':'Friend request sent')})}
});
document.addEventListener('change',ev=>{const t=ev.target;if(!ACC.profile)return;
  const patch=t.id==='adn'?{display_name:t.value.trim().slice(0,40)}:t.id==='agoal'?{weekly_goal:+t.value}:t.id==='ashare'?{share_details:t.checked}:null;
  if(patch)cloud.updateProfile(patch).then(p=>{ACC.profile=p;toast('Saved')}).catch(e=>toast(e.message))});

loadLocal();initAccount();route();syncStatus();
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
