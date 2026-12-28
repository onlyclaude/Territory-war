// 온라인 연결. 화면과 떨어져 있고, 화면은 Net의 함수와 hook만 쓴다.
// 방 정보(doc)는 번호(v)가 큰 것이 이기고, 판은 행동 목록(L)으로만 주고받는다. 각자 "몇 번째까지 받았는지"를 2초마다 알리므로,
// 빠진 행동은 누구에게서든 다시 받을 수 있고 방장이 나가도 남은 사람으로 판이 이어진다.
// 중계 통로(F1 게임과 같은 코드): 기기끼리 직접 이어지지 않을 때 공개 MQTT 서버로 전달한다
const RL=(()=>{const URLS=/*RL*/['wss://broker.emqx.io:8084/mqtt','wss://mqtt.eclipseprojects.io:443/mqtt','wss://broker.hivemq.com:8884/mqtt']/*RL*/,te=new TextEncoder(),td=new TextDecoder(),S=URLS.map(()=>({})),subs=new Map();let on=0,pid=1;
 const str=s=>{const b=te.encode(s);return[b.length>>8,b.length&255,...b]},pk=(t,...P)=>{let n=0;for(const p of P)n+=p.length;const h=[t];let l=n;do{let b=l%128;l=l/128|0;h.push(l?b|128:b)}while(l);const o=new Uint8Array(h.length+n);o.set(h);let i=h.length;for(const p of P){o.set(p,i);i+=p.length}return o};
 const tx=(s,b)=>{try{if(s.ws?.readyState==1)s.ws.send(b)}catch{}},sub=(s,t)=>tx(s,pk(0x82,[0,pid=pid%250+1],str(t),[0]));
 const open=i=>{const s=S[i];clearTimeout(s.t);s.ok=0;let w;try{w=new WebSocket(URLS[i],'mqtt')}catch{return}s.ws=w;w.binaryType='arraybuffer';let buf=new Uint8Array(0);const kill=setTimeout(()=>{if(!s.ok)w.close()},9000);
  w.onopen=()=>tx(s,pk(0x10,str('MQTT'),[4,2,0,50],str('rwr'+Math.random().toString(36).slice(2,14))));
  w.onmessage=e=>{const d=new Uint8Array(e.data),n=new Uint8Array(buf.length+d.length);n.set(buf);n.set(d,buf.length);buf=n;for(;;){if(buf.length<2)return;let l=0,m=1,j=1,b;do{if(j>=buf.length)return;b=buf[j++];l+=(b&127)*m;m*=128}while(b&128&&j<6);if(buf.length<j+l)return;const t=buf[0],x=buf.subarray(j,j+l);buf=buf.slice(j+l);
   if(t>>4==2){if(x[1]){w.close();return}s.ok=1;s.up=Date.now();for(const k of subs.keys())sub(s,k)}
   else if(t>>4==3&&l<20000){const tl=x[0]<<8|x[1],h=subs.get(td.decode(x.subarray(2,2+tl)));if(h){let o;try{o=JSON.parse(td.decode(x.subarray(2+tl+(t&6?2:0))))}catch{continue}if(o&&typeof o=='object')h(i,o)}}}};
  w.onerror=()=>{};w.onclose=()=>{clearTimeout(kill);if(s.ws!=w)return;s.ok=0;if(on)s.t=setTimeout(()=>open(i),3000+Math.random()*2000)}};
 const ups=()=>S.map((s,i)=>s.ok?i:-1).filter(i=>i>=0);
 setInterval(()=>S.forEach(s=>s.ok&&tx(s,pk(0xC0))),20000);
 return{ups,n:URLS.length,names:()=>ups().map(i=>URLS[i].split('/')[2].split(':')[0]),since:()=>Math.min(...S.map(s=>s.ok?s.up:Infinity)),start(){if(!on){on=1;URLS.forEach((_,i)=>open(i))}},ready:ms=>new Promise(ok=>{const t=Date.now(),f=()=>ups().length?ok(true):Date.now()-t>ms?ok(false):setTimeout(f,60);f()}),
  sub(t,h){subs.set(t,h);S.forEach(s=>s.ok&&sub(s,t))},unsub(t){subs.delete(t);S.forEach(s=>s.ok&&tx(s,pk(0xA2,[0,pid=pid%250+1],str(t))))},
  pub(t,o,L){const b=pk(0x30,str(t),te.encode(JSON.stringify(o)));for(const i of L||ups())if(!(S[i].ws?.bufferedAmount>20000))tx(S[i],b)}}})();
