// 영토전쟁 규칙. 화면과 분리되어 있고, 같은 행동 기록을 넣으면 언제나 같은 판이 나온다(나중에 온라인에서 쓴다).
const Engine=(()=>{
const DIR=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
const UNITS={
 inf:{cost:10,up:1,hp:14,atk:4,mv:2,rng:1},
 arc:{cost:12,up:1,hp:8,atk:4,mv:2,rng:2},
 cav:{cost:18,up:2,hp:14,atk:6,mv:4,rng:1},
 med:{cost:12,up:1,hp:11,atk:2,mv:3,rng:1,heal:4}};
// 협동: 용의 부하. 뽑을 수 없으므로 목록에는 보이지 않게 둔다
Object.defineProperty(UNITS,'imp',{value:{cost:9,up:0,hp:18,atk:5,mv:4,rng:1},enumerable:false});
const COOP={burn:3,loot:5,combo:15,every:2,lose:2};
// 난이도: hp 보스 체력, dmg 공격 피해, pup 부하의 처음 체력(라운드가 갈수록 는다), more 분노 전에도 더 나오는 부하 수
const LEVEL={easy:{hp:800,dmg:6,pup:5,more:0},normal:{hp:1450,dmg:8,pup:9,more:0},hard:{hp:1700,dmg:9,pup:7,more:1}};
// 맵마다 다른 보스 공격 순서
const TOUGH={medieval:1,space:1.06,modern:1.2};
const MOVES={medieval:['breath','tail','rain'],space:['rain','breath','tail'],modern:['line','rain','tail']};
// 구조물: 내 땅 평지에 한 칸 하나, 한 턴에 하나. 탑과 방벽은 부숴야 지나가고, 농장과 병영은 적이 밟으면 빼앗긴다
// 값은 1, 2, 3단계 순서. up은 다음 단계로 올리는 값. 한 턴에 하나 짓고, 하나 올릴 수 있다
const BUILDS={tower:{cost:12,up:[14,20],hp:[10,16,24],dmg:[3,4,5],rng:[2,2,3]},wall:{cost:6,up:[6,10],hp:[8,16,28]},farm:{cost:10,up:[12,18],gold:[3,5,8],max:4},camp:{cost:20,up:[14,22],every:[3,2,1],max:2}};
const now=(s,key)=>BUILDS[s.k][key][s.lv-1];
const WALL=20,LAND={p:1,f:1,b:1,r:1,h:1,v:3,c:6},COST={p:1,b:1,r:1,h:1,v:1,c:1,f:2};
// 맵: 한 사람 몫만 적고 나머지는 돌리거나 뒤집어 만든다. m 산, w 강, f 숲, v 마을, b 다리, h 웜홀(서로 이어짐), r 도로(여기서 출발하면 이동력 +1). bonus는 순서별 추가 금
const ID=([q,r])=>[q,r],HALF=([q,r])=>[-q,-r],SYM={2:[ID,HALF],3:[ID,([q,r])=>[-q-r,q],([q,r])=>[r,-q-r]],4:[ID,([q,r])=>[q+r,-r],([q,r])=>[-q-r,r],HALF]};
const MAPS={
medieval:{
 2:{R:6,round:40,cap:[-5,0],start:[[-4,0],[-4,-1]],mid:'v',bonus:[14,22],part:{w:[[3,-6],[2,-5],[1,-3],[1,-2]],b:[[2,-4],[0,-1]],v:[[-3,1],[-2,-2],[-2,3]],m:[[-3,4],[-4,3],[-4,5]],f:[[-3,-3],[-3,-2],[-2,-4],[-3,3],[-3,2],[-4,4],[2,-6],[1,-5],[-5,5]]}},
 3:{R:7,round:35,cap:[-5,0],start:[[-4,0],[-5,1]],mid:'v',bonus:[11,14,16],part:{w:[[0,-7],[0,-5],[0,-4],[0,-2]],b:[[0,-6],[0,-3]],v:[[-5,2],[-1,-1],[-2,-4]],m:[[0,-1],[-6,5],[-5,4]],f:[[-1,-6],[-2,-5],[-3,-4],[-6,-1],[-1,-5],[-4,-3],[-3,0],[-2,0],[-1,-4]]}},
 4:{R:8,round:30,cap:[-3,-4],start:[[-3,-3],[-2,-4]],mid:'v',bonus:[9,10,12,12],team:[10,10,10,10],part:{w:[[4,-8],[3,-6],[2,-5],[2,-4],[-8,0],[-6,0],[-5,0],[-3,0]],b:[[3,-7],[1,-3],[-7,0],[-4,0]],v:[[0,-4],[-5,-1],[2,-7]],m:[[2,-6],[-1,-3],[-4,-1]],f:[[1,-7],[0,-7],[-1,-6],[3,-8],[2,-8],[1,-6],[-2,-6],[-1,-5],[0,-6]]}},
 coop:{R:7,round:26,cap:[-3,-3],start:[[-3,-2],[-2,-3]],mid:'n',bonus:[12,12,12,12],part:{n:[[0,-1],[-1,0]],w:[[3,-6],[-7,0],[-6,0]],v:[[0,-3],[-1,-6]],m:[[-2,-1],[0,-2]],f:[[-1,-4],[-1,-5],[-1,-3],[3,-7],[-1,-2],[0,-6],[-2,-5],[-1,-1]]}}},
space:{
 2:{R:6,round:40,cap:[-5,0],start:[[-4,0],[-4,-1]],mid:'v',bonus:[7,22],part:{w:[[3,-6],[2,-5],[1,-3],[1,-2]],h:[[-5,4]],v:[[-3,-1],[-6,4],[0,-3]],m:[[-1,-4],[-1,-3],[-6,6]],f:[[0,-4],[1,-4],[2,-4],[-2,-4],[1,-5],[2,-6],[-2,1],[0,-5],[0,-6]]}},
 3:{R:7,round:35,cap:[-5,0],start:[[-4,0],[-5,1]],mid:'v',bonus:[12,16,16],part:{w:[[0,-7],[0,-6],[0,-4],[0,-3]],h:[[-2,-4]],v:[[-5,3],[-2,0],[-1,-4]],m:[[0,-2],[-7,4],[-6,3]],f:[[-7,5],[-6,4],[-7,6],[-3,0],[-3,-1],[-2,-1],[0,-5],[-2,-2],[-4,1]]}},
 4:{R:8,round:30,cap:[-3,-4],start:[[-3,-3],[-2,-4]],mid:'v',bonus:[13,9,10,14],team:[10,12,12,10],part:{w:[[4,-8],[3,-7],[2,-4],[1,-3],[-8,0],[-7,0],[-5,0],[-3,0]],h:[[-7,-1]],v:[[-1,-4],[-5,-1],[2,-7]],m:[[2,-6],[-6,-1],[-4,-1]],f:[[1,-7],[0,-7],[-1,-6],[3,-8],[2,-8],[1,-6],[-2,-6],[-1,-5],[0,-6]]}},
 coop:{R:7,round:26,cap:[-3,-3],start:[[-3,-2],[-2,-3]],mid:'n',bonus:[12,12,12,12],part:{n:[[0,-1],[-1,0]],w:[[3,-6],[-7,0]],h:[[-6,-1]],v:[[0,-3],[0,-6]],m:[[-1,-6],[1,-7]],f:[[-2,-2],[-1,-2],[-1,-1],[3,-7],[-1,-3],[2,-6],[-4,-1],[-3,-1]]}}},
modern:{
 2:{R:6,round:40,cap:[-5,0],start:[[-4,0],[-4,-1]],mid:'v',bonus:[11,24],part:{w:[[3,-6],[2,-5],[1,-3],[1,-2]],b:[[2,-4],[0,-1]],r:[[-4,0],[-3,0],[-2,0],[-1,0],[-4,-1],[-3,-2],[-2,-3],[-1,-4],[0,-4],[1,-4],[-5,1],[-5,2],[-5,3],[-5,4],[-4,4],[-3,4]],v:[[-3,-3],[-2,1],[1,-5]],m:[[-1,-3],[0,-2],[-3,3]],f:[[0,-6],[-1,-5],[1,-6],[-6,3],[2,-6],[-6,4],[-6,5]]}},
 3:{R:7,round:35,cap:[-5,0],start:[[-4,0],[-5,1]],mid:'v',bonus:[15,9,11],part:{w:[[0,-7],[0,-5],[0,-4],[0,-2]],b:[[0,-6],[0,-3]],r:[[-4,0],[-3,0],[-2,-1],[-1,-2],[-3,1],[-3,2]],v:[[-5,2],[-2,-2],[-1,-6]],m:[[-1,-5],[-1,-4],[-2,1]],f:[[-7,0],[-7,1],[-7,2],[-7,3],[-7,4],[-6,2],[-6,4]]}},
 4:{R:8,round:30,cap:[-3,-4],start:[[-3,-3],[-2,-4]],mid:'v',bonus:[9,10,12,12],team:[10,12,12,10],part:{w:[[4,-8],[3,-6],[2,-5],[2,-4],[-8,0],[-6,0],[-5,0],[-3,0]],b:[[3,-7],[1,-3],[-7,0],[-4,0]],r:[[-2,-4],[-2,-3],[-1,-3],[0,-3],[-3,-3],[-3,-2],[-4,-1]],v:[[0,-4],[0,-8],[3,-8]],m:[[-3,-1],[-2,-1],[1,-6]],f:[[-1,-1],[-1,-2],[-2,-2],[-7,-1],[0,-2],[-6,-2],[-1,-6]]}},
 coop:{R:7,round:26,cap:[-3,-3],start:[[-3,-2],[-2,-3]],mid:'n',bonus:[12,12,12,12],part:{n:[[0,-1],[-1,0]],w:[[3,-6],[-7,0]],r:[[-2,-3],[-2,-2],[-1,-2],[-3,-2],[-4,-1],[-4,0]],v:[[0,-3],[-3,-1]],m:[[-1,-6],[2,-7]],f:[[1,-5],[1,-6],[1,-4],[0,-6],[-1,-5],[1,-3],[-2,-5]]}}}};
// 능력 카드: 3라운드마다 3장 중 1장을 고르고, 한 턴에 1장 쓴다. 최대 3장. 켜고 끌 수 있다(S.cards가 있으면 켠 판)
const CARDS={every:3,hold:3,list:['fire','again','recruit','gold','heal','shield','freeze','push','rush'],fire:3,boss:25,heal:4,gold:15,shield:5,push:4,tough:1.28};
const dist=(a,b)=>(Math.abs(a.q-b.q)+Math.abs(a.r-b.r)+Math.abs(a.q+a.r-b.q-b.r))/2;
const key=(q,r)=>q+','+r;

function create(theme='medieval',n=2,o={}){
 const co=o.mode=='coop',tm=o.mode=='team';if(co||tm)n=4;const M=MAPS[theme][co?'coop':n],R=M.R,cells=[],ix={};
 for(let r=-R;r<=R;r++)for(let q=-R;q<=R;q++)if(Math.abs(q+r)<=R){ix[key(q,r)]=cells.length;cells.push({q,r,t:'p',o:-1})}
 // 팀전은 1팀(위) 2팀(아래) 2팀 1팀 순서로 두어, 먼저 두는 이점을 줄인다
 const rot=tm?[0,1,3,2].map(i=>SYM[4][i]):SYM[n];
 cells[ix['0,0']].t=M.mid;
 for(const t in M.part)for(const c of M.part[t])for(const f of rot)cells[ix[key(...f(c))]].t=t;
 const holes=cells.flatMap((c,i)=>c.t=='h'?[i]:[]);
 const S={theme,n,R,cells,ix,holes,units:[],gold:[],alive:[],wall:[],caps:[],kills:[],built:false,upped:false,cur:0,round:1,maxRound:M.round,over:false,win:-1,why:'',nid:1};
 // 팀전: 0과 3(위쪽) 대 1과 2(아래쪽)
 if(tm)Object.assign(S,{mode:'team',team:[0,1,1,0]});
 if(o.cards)Object.assign(S,{seed:(Math.abs(o.seed|0)%2147483645)+1,cards:Array.from({length:n},()=>[]),offer:null,used:false,haste:false});
 const lv=LEVEL[o.level]||LEVEL.normal;const hp=Math.round(lv.hp*TOUGH[theme]*(o.cards?CARDS.tough:1)/10)*10;if(co)Object.assign(S,{mode:'coop',level:LEVEL[o.level]?o.level:'normal',seed:(Math.abs(o.seed|0)%2147483645)+1,dealt:[0,0,0,0],boss:{c:ix['0,0'],hp,max:hp,dmg:lv.dmg,rage:false,aim:[],kind:'',turn:0,hit:[]}});
 for(let p=0;p<n;p++){
  const c=ix[key(...rot[p](M.cap))];S.caps.push(c);cells[c].t='c';cells[c].o=p;for(const j of near(S,c))cells[j].o=p;
  S.gold.push(10+(tm&&M.team||o.cards&&M.deal||M.bonus)[p]);S.alive.push(true);S.wall.push(WALL);S.kills.push(0);
  for(const q of M.start)S.units.push({id:S.nid++,p,k:'inf',c:ix[key(...rot[p](q))],hp:UNITS.inf.hp,mv:0,at:0});
 }
 return S}
// 적인가? 대전은 나 말고 모두, 팀전은 다른 팀, 협동은 보스의 편(p가 S.n)과 사람 편으로 나뉜다. grab: 밟으면 내 땅이 되는 칸인가
const foe=(S,a,b)=>S.team?S.team[a]!=S.team[b]:S.boss?(a==S.n)!=(b==S.n):a!=b,grab=(S,o,p)=>o!=p&&(o<0||foe(S,o,p));
const near=(S,i)=>{const c=S.cells[i],o=[];for(const[a,b]of DIR){const j=S.ix[key(c.q+a,c.r+b)];if(j!==undefined)o.push(j)}return o};
const unitAt=(S,i)=>S.units.find(u=>u.c==i);
const D=(S,a,b)=>dist(S.cells[a],S.cells[b]);
const land=(S,p)=>S.cells.reduce((n,c)=>n+(c.o==p),0);
function income(S,p){let g=0;for(const c of S.cells)if(c.o==p)g+=(LAND[c.t]||0)+(c.s?.k=='farm'?now(c.s,'gold'):0);for(const u of S.units)if(u.p==p)g-=UNITS[u.k].up;return g}
const legs=(S,u)=>UNITS[u.k].mv+(S.cells[u.c].t=='r'?1:0)+(S.haste&&u.p==S.cur?1:0);
const exits=(S,i)=>S.cells[i].t=='h'?[...near(S,i),...S.holes.filter(h=>h!=i)]:near(S,i);
// 웜홀까지 생각한 거리(컴퓨터의 판단에만 쓴다)
const trip=(S,a,b)=>{let d=dist(S.cells[a],S.cells[b]);if(S.holes.length){let x=99,y=99;for(const h of S.holes){x=Math.min(x,dist(S.cells[a],S.cells[h]));y=Math.min(y,dist(S.cells[b],S.cells[h]))}d=Math.min(d,x+y+1)}return d};
const fence=(S,i,p)=>{const c=S.cells[i];return!!c.s?.hp&&foe(S,c.o,p)};
const walled=(S,i,p)=>{const o=S.caps.indexOf(i);return o>=0&&foe(S,o,p)&&S.alive[o]&&S.wall[o]>0||fence(S,i,p)};

// 갈 수 있는 칸: {칸:{cost,path}}. 비용이 같으면 새 땅을 더 많이 밟는 길을 고른다
function reach(S,u){
 const out={};if(u.mv||u.at)return out;
 const best={[u.c]:{cost:0,cap:0,path:[]}},done={},mv=legs(S,u),occ={};for(const x of S.units)occ[x.c]=x;
 for(;;){let i=-1;for(const k in best)if(!done[k]){const b=best[k],c=best[i];if(i<0||b.cost<c.cost||b.cost==c.cost&&(b.cap>c.cap||b.cap==c.cap&&+k<i))i=+k}
  if(i<0)break;done[i]=1;const b=best[i];if(i!=u.c&&!occ[i])out[i]=b;
  if(i!=u.c&&S.cells[i].t=='c'&&grab(S,S.cells[i].o,u.p))continue;
  for(const j of exits(S,i)){const t=COST[S.cells[j].t];if(!t||done[j]||occ[j]&&foe(S,occ[j].p,u.p)||walled(S,j,u.p))continue;
   const cost=b.cost+t,cap=b.cap+grab(S,S.cells[j].o,u.p);if(cost>mv)continue;const o=best[j];
   if(!o||cost<o.cost||cost==o.cost&&cap>o.cap)best[j]={cost,cap,path:[...b.path,j]}}}
 return out}
const damage=(S,a,v,vc=v.c)=>Math.max(1,UNITS[a.k].atk+(a.k=='inf'&&v.k=='cav'?2:0)-(S.cells[vc].t=='f'?1:0));
// 공격할 수 있는 칸 목록(적 유닛 또는 빈 수도의 성벽)
function targets(S,u,from=u.c){if(u.at)return[];const o=[],r=UNITS[u.k].rng;
 for(const v of S.units)if(foe(S,v.p,u.p)&&D(S,from,v.c)<=r)o.push(v.c);
 S.caps.forEach((c,p)=>{if(foe(S,p,u.p)&&walled(S,c,u.p)&&D(S,from,c)<=r&&!unitAt(S,c))o.push(c)});
 S.cells.forEach((c,i)=>{if(fence(S,i,u.p)&&D(S,from,i)<=r&&!unitAt(S,i))o.push(i)});
 if(S.boss&&u.p<S.n&&D(S,from,S.boss.c)-1<=r)o.push(S.boss.c);return o}
// 구조물을 지을 수 있는 칸
const owns=(S,p,k)=>S.cells.reduce((n,c)=>n+(c.o==p&&c.s?.k==k),0);
function sites(S,p,k){if(S.built||BUILDS[k].max&&owns(S,p,k)>=BUILDS[k].max)return[];return S.cells.flatMap((c,i)=>c.o==p&&c.t=='p'&&!c.s?[i]:[])}
// 올릴 수 있는 건물: 값, 안 되면 0
const upCost=(S,p,i)=>{const c=S.cells[i];return c.o==p&&c.s&&c.s.lv<3?BUILDS[c.s.k].up[c.s.lv-1]:0};
function spawns(S,p){const s=new Set();S.cells.forEach((c,i)=>{if(c.o==p&&(c.t=='c'||c.t=='v'||c.s?.k=='camp'))for(const j of[i,...near(S,i)])if(S.cells[j].o==p&&COST[S.cells[j].t]&&!unitAt(S,j))s.add(j)});return[...s]}

// 방패가 있으면 방패부터 깎인다
const wound=(u,d)=>{if(u.sh){const a=Math.min(u.sh,d);u.sh-=a;d-=a;if(!u.sh)delete u.sh}u.hp-=d};
// 턴 시작: 수입, 회복, 방어탑 사격. 일어난 일을 돌려준다
function begin(S,p){const ev=[];S.gold[p]+=income(S,p);const poor=S.gold[p]<0;if(poor)S.gold[p]=0;S.wall[p]=Math.min(WALL,S.wall[p]+2);
 const meds=S.units.filter(u=>u.k=='med'&&(u.p==p||!foe(S,u.p,p)));
 for(const u of S.units)if(u.p==p){u.mv=u.at=0;if(u.st){u.mv=1;delete u.st}delete u.sh;delete u.nw;if(poor){u.hp=Math.max(1,u.hp-2);continue}
  const h=Math.max('cv'.includes(S.cells[u.c].t)?2:0,meds.some(m=>m!=u&&D(S,m.c,u.c)==1)?UNITS.med.heal:0),n=Math.min(UNITS[u.k].hp-u.hp,h);if(n>0){u.hp+=n;ev.push({t:'heal',u:u.id,c:u.c,n})}}
 S.cells.forEach((c,i)=>{if(c.o!=p||c.s?.k!='tower')return;const d=now(c.s,'dmg'),r=now(c.s,'rng'),v=S.units.filter(u=>foe(S,u.p,p)&&D(S,i,u.c)<=r).sort((a,b)=>a.hp-b.hp||a.id-b.id)[0];
  if(!v){if(S.boss&&!S.over&&D(S,i,S.boss.c)-1<=r){ev.push({t:'zap',from:i,c:S.boss.c,d});maul(S,p,d,ev)}return}
  wound(v,d);ev.push({t:'zap',from:i,u:v.id,c:v.c,d});if(v.hp<=0)slay(S,v,p,ev)});
 // 병영: every턴마다 보병 1명을 공짜로 낸다. 자리가 없으면 자리가 날 때까지 기다린다
 S.cells.forEach((c,i)=>{if(c.o!=p||c.s?.k!='camp')return;let n=Math.max(0,c.s.n-1);if(!n){const to=[i,...near(S,i)].find(j=>S.cells[j].o==p&&COST[S.cells[j].t]&&!unitAt(S,j));if(to!==undefined){const u={id:S.nid++,p,k:'inf',c:to,hp:UNITS.inf.hp,mv:0,at:0};S.units.push(u);ev.push({t:'muster',u:u.id,c:to,from:i});n=now(c.s,'every')}}c.s={...c.s,n}});
 if(S.cards&&S.round%CARDS.every==0&&S.cards[p].length<CARDS.hold){const pool=[...CARDS.list];S.offer=[0,1,2].map(()=>pool.splice(roll(S)*pool.length|0,1)[0]);ev.push({t:'offer',p})}
 return ev}
function finish(S,w,why){S.over=true;S.win=w;S.why=why}
function fall(S,p,by){S.alive[p]=false;S.units=S.units.filter(u=>u.p!=p);for(const c of S.cells)if(c.o==p){c.o=-1;c.s=null}const c=S.cells[S.caps[p]];c.t='v';c.o=by;if(S.boss){if(S.alive.filter(x=>!x).length>=COOP.lose)finish(S,-1,'caps');return}
 const a=S.alive.flatMap((x,i)=>x?[i]:[]);if(S.team){if(a.every(i=>S.team[i]==S.team[a[0]]))finish(S,S.team[a[0]],'capital')}else if(a.length==1)finish(S,a[0],'capital')}
// 팀전에서 팀의 땅
const teamLand=(S,t)=>S.team.reduce((n,x,p)=>n+(x==t&&S.alive[p]?land(S,p):0),0);
function slay(S,v,by,ev){if(by<S.n)S.kills[by]++;S.units=S.units.filter(x=>x!=v);ev.push({t:'die',u:v.id,c:v.c});if(S.boss&&v.p==S.n&&by<S.n){S.gold[by]+=COOP.loot;ev.push({t:'loot',c:v.c,n:COOP.loot})}}
// 유닛 u가 to 칸을 공격한다
function strike(S,u,to,ev){const p=u.p,v=unitAt(S,to);u.at=u.mv=1;
 if(v){const d=damage(S,u,v);wound(v,d);ev.push({t:'hit',by:u.id,u:v.id,c:v.c,d,k:u.k});
  if(v.hp<=0)slay(S,v,p,ev);
  else if(D(S,u.c,v.c)<=UNITS[v.k].rng){const e=damage(S,v,u);wound(u,e);ev.push({t:'hit',by:v.id,u:u.id,c:u.c,d:e,k:v.k});if(u.hp<=0)slay(S,u,v.p,ev)}}
 else if(S.boss&&to==S.boss.c){ev.push({t:'bite',by:u.id,c:to,d:UNITS[u.k].atk,k:u.k});maul(S,p,UNITS[u.k].atk,ev)}
 else if(fence(S,to,p)){const c=S.cells[to],d=Math.min(UNITS[u.k].atk,c.s.hp),left=c.s.hp-d;c.s=left?{...c.s,hp:left}:null;ev.push({t:'chip',by:u.id,c:to,d,k:u.k,left})}
 else{const o=S.caps.indexOf(to),d=UNITS[u.k].atk;S.wall[o]=Math.max(0,S.wall[o]-d);ev.push({t:'wall',by:u.id,c:to,d,k:u.k,left:S.wall[o]})}}

// ---------- 협동: 용 ----------
const roll=S=>(S.seed=S.seed*16807%2147483647)/2147483647;
function maul(S,p,d,ev){const B=S.boss;B.hp-=d;S.dealt[p]+=d;
 if(!B.hit.includes(p)){B.hit=[...B.hit,p];if(B.hit.length==3){B.hp-=COOP.combo;ev.push({t:'combo',c:B.c,d:COOP.combo})}}
 if(B.hp<=0){B.hp=0;finish(S,0,'boss');ev.push({t:'slain'})}
 else if(!B.rage&&B.hp<=B.max/2){B.rage=true;ev.push({t:'rage'})}}
const fury=S=>S.boss.dmg+(S.boss.rage?1:0);
// 다음 라운드 끝에 공격할 칸을 미리 정한다: 불길(부채꼴), 꼬리(둘레), 불덩이(유닛 주변)
function aim(S){const B=S.boss,o=S.cells[B.c],C=S.cells,open=i=>COST[C[i].t],men=S.units.filter(u=>u.p<S.n),kind=MOVES[S.theme][B.turn++%3],set=new Set();
 if(kind=='line'){const ray=d=>{const l=[];for(let k=2;k<=S.R;k++){const j=S.ix[key(o.q+DIR[d][0]*k,o.r+DIR[d][1]*k)];if(j!==undefined&&open(j))l.push(j)}return l};
  const wide=d=>[...new Set(ray(d).flatMap((i,k)=>k%2?[i]:[i,...near(S,i).filter(j=>open(j)&&D(S,j,B.c)==D(S,i,B.c))]))];
  const L=[0,1,2,3,4,5].map(d=>({f:wide(d),z:roll(S)})).map(x=>({...x,z:x.z+men.filter(u=>x.f.includes(u.c)).length*1.5})).sort((a,b)=>b.z-a.z);for(const x of L.slice(0,B.rage?4:2))x.f.forEach(i=>set.add(i))}
 else if(kind=='breath'){const ang=c=>Math.atan2(1.5*c.r,Math.sqrt(3)*(c.q+c.r/2)),fan=d=>C.flatMap((c,i)=>{const g=dist(c,o);if(g<2||g>S.R-1||!open(i))return[];let a=Math.abs(ang(c)-ang({q:DIR[d][0],r:DIR[d][1]}));a=Math.min(a,2*Math.PI-a);return a<.5237?[i]:[]});
  const L=[0,1,2,3,4,5].map(d=>({f:fan(d),z:roll(S)})).map(x=>({...x,z:x.z+men.filter(u=>x.f.includes(u.c)).length*1.5})).sort((a,b)=>b.z-a.z);for(const x of L.slice(0,B.rage?2:1))x.f.forEach(i=>set.add(i))}
 else if(kind=='tail')C.forEach((c,i)=>{const g=dist(c,o);if(open(i)&&g>=2&&g<=(B.rage?3:2))set.add(i)});
 else{const pool=[...men];for(let k=0;k<(B.rage?5:3)&&pool.length;k++){const u=pool.splice(roll(S)*pool.length|0,1)[0];for(const i of[u.c,...near(S,u.c)])if(open(i))set.add(i)}}
 B.kind=kind;B.aim=[...set].sort((a,b)=>a-b)}
// 부하: 맡은 수도로 가면서 닿는 것을 때린다. 지나간 땅은 주인이 없어지고 농장과 병영은 불탄다
function prowl(S,m,ev){m.mv=m.st?1:0;m.at=0;delete m.st;delete m.sh;if(!S.alive[m.g])m.g=S.caps.map((c,p)=>[S.alive[p]?D(S,m.c,c):99,p]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])[0][1];
 const goal=S.caps[m.g],R=reach(S,m);let best=[m.c,-1],top=-1e9;
 for(const i of[m.c,...Object.keys(R).map(Number)]){const z=-3*D(S,i,goal);if(i==goal){top=1e4;best=[i,-1]}if(z>top){top=z;best=[i,-1]}
  for(const t of targets(S,m,i)){const v=unitAt(S,t),y=z+(v?18+(damage(S,m,v)>=v.hp?14:0):t==goal?26:S.caps.includes(t)?20:9);if(y>top){top=y;best=[i,t]}}}
 const[to,t]=best;if(to!=m.c){const from=m.c,path=R[to].path;m.c=to;m.mv=1;const burnt=[];let fell=-1;for(const i of path){const c=S.cells[i],o=S.caps.indexOf(i);if(o>=0&&S.alive[o])fell=o;if(c.o>=0){c.o=-1;if(c.s){c.s=null;burnt.push(i)}}}
  ev.push({t:'prowl',u:m.id,from,path});for(const c of burnt)ev.push({t:'raze',c});if(fell>=0){fall(S,fell,-1);ev.push({t:'fall',p:fell})}}
 if(!S.over&&t>=0&&targets(S,m).includes(t))strike(S,m,t,ev)}
function dragon(S){const ev=[],B=S.boss,d=fury(S);ev.push({t:'boss'});
 if(B.aim.length){const hot=new Set(B.aim);ev.push({t:'blaze',kind:B.kind,cells:B.aim});
  for(const u of[...S.units])if(u.p<S.n&&hot.has(u.c)){const e=d-(S.cells[u.c].t=='f'?1:0);wound(u,e);ev.push({t:'burn',u:u.id,c:u.c,d:e});if(u.hp<=0)slay(S,u,S.n,ev)}
  for(const i of B.aim){const c=S.cells[i],o=S.caps.indexOf(i);if(c.s?.hp){const left=Math.max(0,c.s.hp-d);ev.push({t:'scorch',c:i,d,left});c.s=left?{...c.s,hp:left}:null}else if(o>=0&&S.alive[o]&&S.wall[o]>0){const e=Math.min(S.wall[o],COOP.burn);S.wall[o]-=e;ev.push({t:'scorch',c:i,d:e,left:S.wall[o],wall:1})}}}
 for(const m of S.units.filter(u=>u.p==S.n)){if(S.over)return ev;if(S.units.includes(m))prowl(S,m,ev)}if(S.over)return ev;
 if(S.round%COOP.every==COOP.every-1){const want=S.caps.flatMap((c,p)=>S.alive[p]?[p]:[]);const L=LEVEL[S.level],base=want.length;for(let k=0;k<L.more;k++)want.push(want[(S.round/COOP.every+k|0)%base]);const calm=want.length;if(B.rage)want.push(...want.slice(0,base));
  for(const[k,g]of want.entries()){
   // 외계 여왕은 분노하면 맡은 수도와 가까운 웜홀에서도 부하를 보낸다. 웜홀에 누가 서 있으면 못 나온다
   const gate=k>=calm&&S.holes.length?[...S.holes].sort((a,b)=>D(S,a,S.caps[g])-D(S,b,S.caps[g])||a-b)[0]:-1;if(gate>=0&&unitAt(S,gate))continue;
   const to=gate>=0?gate:S.cells.flatMap((c,i)=>COST[c.t]&&D(S,i,B.c)==2&&!unitAt(S,i)&&!c.s?[i]:[]).sort((a,b)=>D(S,a,S.caps[g])-D(S,b,S.caps[g])||a-b)[0];if(to===undefined)continue;
   const u={id:S.nid++,p:S.n,k:'imp',c:to,hp:Math.min(UNITS.imp.hp,L.pup+(S.round>>1)),mv:1,at:1,g};S.units.push(u);ev.push({t:'hatch',u:u.id,c:to,gate:gate>=0})}}
 aim(S);B.hit=[];ev.push({t:'aim',kind:B.kind});return ev}
// ---------- 능력 카드 ----------
// 카드를 쓸 수 있는 칸. 대상이 필요 없는 카드는 null
function aims(S,p,k){const mine=S.units.filter(u=>u.p==p),foes=S.units.filter(u=>foe(S,u.p,p)),by=(i,r)=>mine.some(u=>D(S,u.c,i)<=r);
 return k=='again'?mine.filter(u=>(u.at||u.mv)&&!u.nw).map(u=>u.c):k=='push'?foes.filter(v=>by(v.c,1)).map(v=>v.c):k=='freeze'?foes.filter(v=>!v.st&&by(v.c,3)).map(v=>v.c):k=='shield'?mine.map(u=>u.c)
 :k=='fire'?S.cells.flatMap((c,i)=>(COST[c.t]||S.boss?.c==i)&&by(i,3)?[i]:[]):k=='recruit'?spawns(S,p):null}
function cast(S,p,k,to,ev){const at=i=>unitAt(S,i);
 if(k=='gold'){S.gold[p]+=CARDS.gold;ev.push({t:'loot',c:S.caps[p],n:CARDS.gold})}
 else if(k=='rush')S.haste=true;
 else if(k=='heal'){for(const u of S.units)if(u.p==p){const n=Math.min(CARDS.heal,UNITS[u.k].hp-u.hp);if(n>0){u.hp+=n;ev.push({t:'heal',u:u.id,c:u.c,n})}}}
 else if(k=='again'){const u=at(to);u.mv=u.at=0;ev.push({t:'again',u:u.id,c:to})}
 else if(k=='shield'){for(const u of S.units)if(!foe(S,u.p,p)&&D(S,u.c,to)<=1){u.sh=CARDS.shield;ev.push({t:'guard',u:u.id,c:u.c})}}
 else if(k=='freeze'){const v=at(to);v.st=1;ev.push({t:'stun',u:v.id,c:to})}
 else if(k=='recruit'){const u={id:S.nid++,p,k:'inf',c:to,hp:UNITS.inf.hp,mv:0,at:0};S.units.push(u);ev.push({t:'buy',u:u.id,c:to})}
 else if(k=='push'){const v=at(to),a=S.cells[S.units.find(u=>u.p==p&&D(S,u.c,to)==1).c],b=S.cells[to],j=S.ix[key(2*b.q-a.q,2*b.r-a.r)];
  if(j!==undefined&&COST[S.cells[j].t]&&S.cells[j].t!='c'&&!at(j)&&!walled(S,j,v.p)){v.c=j;ev.push({t:'shove',u:v.id,from:to,c:j})}
  else{wound(v,CARDS.push);ev.push({t:'shove',u:v.id,from:to,c:to},{t:'burn',u:v.id,c:to,d:CARDS.push});if(v.hp<=0)slay(S,v,p,ev)}}
 else if(k=='fire'){const zone=[to,...near(S,to)];ev.push({t:'bomb',cells:zone});
  for(const v of[...S.units])if(foe(S,v.p,p)&&zone.includes(v.c)){wound(v,CARDS.fire);ev.push({t:'burn',u:v.id,c:v.c,d:CARDS.fire});if(v.hp<=0)slay(S,v,p,ev)}
  for(const i of zone){const c=S.cells[i];if(fence(S,i,p)){const left=Math.max(0,c.s.hp-CARDS.fire);c.s=left?{...c.s,hp:left}:null;ev.push({t:'scorch',c:i,d:CARDS.fire,left})}}
  if(S.boss&&zone.some(i=>D(S,i,S.boss.c)<=1)){ev.push({t:'maul',c:S.boss.c,d:CARDS.boss});maul(S,p,CARDS.boss,ev)}}}
// 행동: {t:'pick',i} 카드 고르기, {t:'card',i,to} 카드 쓰기, {t:'gift',to,n} 협동에서 동료에게 금 보내기, {t:'move',u,to} {t:'atk',u,to} {t:'buy',k,to} {t:'build',k,to} {t:'end'}. 규칙에 어긋나면 null, 아니면 일어난 일 목록
function apply(S,a){
 if(S.over)return null;const p=S.cur,ev=[],u=a.u&&S.units.find(x=>x.id==a.u&&x.p==p);
 if(a.t=='move'){const r=u&&reach(S,u)[a.to];if(!r)return null;const from=u.c;u.c=a.to;u.mv=1;let got=0,fell=-1;
  for(const i of r.path){const c=S.cells[i];if(!grab(S,c.o,p))continue;got++;const o=S.caps.indexOf(i);if(o>=0&&o!=p&&S.alive[o])fell=o;if(c.o!=p&&c.s?.k=='camp')c.s={...c.s,n:now(c.s,'every')};c.o=p}
  ev.push({t:'move',u:u.id,from,path:r.path,got});if(fell>=0){fall(S,fell,p);ev.push({t:'fall',p:fell})}}
 else if(a.t=='atk'){if(!u||!targets(S,u).includes(a.to))return null;strike(S,u,a.to,ev)}
 else if(a.t=='gift'){if(!S.boss&&!S.team||a.to==p||!S.alive[a.to]||foe(S,a.to,p)||!Number.isInteger(a.n)||a.n<1||S.gold[p]<a.n)return null;S.gold[p]-=a.n;S.gold[a.to]+=a.n;ev.push({t:'gift',from:p,p:a.to,n:a.n})}
 else if(a.t=='pick'){if(!S.offer?.[a.i])return null;S.cards[p]=[...S.cards[p],S.offer[a.i]];ev.push({t:'pick',p,k:S.offer[a.i]});S.offer=null}
 else if(a.t=='card'){const k=S.cards?.[p][a.i];if(!k||S.used)return null;const l=aims(S,p,k);if(l?!l.includes(a.to):a.to!==undefined)return null;S.cards[p]=S.cards[p].filter((_,i)=>i!=a.i);S.used=true;ev.push({t:'card',p,k,c:a.to??S.caps[p]});cast(S,p,k,a.to,ev);if(S.over)ev.push({t:'over'})}
 else if(a.t=='buy'){const K=UNITS[a.k];if(!K||a.k=='imp'||S.gold[p]<K.cost||!spawns(S,p).includes(a.to))return null;S.gold[p]-=K.cost;
  const n={id:S.nid++,p,k:a.k,c:a.to,hp:K.hp,mv:1,at:1};if(S.cards)n.nw=1;S.units.push(n);ev.push({t:'buy',u:n.id,c:a.to})}
 else if(a.t=='up'){const g=S.cells[a.to]&&upCost(S,p,a.to);if(!g||S.upped||S.gold[p]<g)return null;S.gold[p]-=g;S.upped=true;const c=S.cells[a.to],s={...c.s,lv:c.s.lv+1};if(BUILDS[s.k].hp)s.hp=now(s,'hp');if(s.k=='camp')s.n=Math.min(s.n,now(s,'every'));c.s=s;ev.push({t:'up',c:a.to,k:s.k,lv:s.lv})}
 else if(a.t=='build'){const B=BUILDS[a.k];if(!B||S.gold[p]<B.cost||!sites(S,p,a.k).includes(a.to))return null;S.gold[p]-=B.cost;S.built=true;S.cells[a.to].s={k:a.k,lv:1,hp:B.hp?B.hp[0]:0};if(B.every)S.cells[a.to].s.n=B.every[0];ev.push({t:'build',c:a.to,k:a.k})}
 else if(a.t=='end'&&S.offer){S.cards[p]=[...S.cards[p],S.offer[0]];S.offer=null;return apply(S,a)}
 else if(a.t=='end'&&S.boss){if(S.cards)S.used=S.haste=false;S.built=S.upped=false;let q=S.alive.findIndex((x,i)=>x&&i>p);
  if(q<0){ev.push(...dragon(S));if(!S.over&&S.round==S.maxRound)finish(S,-1,'time');if(S.over){ev.push({t:'over'});return ev}S.round++;q=S.alive.indexOf(true)}
  S.cur=q;ev.push({t:'turn',p:q});if(S.round>1)ev.push(...begin(S,q))}
 else if(a.t=='end'){if(S.cards)S.used=S.haste=false;S.built=S.upped=false;let q=p,wrap=false;do{q=(q+1)%S.n;if(q==0)wrap=true}while(!S.alive[q]);
  if(wrap&&++S.round>S.maxRound){S.round=S.maxRound;if(S.team){const x=teamLand(S,0),y=teamLand(S,1);finish(S,x==y?-1:x>y?0:1,'land');return[{t:'over'}]}const L=S.alive.map((x,i)=>x?land(S,i):-1),m=Math.max(...L),w=L.flatMap((x,i)=>x==m?[i]:[]);finish(S,w.length==1?w[0]:-1,'land');return[{t:'over'}]}
  S.cur=q;ev.push({t:'turn',p:q});if(S.round>1)ev.push(...begin(S,q))}
 else return null;
 return ev}

// 컴퓨터의 건설: 여유 있으면 농장, 수도가 위험하면 탑과 방벽, 돈이 많이 남으면 앞쪽에 병영
function raise(S,w,rnd,{p,foes,g,even,alarm}){if(S.upped||!w.eco||w.dull&&rnd()>.15)return null;const left=S.maxRound-S.round;let best=null,top=0;
 S.cells.forEach((c,i)=>{const cost=upCost(S,p,i);if(!cost||g<cost)return;let near=99;for(const f of foes)near=Math.min(near,trip(S,f.c,i));const k=c.s.k,l=c.s.lv,B=BUILDS[k];let z=0;
  if(k=='farm'||k=='camp'){const gain=k=='farm'?B.gold[l]-B.gold[l-1]:10/B.every[l]-10/B.every[l-1],pay=cost/gain;if(near>3&&!alarm&&even>=.85&&left>pay+3)z=12-pay+(w.eco>1?2:0)}
  else if(k=='tower'){if(near<=4&&g>=cost+14)z=5}else if(near<=2&&g>=cost+12)z=3;
  z*=w.eco<1?rnd():1;if(z>top){top=z;best={t:'up',to:i}}});return best}
function plan(S,w,rnd,{p,mine,foes,g,net,alarm,cap,pw,worth}){
 const rich=raise(S,w,rnd,{p,foes,g,alarm,even:pw/(worth(foes)/(S.alive.filter((x,o)=>x&&foe(S,o,p)).length||1)+5)});if(rich)return rich;
 if(S.built||g<6||!w.eco)return null;const lots=sites(S,p,'wall');if(!lots.length)return null;
 const gap=i=>foes.reduce((m,f)=>Math.min(m,trip(S,f.c,i)),99),best=(f)=>{let b=null,t=-1e9;for(const i of lots){const s=f(i);if(s>t){t=s;b=i}}return t>-1e8?b:null},go=(k,i)=>i===null||w.ban?.includes(k)?null:{t:'build',k,to:i};
 if(w.dull){if(rnd()>.12)return null;const k=['tower','wall','farm'][rnd()*3|0];return g>=BUILDS[k].cost&&sites(S,p,k).length?go(k,lots[rnd()*lots.length|0]):null}
 const rivals=S.alive.filter((x,o)=>x&&foe(S,o,p)).length||1,even=pw/(worth(foes)/rivals+5),near=foes.filter(f=>trip(S,f.c,cap)<=5).length,left=S.maxRound-S.round;
 // 탑은 유닛을 뽑고도 남을 때, 적이 다음 턴쯤 다가올 자리에 세운다
 const front=i=>{const on=mine.some(u=>u.c==i),d=gap(i);if(d<=(on?0:1))return-1e9;let n=0;for(const f of foes)if(trip(S,f.c,i)<=4)n++;return n*2-Math.abs(d-3)-D(S,i,cap)*.4+(on?2:0)};
 if(near&&g>=BUILDS.tower.cost+20&&owns(S,p,'tower')<4){const i=best(front);if(i!==null)return go('tower',i)}
 if(alarm){if(g<10&&mine.length>=alarm)return go('wall',best(i=>S.units.some(u=>u.c==i)||D(S,i,cap)>1?-1e9:-gap(i)));return null}
 if(g>=BUILDS.farm.cost&&left>=9&&owns(S,p,'farm')<(w.eco>1?4:3)&&mine.length>=3&&!foes.some(f=>trip(S,f.c,cap)<=5)&&even>=(w.eco>1?.8:1)&&(w.eco>=1||rnd()<.3))return go('farm',best(i=>gap(i)<=3?-1e9:Math.min(gap(i),8)-D(S,i,cap)*.8));
 if(g>=BUILDS.camp.cost+(w.eco>1?0:6)&&left>=8&&sites(S,p,'camp').length&&mine.length>=2&&net>=4&&even>=(w.eco>1?.75:.9)&&(w.eco>=1||rnd()<.3)){
  const goal=S.caps.filter((c,o)=>foe(S,o,p)&&S.alive[o]),i=best(i=>gap(i)<=4?-1e9:-Math.min(...goal.map(c=>trip(S,i,c)))*.6-D(S,i,cap)*.3);if(i!==null)return go('camp',i)}
 return null}
// 컴퓨터: 지금 할 가장 좋은 행동 하나를 고른다. 'end'가 나올 때까지 되풀이해 부른다
// 성향 w: cap 수도를 노리는 정도, risk 위험을 피하는 정도, wall 성벽 공격, noise 실수, blind 위험을 못 보는 정도, thrift 생산 습관
const STYLE={easy:{cap:9,risk:.25,wall:.5,noise:16,dull:1,eco:1},normal:{cap:22,risk:1,wall:1.4,noise:1.5,eco:1},
 rush:{cap:34,risk:.5,wall:2.2,noise:1.5,eco:0},safe:{cap:14,risk:1.7,wall:1,noise:1.5,eco:2},loose:{cap:22,risk:.8,wall:1.4,noise:6,eco:.4}};
// 협동 동료: 예고된 칸을 피하면서 용을 때리고, 수도로 오는 부하를 막는다
function ally(S,w,rnd){const p=S.cur,B=S.boss,C=S.cells,cap=S.caps[p],mine=S.units.filter(u=>u.p==p),imps=S.units.filter(u=>u.p==S.n),hot=new Set(B.aim),d0=fury(S),g=S.gold[p],left=S.maxRound-S.round;
 const near_=imps.filter(m=>D(S,m.c,cap)<=4),goals=[];C.forEach((c,i)=>{if(COST[c.t]&&c.o<0)goals.push([i,c.t=='v'?15:5])});for(const m of imps)goals.push([m.c,D(S,m.c,cap)<=4?30:m.g==p?20:11]);
 const go=mine.length>=3||S.round>=5?24:9,pull=(u,i)=>{let b=-99;for(const[c,v]of goals)b=Math.max(b,v-1.7*D(S,i,c));return Math.max(b,go-1.7*Math.max(0,D(S,i,B.c)-1-UNITS[u.k].rng))};
 const care=(u,i)=>{let s=0,m=99;for(const f of S.units)if(f!=u&&f.p<S.n&&f.k!='med'){const d=D(S,i,f.c);if(f.p==p)m=Math.min(m,d);if(d==1)s+=1.5+(UNITS[f.k].hp-f.hp)*1.3}return s-(m<99?m*2:0)},want=(u,i)=>u.k=='med'?care(u,i):pull(u,i);
 const hurt=(u,i)=>{const K=UNITS[u.k],v=K.cost/K.hp;let t=0;if(hot.has(i))t+=d0-(C[i].t=='f'?1:0);for(const m of imps)if(D(S,m.c,i)<=3)t+=1.6;return w.risk*(Math.min(t,u.hp)*v*1.25+(t>=u.hp?K.cost*.5:0))};
 let best=null,top=0;for(const u of mine){if(u.at||w.dull&&rnd()<.25)continue;const K=UNITS[u.k],v=K.cost/K.hp,R=reach(S,u),stay=want(u,u.c)-hurt(u,u.c);
  for(const k of[u.c,...Object.keys(R)]){const i=+k,moved=i!=u.c;let s=want(u,i)-hurt(u,i)-stay;if(moved)for(const j of R[i].path)if(C[j].o<0)s+=C[j].t=='v'?20:3.5;
   const say=(z,a)=>{z+=rnd()*w.noise*.7;if(z>top+(w.dull?4:0)){top=z;best=a}};if(moved)say(s-.8,{t:'move',u:u.id,to:i});
   for(const t of targets(S,u,i)){let z=s;const e=t==B.c?null:unitAt(S,t);
    if(e){const d=damage(S,u,e);if(d>=e.hp)z+=20;else{z+=d*2.2;if(D(S,i,t)<=1)z-=Math.min(3,u.hp)*v*.8}if(D(S,t,cap)<=3)z+=8}
    else z+=K.atk*3.2+(left<6?6:0)+(!B.hit.includes(p)&&B.hit.length?B.hit.length*4:0);
    say(z+1,moved?{t:'move',u:u.id,to:i}:{t:'atk',u:u.id,to:t})}}}
 if(best)return best;
 if(mine.length>=3){const x=raise(S,w.eco===undefined?{...w,eco:1}:{...w,eco:Math.max(w.eco,.5)},rnd,{p,foes:imps,g,even:1,alarm:near_.length});if(x)return x}
 const lots=sites(S,p,'farm');if(lots.length&&!near_.length&&left>=9&&mine.length>=2&&g>=BUILDS.farm.cost&&!(w.dull&&rnd()<.6)){let to=lots[0],b=-99;for(const i of lots){const z=D(S,i,B.c)-D(S,i,cap)*.5;if(z>b){b=z;to=i}}return{t:'build',k:'farm',to}}
 if(near_.length&&g>=BUILDS.tower.cost+12&&owns(S,p,'tower')<2){const l=sites(S,p,'tower').filter(i=>D(S,i,cap)<=2&&!hot.has(i)).sort((a,b)=>D(S,a,near_[0].c)-D(S,b,near_[0].c));if(l.length)return{t:'build',k:'tower',to:l[0]}}
 const sp=spawns(S,p),net=income(S,p);if(sp.length&&g>=10&&net>=2&&!(w.dull&&rnd()<.4)){const n=k=>mine.filter(u=>u.k==k).length,fit=mine.length-n('med'),x=w.dull?{inf:rnd(),arc:rnd(),cav:rnd()}:{inf:9-2*n('inf')+near_.length*3,arc:13-2*n('arc'),cav:7-2.500*n('cav')+(S.round<5?5:0),med:fit>=4&&n('med')<fit/5?14:-9};
  const k0=Object.keys(x).sort((a,b)=>x[b]-x[a])[0],k=g>=UNITS[k0].cost?k0:near_.length||g+net<UNITS[k0].cost?'inf':null;if(k){const f={k,p,hp:UNITS[k].hp};let to=sp[0],b=-1e9;for(const i of sp){const z=want(f,i)-hurt(f,i)+rnd();if(z>b){b=z;to=i}}return{t:'buy',k,to}}}
 return{t:'end'}}
// 컴퓨터의 카드: 차례가 시작될 때 쓰면 좋은 것과, 다 움직인 뒤 쓰면 좋은 것을 나눠 본다
const TASTE={recruit:10,gold:9,fire:9,again:8,heal:6,freeze:6,rush:6,shield:5,push:4};
function deal(S,w,rnd,late){const p=S.cur,H=S.cards[p],mine=S.units.filter(u=>u.p==p),foes=S.units.filter(u=>foe(S,u.p,p)),cost=u=>UNITS[u.k].cost,cap=S.caps[p];let best=null,top=0;
 const say=(k,z,to)=>{z+=rnd();if(z>top){top=z;best={t:'card',i:H.indexOf(k)};if(to!==undefined)best.to=to}};
 if(w.dull&&rnd()<.75)return null;
 for(const k of new Set(H)){
  if(!late){if(k=='gold')say(k,8);
   if(k=='recruit')for(const i of aims(S,p,k)){let d=99;for(const f of foes)d=Math.min(d,trip(S,f.c,i));say(k,9-Math.abs(d-2)*.4,i)}
   if(k=='heal'){const n=mine.reduce((a,u)=>a+Math.min(CARDS.heal,UNITS[u.k].hp-u.hp),0);if(n>=8)say(k,n)}
   if(k=='rush'&&mine.filter(u=>!u.mv).length>=4)say(k,5);
   if(k=='fire')for(const i of aims(S,p,k)){let z=-7;for(const v of foes)if(D(S,v.c,i)<=1)z+=v.hp+(v.sh||0)<=CARDS.fire?cost(v)*.9:4;if(S.boss&&D(S,i,S.boss.c)<=2)z+=12;if(z>0)say(k,z,i)}
   if(k=='freeze')for(const i of aims(S,p,k)){const v=unitAt(S,i),d=trip(S,i,cap);if(d<=5)say(k,cost(v)*.5+(5-d),i)}
   if(k=='push')for(const i of aims(S,p,k)){const v=unitAt(S,i);if(D(S,i,cap)<=2)say(k,7,i);else if(v.hp<=CARDS.push)say(k,4,i)}}
  else{if(k=='again')for(const i of aims(S,p,k)){const u=unitAt(S,i),T={...u,mv:0,at:0},t=targets(S,T);let z=0;for(const c of t){const v=c==S.boss?.c?null:unitAt(S,c);z=Math.max(z,v?(damage(S,u,v)>=v.hp?cost(v):6):S.caps.includes(c)?12+(UNITS[u.k].atk>=S.wall[S.caps.indexOf(c)]?30:0):c==S.boss?.c?9:3)}if(z>=6)say(k,z,i)}
   if(k=='shield')for(const i of aims(S,p,k)){let z=-5;for(const u of S.units)if(!foe(S,u.p,p)&&D(S,u.c,i)<=1&&(S.boss?.aim.includes(u.c)||foes.some(f=>trip(S,f.c,u.c)<=legs(S,f)+UNITS[f.k].rng)))z+=u.p==p?4:3;if(z>0)say(k,z,i)}}}
 return best}
function think(S,w=STYLE.normal,rnd=Math.random){if(!S.cards)return muse(S,w,rnd);
 if(S.offer){let b=0,z=-1;S.offer.forEach((k,i)=>{const v=w.dull?rnd():TASTE[k]*(S.boss?k=='fire'?1.4:k=='push'?.4:1:1)-(S.cards[S.cur].includes(k)?2:0)+rnd()*2;if(v>z){z=v;b=i}});return{t:'pick',i:b}}
 const can=!S.used&&S.cards[S.cur].length;if(can){const a=deal(S,w,rnd,false);if(a)return a}
 const a=muse(S,w,rnd);if(can&&'buybuildend'.includes(a.t)){const b=deal(S,w,rnd,true);if(b)return b}return a}
function muse(S,w,rnd){
 if(S.boss)return ally(S,w,rnd);
 const p=S.cur,mine=S.units.filter(u=>u.p==p),foes=S.units.filter(u=>foe(S,u.p,p)),C=S.cells,cap=S.caps[p],at={};for(const u of S.units)at[u.c]=u;
 const worth=us=>us.reduce((n,u)=>n+UNITS[u.k].cost*u.hp/UNITS[u.k].hp,0),pw=worth(mine)+5,lands=S.alive.map((x,o)=>x&&(!S.team||foe(S,o,p))?land(S,o):0),lead=Math.max(...lands);
 const push=o=>Math.min(2,pw/(worth(foes.filter(u=>u.p==o))+5))+(S.n>2&&o!=p&&lands[o]==lead?.35:0);
 const goals=[];C.forEach((c,i)=>{if(grab(S,c.o,p)&&COST[c.t]&&c.t!='c')goals.push([i,c.t=='v'?16:c.o<0?5:7])});
 S.caps.forEach((c,o)=>{if(foe(S,o,p)&&S.alive[o])goals.push([c,w.cap*push(o)*(1.3-.015*S.wall[o])])});
 let alarm=0;for(const f of foes)if(trip(S,f.c,cap)<=3){alarm++;goals.push([f.c,24])}
 if(S.team&&!w.dull)S.caps.forEach((c,o)=>{if(o!=p&&S.alive[o]&&!foe(S,o,p))for(const f of foes)if(trip(S,f.c,c)<=2)goals.push([f.c,20])});
 const guns=C.flatMap((c,i)=>c.s?.k=='tower'&&foe(S,c.o,p)?[i]:[]);
 const pc={},dc={},pull=i=>{if(pc[i]!==undefined)return pc[i];let b=-99;const c=C[i];for(const[g,v]of goals){if(v<=b)continue;const s=v-1.6*trip(S,i,g)+(c.t=='r'?.8:0);if(s>b)b=s}return pc[i]=b};
 const danger=(u,i)=>{const k=(u.k=='cav'?1e4:0)+i;if(dc[k]!==undefined)return dc[k];let t=0;for(const f of foes)if(trip(S,f.c,i)<=legs(S,f)+UNITS[f.k].rng)t+=damage(S,f,u,i);for(const j of guns)if(D(S,i,j)<=now(C[j].s,'rng'))t+=now(C[j].s,'dmg');return dc[k]=t};
 // 치료 유닛은 다친 아군 옆을 좋아한다
 const care=(u,i)=>{let s=0,m=99;for(const f of mine)if(f!=u&&f.k!='med'){const d=D(S,i,f.c);m=Math.min(m,d);if(d==1)s+=2+(UNITS[f.k].hp-f.hp)*1.3}return s-(m<99?m*2:0)},want=(u,i)=>u.k=='med'?care(u,i):pull(i);
 let best=null,top=0;
 for(const u of mine){if(u.at||w.dull&&rnd()<.3)continue;const K=UNITS[u.k],v=K.cost/K.hp,R=reach(S,u);
  const risk=(i,hp)=>{const t=danger(u,i);return w.risk*(Math.min(t*.45,hp)*v*.7+(t>=hp?K.cost*.18:0))};
  const guard=i=>i==cap&&alarm&&!w.dull?14:0,stay=want(u,u.c)-risk(u.c,u.hp)+guard(u.c);
  for(const k of[u.c,...Object.keys(R)]){const i=+k,moved=i!=u.c;let s=-stay-risk(i,u.hp)+guard(i)+want(u,i);
   if(moved)for(const j of R[i].path){const c=C[j];if(!grab(S,c.o,p))continue;s+=c.t=='c'?9999:c.t=='v'?(c.o<0?22:28):c.o<0?4:7;if(c.s)s+=(c.s.k=='farm'?14:c.s.k=='camp'?18:0)*(.6+.4*c.s.lv)}
   const say=(sc,a)=>{sc+=rnd()*w.noise;if(sc>top+(w.dull?w.noise*.35:0)){top=sc;best=a}};
   if(moved)say(s-.8,{t:'move',u:u.id,to:i});
   for(const t of targets(S,u,i)){let z=s;const e=at[t];
    if(e){const E=UNITS[e.k],d=damage(S,u,e);if(d>=e.hp)z+=e.hp*E.cost/E.hp*1.3+E.cost*.8;else{z+=d*E.cost/E.hp*1.3;if(D(S,i,t)<=E.rng){const b=damage(S,e,u,i);z-=Math.min(b,u.hp)*v+(b>=u.hp?K.cost*.6:0)}}if(D(S,t,cap)<=2)z+=10;
     if(w.wall>1&&C[t].t=='c'&&C[t].o==e.p)z+=8}
    else if(C[t].s?.hp)z+=2+Math.min(K.atk,C[t].s.hp)*(C[t].s.k=='tower'?2.4:1.6)*w.wall;
    else{const h=S.wall[S.caps.indexOf(t)];z+=(8+K.atk*3+(K.atk>=h?30:0))*w.wall}
    say(z+1,moved?{t:'move',u:u.id,to:i}:{t:'atk',u:u.id,to:t})}}}
 if(best)return best;
 const g=S.gold[p],net=income(S,p),sp=spawns(S,p);
 const b=plan(S,w,rnd,{p,mine,foes,g,net,alarm,cap,pw,worth});if(b)return b;
 if(sp.length&&g>=10&&(net>=3||alarm)&&!(w.dull&&!alarm&&rnd()<.55)){const cnt=(a,k)=>a.filter(u=>u.k==k).length,x={inf:10+5*cnt(foes,'cav')-2*cnt(mine,'inf'),arc:7+4*cnt(foes,'inf')-4*cnt(mine,'arc'),cav:8+5*cnt(foes,'arc')-4*cnt(mine,'cav')+(S.round<8?4:0)},fit=mine.length-cnt(mine,'med');
  if(!w.ban?.includes('med')&&(w.dull?fit>2&&rnd()<.3:g>=22&&fit>=4&&cnt(mine,'med')<fit/6&&mine.filter(u=>UNITS[u.k].hp-u.hp>=3).length>=2))x.med=w.dull?.6:15;
  if(w.dull)for(const k in x)x[k]=rnd();
  const top=Object.keys(x).sort((a,b)=>x[b]-x[a])[0],k=g>=UNITS[top].cost?top:alarm||w.dull||g+net<UNITS[top].cost?'inf':null;
  if(k){const f={k,p,hp:UNITS[k].hp};let to=sp[0],b=-1e9;for(const i of sp){const s=want(f,i)-danger(f,i)*.8+(alarm&&i==cap?20:0)+(k=='arc'?-1:0)+rnd();if(s>b){b=s;to=i}}return{t:'buy',k,to}}}
 return{t:'end'}}

// 어려움: 성향을 바꿔 가며 이번 턴을 끝까지 머릿속으로 두어 보고, 상대의 다음 턴까지 본 뒤 가장 나은 것을 고른다
const clone=S=>({...S,cells:S.cells.map(c=>({...c})),units:S.units.map(u=>({...u})),gold:[...S.gold],alive:[...S.alive],wall:[...S.wall],caps:S.caps,kills:[...S.kills],...(S.cards?{cards:[...S.cards]}:{}),...(S.boss?{boss:{...S.boss},dealt:[...S.dealt]}:{})});
function value(S,p){if(S.boss){if(S.over)return S.win==0?1e5:-1e5;let t=-S.boss.hp*1.6;S.alive.forEach((x,o)=>{t+=x?S.wall[o]*1.5+(income(S,o)*Math.min(5,S.maxRound-S.round)*.7+S.gold[o]*.6)*(o==p?1:.5):-90});for(const u of S.units)t+=u.p==S.n?-9-u.hp:UNITS[u.k].cost*(.35+.65*u.hp/UNITS[u.k].hp);return t}
 if(S.over)return S.win==(S.team?S.team[p]:p)?1e5:-1e5;const v=S.alive.map((x,o)=>{if(!x)return-60;let t=S.gold[o]*.8+income(S,o)*4+land(S,o)*(S.round>S.maxRound-4?4:1)+S.wall[o]*1.6;for(const u of S.units)if(u.p==o)t+=UNITS[u.k].cost*(.35+.65*u.hp/UNITS[u.k].hp);for(const c of S.cells)if(c.o==o&&c.s)t+=c.s.k=='tower'?11*c.s.lv:c.s.k=='wall'?c.s.hp*.5:c.s.k=='camp'?18*c.s.lv:5*c.s.lv;return t});
 if(S.team)return v.reduce((t,x,o)=>t+(S.team[o]!=S.team[p]?-x:o==p?x:x*.8),0)-(S.alive[p]?0:200);
 const r=v.filter((_,o)=>o!=p&&S.alive[o]);return v[p]-(r.length?Math.max(...r)*.6+r.reduce((a,b)=>a+b,0)/r.length*.4:0)+40*S.alive.filter(x=>!x).length-(S.alive[p]?0:1e4)}
const DRAFTS=['normal','rush','safe','loose','rush','loose','safe','loose','rush','loose','safe','loose'];
function draft(S,k,rnd=Math.random){const p=S.cur,T=clone(S),seq=[];let n=0;
 while(!T.over&&T.cur==p&&n++<200){const a=think(T,STYLE[DRAFTS[k]],rnd);if(!apply(T,a))break;seq.push(a)}
 for(let r=0;r<S.n-1&&!T.over&&T.cur!=p&&T.alive[p];r++){const q=T.cur;n=0;while(!T.over&&T.cur==q&&n++<200)if(!apply(T,think(T,STYLE.normal,rnd)))break}
 return{seq,score:value(T,p)}}
return{now,upCost,teamLand,CARDS,aims,COOP,LEVEL,MOVES,foe,grab,fury,MAPS,UNITS,BUILDS,sites,owns,fence,WALL,LAND,COST,create,apply,reach,targets,spawns,income,land,unitAt,damage,dist,think,walled,D,legs,near,STYLE,DRAFTS,draft}})();
if(typeof module!='undefined')module.exports=Engine;
