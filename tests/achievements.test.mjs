// Checks the achievement rules against hand-worked examples. Run: npm test
import {scan,ACH_BY_ID} from '../src/achievements.js';
const K={'m-leg-press':'M','m-chest-press':'M','m-pulldown':'M','db-bench':'D','a-pullup':'A','pushup':'W'};
const G={'leg-press':'Legs','chest-press':'Chest','lat-pulldown':'Back'};
const e1=(w,r)=>w*(1+r/30);
const best=(sets,v)=>Math.max(...sets.map(s=>e1(+s.w||0,+s.r||0)));
const vol=s=>{let x=0;for(const e of s.ex){if(K[e.v]==='A')continue;for(const z of e.sets)x+=(+z.w||0)*(+z.r||0)}return x};
const weekStart=t=>{const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d.getTime()};
const h={best,fam:v=>({M:'Machines',A:'Machines',D:'Free weights',W:'Bodyweight'})[K[v]],group:m=>G[m],vol,weekStart,unit:'lb'};
const set=(w,r,n=3)=>Array.from({length:n},()=>({w,r}));
let fail=0;const eq=(a,b,what)=>{const ok=JSON.stringify(a)===JSON.stringify(b);if(!ok)fail++;console.log(ok?'ok  ':'FAIL',what,ok?'':`got ${JSON.stringify(a)} want ${JSON.stringify(b)}`)};
const T0=new Date(2026,11,14,18,0).getTime(); // a Monday, 6 pm local
// A light first workout: 3x10 @ 50 chest press = 1,500 lb
let r=scan([{id:'a',start:T0,ex:[{m:'chest-press',v:'m-chest-press',sets:set(50,10)}]}],h);
eq(r.st.vol,1500,'volume = weight x reps summed (3 x 10 x 50)');
eq(!!r.earned.v10k,false,'1,500 lb does not earn Ten thousand');
// A typical machine day: leg press 3x12@180 + chest 3x10@90 + pulldown 3x10@100
const typical={id:'b',start:T0+864e5,ex:[{m:'leg-press',v:'m-leg-press',sets:set(180,12)},{m:'chest-press',v:'m-chest-press',sets:set(90,10)},{m:'lat-pulldown',v:'m-pulldown',sets:set(100,10)}]};
r=scan([typical],h);
eq(r.st.vol,6480+2700+3000,'typical machine day adds to 12,180 lb');
eq(!!r.earned.v10k,true,'one typical machine day earns Ten thousand');
eq(!!r.earned.vs,false,'but not Heavy day (20,000 in one workout)');
// Assisted machines don't count toward volume; bodyweight with no added weight adds 0
r=scan([{id:'c',start:T0,ex:[{m:'lat-pulldown',v:'a-pullup',sets:set(60,10)},{m:'chest-press',v:'pushup',sets:set(0,15)}]}],h);
eq(r.st.vol,0,'assist weight and plain bodyweight add no volume');
// PRs: first log is a baseline, beating it is a PR
r=scan([{id:'d',start:T0,ex:[{m:'chest-press',v:'m-chest-press',sets:set(90,10)}]},{id:'e',start:T0+2*864e5,ex:[{m:'chest-press',v:'m-chest-press',sets:set(90,11)}]}],h);
eq([r.st.prs,!!r.earned.pr1,r.earned.pr1?.sid],[1,true,'e'],'first log is not a PR; beating it is, in the right workout');
// Streak: weeks 1,2,3 then gap then week 5
const wk=i=>T0+i*7*864e5;
r=scan([0,1,2,4].map(i=>({id:'w'+i,start:wk(i),ex:[{m:'chest-press',v:'m-chest-press',sets:set(50,10)}]})),h);
eq([r.st.streak,!!r.earned.s2,!!r.earned.s4],[3,true,false],'3 weeks in a row, then a gap: streak 3, no Month strong');
// Three-peat needs 3 in the same Monday-Sunday week
r=scan([0,1,2].map(i=>({id:'t'+i,start:T0+i*864e5,ex:[{m:'chest-press',v:'m-chest-press',sets:set(50,10)}]})),h);
eq(!!r.earned.wk3,true,'3 workouts Mon-Wed earn Three-peat');
r=scan([-1,0,1].map(i=>({id:'u'+i,start:T0+i*864e5,ex:[{m:'chest-press',v:'m-chest-press',sets:set(50,10)}]})),h);
eq(!!r.earned.wk3,false,'Sun + Mon + Tue spans two weeks: no Three-peat');
// Early bird / night owl use your local time
r=scan([{id:'x',start:new Date(2026,11,14,6,30).getTime(),ex:[]}],h);eq([!!r.earned.early,!!r.earned.night],[true,false],'6:30 am is early bird');
r=scan([{id:'y',start:new Date(2026,11,14,12,0).getTime(),ex:[]}],h);eq([!!r.earned.early,!!r.earned.night],[false,false],'noon is neither');
// Switch hitter / Plan B
r=scan([{id:'z',start:T0,ex:[{m:'chest-press',v:'m-chest-press',sets:set(90,10,1)},{m:'chest-press',v:'db-bench',sets:set(40,10,2)}]}],h);
eq([!!r.earned.both,!!r.earned.swap],[true,true],'machine then dumbbells mid-exercise: Switch hitter and Plan B');
r=scan([{id:'z1',start:T0,ex:[{m:'chest-press',v:'m-chest-press',sets:set(90,10)}]},{id:'z2',start:T0+864e5,ex:[{m:'chest-press',v:'db-bench',sets:set(40,10)}]}],h);
eq([!!r.earned.both,!!r.earned.swap],[true,false],'machine one day, dumbbells another: Switch hitter only');
console.log(fail?`${fail} FAILED`:'ALL PASSED');if(fail)process.exit(1);