const Net=(()=>{
 const LIB=['https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js','https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'],PRE='realm-war-v1-',TOP='realm-war/1/',LEVELS=['easy','normal','hard'],GONE=60000,QUIET=9000,KEY='realm-war-room';
 const rid_=()=>Math.random().toString(36).slice(2,12),now=()=>Date.now(),hook={ui(){},begin(){},reset(){},note(){}};
 let id='',name='',code='',doc=null,phase='off',err='',step='',peer=null,door=null,doorT=0,libP=null,timer=0,lastSt=0,getT=0,born=0,L=[],H=[],over=false,live=false,want=-1,ready=false,tries=0;
 const M=new Map(),C=new Map(),dial=new Map();
 // ---------- 값 검사: 다른 기기가 보낸 것은 모두 확인해서 쓴다
 const str=(v,n=40)=>typeof v=='string'&&v.length<=n?v:'',clean=v=>(typeof v=='string'?v.replace(/[\p{C}<>&"'`]/gu,'').trim().slice(0,8):'')||'이름 없음';
 const act_=a=>{if(!a||typeof a!='object'||!['move','atk','buy','build','up','pick','card','gift','end'].includes(a.t))return null;const o={t:a.t};for(const k of['u','to','i','n'])if(Number.isInteger(a[k])&&a[k]>=0&&a[k]<1e6)o[k]=a[k];if(typeof a.k=='string'&&/^[a-z]{2,8}$/.test(a.k))o.k=a.k;return o};
 const pickOf=(v,l,d)=>l.includes(v)?v:d,cfg_=c=>{c=c&&typeof c=='object'?c:{};const md=pickOf(c.md,['vs','team','coop'],'vs'),n=md=='vs'?pickOf(c.n,[2,3,4],2):4,s=Array.isArray(c.seats)?c.seats:[];return{md,n,m:pickOf(c.m,['medieval','space','modern'],'medieval'),lvl:pickOf(c.lvl,LEVELS,'normal'),cd:c.cd!==false,lim:pickOf(c.lim,[0,90,180,300],180),seats:Array.from({length:4},(_,i)=>str(s[i])||'open')}};
 const doc_=d=>{if(!d||typeof d!='object'||!Number.isInteger(d.v)||!str(d.r)||!Array.isArray(d.order))return null;const order=d.order.slice(0,4).filter(x=>Array.isArray(x)&&str(x[0])).map(x=>[x[0],clean(x[1])]);let game=null;if(d.game&&str(d.game.g)&&Number.isInteger(d.game.seed)&&Array.isArray(d.game.own)){const c=cfg_(d.game.c);game={g:d.game.g,seed:d.game.seed,c,own:c.seats.slice(0,c.n).map((_,i)=>str(d.game.own[i])||'normal'),names:order&&Array.isArray(d.game.names)?d.game.names.slice(0,4).map(x=>x?clean(x):''):[]}}return{v:d.v,r:d.r,order,c:cfg_(d.c),game,over:!!d.over}};
 const mix=(h,s)=>{for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return h},push=a=>{H.push(mix(H.at(-1)??2166136261,JSON.stringify(a)));L.push(a)},sum=n=>n?H[n-1]:0;
 // ---------- 누가 있는가
 const seen=x=>x==id?0:now()-Math.max(M.get(x)?.t||0,born),left=x=>!!M.get(x)?.bye,alive=x=>x==id||!left(x)&&!!M.get(x)&&seen(x)<QUIET,absent=x=>x!=id&&(left(x)||seen(x)>GONE);
 const chief=()=>doc?(doc.order.find(x=>alive(x[0]))||[id])[0]:'',boss=()=>chief()==id;
 // ---------- 보내기: 직접 이어진 사람에게는 바로, 아닌 사람이 있으면 중계로도
 const send=(o,all)=>{o.f=id;if(doc)o.r=doc.r;for(const c of C.values())try{c.open&&c.send(o)}catch{}
  const direct=x=>{const p=M.get(x)?.tp;return p&&C.get(p)?.open};if(all||!doc||doc.order.some(x=>x[0]!=id&&!direct(x[0])))RL.pub(TOP+code,o)};
 const state=()=>{lastSt=now();send({t:'st',n:name,tp:peer?.id||'',len:doc?.game?L.length:0,sum:sum(L.length),g:doc?.game?.g||'',w:want,y:ready,d:doc,h:doc.order.filter(x=>x[0]!=id&&!left(x[0])).map(x=>[x[0],seen(x[0])])})};
 const bump=()=>{doc.v++;state();hook.ui()};
 // ---------- 받기
 function take(o){if(phase=='off'||!o||typeof o!='object'||!str(o.f)||o.f==id)return;
  if(o.t=='hi'){if(doc&&boss())admit(o);return}
  if(phase=='probe'){if(o.t=='st'&&o.d)tries=-1;return}
  if(o.t=='no'&&o.to==id&&phase=='join'){fail({full:'방이 가득 찼어요.',started:'이미 시작한 방이에요.'}[o.why]||'들어갈 수 없어요.');return}
  if(phase=='join'){const d=o.t=='st'&&doc_(o.d);if(!d||!d.order.some(x=>x[0]==id))return;doc=d;phase='room';born=now();err='';remember();if(d.game&&!d.over)begin();else hook.ui()}
  if(!doc||o.r!=doc.r)return;
  const m=M.get(o.f)||{};m.t=now();if(o.t=='bye'){m.bye=true;M.set(o.f,m);hook.ui();return}m.bye=false;M.set(o.f,m);
  if(o.t=='st'){m.n=clean(o.n);m.tp=str(o.tp,80);m.w=Number.isInteger(o.w)?o.w:-1;m.y=!!o.y;m.len=Number.isInteger(o.len)?o.len:0;m.g=str(o.g);
   // 나와는 안 이어졌지만 이 사람과는 이어진 사람의 소식
   if(Array.isArray(o.h))for(const h of o.h.slice(0,4)){if(!Array.isArray(h)||h[0]==id||!Number.isFinite(h[1])||h[1]<0||!doc.order.some(x=>x[0]==h[0]))continue;const q=M.get(h[0])||{t:0};if(!q.bye){q.t=Math.max(q.t||0,now()-h[1]);M.set(h[0],q)}}
   const d=doc_(o.d);if(d&&d.r==doc.r&&(d.v>doc.v||d.v==doc.v&&o.f==chief()&&JSON.stringify(d)!=JSON.stringify(doc))){const g=doc.game?.g;doc=d;if(!d.order.some(x=>x[0]==id)){phase='menu';doc=null;err='방에서 나왔어요.';hook.ui();return}if(d.game&&d.game.g!=g)begin();remember()}
   if(doc.game&&m.g==doc.game.g){if(m.len>L.length)ask(o.f,L.length);else if(m.len&&sum(m.len)!=o.sum&&o.f==chief()&&!boss())ask(o.f,0)}
   hook.ui();return}
  if(!doc.game||o.g!=doc.game.g)return;
  if(o.t=='act'){const a=act_(o.a);if(!a)return;if(o.i==L.length)push(a);else if(o.i>L.length)ask(o.f,L.length)}
  else if(o.t=='get'&&o.to==id&&Number.isInteger(o.i)&&o.i>=0){for(let i=o.i;i<L.length&&i<o.i+1200;i+=100)send({t:'log',to:o.f,g:doc.game.g,i,z:o.z?1:0,l:L.slice(i,i+100),end:i+100>=L.length})}
  else if(o.t=='log'&&o.to==id&&Array.isArray(o.l)){const l=o.l.slice(0,100).map(act_);if(l.includes(null))return;
   // 처음부터 다시 받는 경우: 다 모은 뒤에 바꾼다
   if(o.z){if(!o.i)fix=[];if(!fix||fix.length!=o.i)return;fix.push(...l);if(o.end){L=[];H=[];fix.forEach(push);fix=null;hook.reset()}return}
   l.forEach((a,k)=>{if(o.i+k==L.length)push(a)})}}
 let fix=null;
 const ask=(to,i)=>{if(now()-getT<700)return;getT=now();if(!i)fix=null;send({t:'get',to,g:doc.game.g,i,z:!i&&L.length?1:0})};
 // ---------- 방장이 하는 일
 const human=x=>x&&x!='open'&&!LEVELS.includes(x);
 function admit(o){const x=o.f,playing=doc.game&&!doc.over,m=M.get(x)||{};if(!doc.order.some(y=>y[0]==x)){if(playing){send({t:'no',to:x,why:'started'},1);return}if(doc.order.length>=doc.c.n){send({t:'no',to:x,why:'full'},1);return}doc.order.push([x,clean(o.n)])}
  m.t=now();m.bye=false;m.n=clean(o.n);m.tp=str(o.tp,80);M.set(x,m);seat();doc.v++;state();RL.pub(TOP+code,{t:'st',f:id,r:doc.r,n:name,tp:peer?.id||'',len:doc.game?L.length:0,sum:sum(L.length),g:doc.game?.g||'',w:want,y:ready,d:doc});hook.ui()}
 function seat(){const c=doc.c,s=c.seats,ids=doc.order.map(x=>x[0]);let ch=false;for(let i=0;i<4;i++)if(human(s[i])&&(!ids.includes(s[i])||i>=c.n||s.indexOf(s[i])<i)){s[i]='open';ch=true}
  for(const x of ids)if(!s.includes(x)){let i=s.findIndex((v,k)=>k<c.n&&v=='open');if(i<0)i=s.findIndex((v,k)=>k<c.n&&!human(v));if(i>=0){s[i]=x;ch=true}}return ch}
 function manage(){if(!doc||!boss()||doc.game&&!doc.over)return;let ch=false;const n0=doc.order.length;doc.order=doc.order.filter(x=>x[0]==id||!left(x[0])&&seen(x[0])<20000);ch=n0!=doc.order.length;
  for(const[x]of doc.order){const w=x==id?want:M.get(x)?.w??-1,s=doc.c.seats,i=s.indexOf(x);if(w>=0&&w<doc.c.n&&w!=i&&!human(s[w])){if(i>=0)s[i]='open';s[w]=x;ch=true}}
  if(seat())ch=true;if(ch)bump()}
 // ---------- 연결
 const load=()=>libP||(libP=(async()=>{for(const u of LIB){if(window.Peer)return true;await new Promise(r=>{const s=document.createElement('script');s.src=u;s.onload=s.onerror=r;document.head.append(s);setTimeout(r,7000)})}if(!window.Peer)libP=null;return!!window.Peer})());
 const ice=()=>{const b=window.peerjs?.util?.defaultConfig;return{...(b||{}),iceServers:[...(b?.iceServers||[{urls:'stun:stun.l.google.com:19302'}]),{urls:'stun:stun.cloudflare.com:3478'}]}};
 const openPeer=pid=>new Promise((ok,no)=>{const o={config:ice()},p=pid?new window.Peer(pid,o):new window.Peer(o);let d=0;const bad=e=>{if(d)return;d=1;clearTimeout(t);try{p.destroy()}catch{}no(Error(e?.type=='unavailable-id'?'taken':'blocked'))},t=setTimeout(bad,8000);p.on('open',()=>{if(d)return;d=1;clearTimeout(t);ok(p)});p.on('error',bad)});
 const wire=c=>{const k=c.peer,on=()=>{C.set(k,c);if(doc)state();else if(phase=='join')hi()};c.on('open',on);c.on('data',take);const off=()=>{if(C.get(k)===c)C.delete(k)};c.on('close',off);c.on('error',off);if(c.open)on()};
 const host_=p=>{p.on('connection',wire);p.on('error',()=>{});p.on('disconnected',()=>setTimeout(()=>{try{phase!='off'&&!p.destroyed&&p.reconnect()}catch{}},1500))};
 const call=k=>{if(!peer||peer.destroyed||!k||C.get(k)?.open||now()-(dial.get(k)||0)<5000)return;dial.set(k,now());try{const c=peer.connect(k,{reliable:true,serialization:'json'});if(c)wire(c)}catch{}};
 const hi=()=>{const o={t:'hi',f:id,n:name,tp:peer?.id||''};for(const c of C.values())try{c.open&&c.send(o)}catch{}RL.pub(TOP+code,o)};
 async function net(){RL.start();(async()=>{try{if(await load()){const p=await openPeer();if(phase=='off'){p.destroy();return}peer=p;host_(p);if(doc)state()}}catch{}})()}
 const listen=()=>{RL.sub(TOP+code,(_,o)=>take(o))};
 function run(){clearInterval(timer);timer=setInterval(()=>{const t=now();
   if(phase=='join'){hi();call(PRE+code);if(t-born>(RL.ups().length?11000:22000))fail(RL.ups().length||peer?'그 번호의 방을 찾지 못했어요. 번호를 확인해 주세요.':'서버에 연결하지 못했어요. 학교 인터넷이라면 휴대폰 데이터로 바꿔 보세요.');return}
   if(!doc)return;if(t-lastSt>2000)state();for(const[x]of doc.order){const p=M.get(x)?.tp;if(x!=id&&p&&peer&&peer.id<p)call(p)}
   // 방 번호 주소는 지금 방장이 맡는다. 방장이 나가면 다음 사람이 이어받는다
   if(boss()&&window.Peer&&!door&&t-doorT>8000){doorT=t;openPeer(PRE+code).then(p=>{if(phase!='room'){p.destroy();return}door=p;host_(p)},()=>{})}
   manage();hook.ui(1)},1000)}
 const remember=()=>{try{localStorage[KEY]=JSON.stringify({code,id,name,t:now()})}catch{}};
 const drop=()=>{clearInterval(timer);RL.unsub(TOP+code);for(const c of C.values())try{c.close()}catch{}C.clear();dial.clear();M.clear();try{door?.destroy()}catch{}try{peer?.destroy()}catch{}door=peer=null;doc=null;L=[];H=[];fix=null;want=-1;ready=false;over=live=false};
 const fail=m=>{drop();phase='menu';err=m;hook.ui()};
 const begin=()=>{L=[];H=[];fix=null;over=false;ready=false;want=-1;live=true;hook.begin()};
 async function create(n){name=clean(n);id=rid_();phase='probe';err='';step='방을 만들고 있어요';hook.ui();net();await RL.ready(5000);await Promise.race([new Promise(r=>{const t=setInterval(()=>{if(peer||phase!='probe'){clearInterval(t);r()}},100)}),new Promise(r=>setTimeout(r,RL.ups().length?1500:8000))]);if(phase!='probe')return;
  if(!RL.ups().length&&!peer)return fail('서버에 연결하지 못했어요. 학교 인터넷이라면 휴대폰 데이터로 바꿔 보세요.');
  for(let k=0;k<6;k++){code=String(1000+Math.random()*9000|0);tries=0;listen();hi();await new Promise(r=>setTimeout(r,900));if(phase!='probe')return;if(tries<0){RL.unsub(TOP+code);continue}
   if(window.Peer&&peer){try{door=await openPeer(PRE+code);host_(door)}catch(e){if(e.message=='taken'){RL.unsub(TOP+code);continue}}}break}
  if(phase!='probe')return;doc={v:1,r:rid_(),order:[[id,name]],c:cfg_({}),game:null,over:false};doc.c.seats[0]=id;born=now();phase='room';remember();run();state();hook.ui()}
 async function join(c,n,back){name=clean(n);id=back||rid_();code=c;phase='join';err='';step='방을 찾고 있어요';born=now();hook.ui();net();listen();run();await RL.ready(5000);if(phase=='join')hi()}
 function leave(){if(doc)send({t:'bye'},1);const c=code;setTimeout(()=>{if(phase=='off'||phase=='menu')drop()},150);phase='menu';doc=null;live=false;err='';try{localStorage.removeItem(KEY)}catch{}hook.ui()}
 addEventListener('pagehide',()=>{if(doc){try{state()}catch{}}});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&doc)state()});
 return{hook,LEVELS,create,join,leave,clean,human,
  get phase(){return phase},set phase(v){phase=v},get err(){return err},set err(v){err=v},get step(){return step},get code(){return code},get doc(){return doc},get id(){return id},get L(){return L},get ready(){return ready},
  on:()=>phase=='room'&&live&&!!doc?.game,boss,chief,alive,absent,left,seen,last(){try{const o=JSON.parse(localStorage[KEY]);return o&&/^\d{4}$/.test(o.code)&&str(o.id)&&now()-o.t<3*36e5?o:null}catch{return null}},
  member:x=>({n:doc.order.find(y=>y[0]==x)?.[1]||'이름 없음',y:x==id?ready:!!M.get(x)?.y,on:alive(x)}),direct:()=>doc?doc.order.filter(x=>x[0]!=id&&C.get(M.get(x[0])?.tp)?.open).length:0,
  set(f){if(!doc||!boss())return;f(doc.c);doc.c=cfg_(doc.c);seat();bump()},sit(p){if(!doc)return;want=p;if(boss())manage();else state()},setReady(v){ready=v;state();hook.ui()},
  start(){if(!doc||!boss())return;seat();const c=cfg_(doc.c),own=c.seats.slice(0,c.n).map(x=>x=='open'?'normal':x);doc.game={g:rid_(),seed:Math.random()*2e9|0,c,own,names:own.map(x=>human(x)?doc.order.find(y=>y[0]==x)?.[1]||'':'')};doc.over=false;doc.v++;begin();state()},
  finish(){if(over)return;over=true;if(doc&&boss()&&!doc.over){doc.over=true;doc.v++;state()}},
  // 이 자리의 차례를 내 기기가 대신 두어야 하는가 (컴퓨터이거나, 60초 넘게 끊긴 사람)
  drives:p=>{const o=doc?.game?.own[p];return!!o&&boss()&&(LEVELS.includes(o)||o!=id&&absent(o))},
  commit(a){const o=act_(a);push(o);send({t:'act',g:doc.game.g,i:L.length-1,a:o})},resync(){if(doc?.game&&!boss()){getT=0;ask(chief(),0)}}}})();
