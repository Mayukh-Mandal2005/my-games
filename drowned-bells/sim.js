const E=require('./engine.js');
function play(levels,seed,target,houses,budget){const S=E.newGame({seed,target,players:levels.map((l,i)=>({house:houses[i],ai:l}))});
 const st={rec:{},rites:{},board:0,drag:0,acts:0,ms:0,turns:0,maxms:0};
 while(S.winner==null&&S.round<80){const t=performance.now();const plan=E.think(S,levels[S.cur],seed*97+S.round*3+S.cur,budget);const d=performance.now()-t;st.ms+=d;st.maxms=Math.max(st.maxms,d);st.turns++;
  for(const a of plan){const before=JSON.stringify(a);const ev=E.apply(S,a);if(!ev.length)throw Error('illegal '+before);for(const e of ev){if(e.e=='recruit')st.rec[e.t]=(st.rec[e.t]||0)+1;if(e.e=='rite')st.rites[e.r]=(st.rites[e.r]||0)+1;if(e.e=='move'&&e.board)st.board++;if(e.e=='drag')st.drag++;}
   if(S.winner!=null)break;}
  // invariants
  const occ=new Set();for(const u of S.units){if(u.hp<=0)throw Error('dead');if(u.in==null){if(occ.has(u.h))throw Error('stack');occ.add(u.h)}else{const c=E.byId(S,u.in);if(!c||c.h!==u.h)throw Error('cargo')}}
  for(const p of S.P)if(p.salt<0)throw Error('salt');
  if(S.winner==null)E.apply(S,{k:'end'});}
 return{S,st}}
const [,,A,B,N,T,C]=process.argv;const pz=x=>x[0]=='{'?JSON.parse(x):x;const lv=[A,B].concat(C?[C]:[]).map(pz);const H=['marrow','vey','ondry'];
const win={},how={},hw={},hp={};let rounds=0,rec={},rites={},board=0,drag=0,ms=0,turns=0,mx=0,dr=0,sl=0;const seat=lv.map(()=>0);
for(let i=0;i<+N;i++){const sw=i%lv.length;const l=lv.map((_,k)=>lv[(k+sw)%lv.length]);const h=l.map((_,k)=>H[(k*(1+(i/2|0)%2)+i)%3]);
 const{S,st}=play(l,i+1,+T,h,+process.env.B||150);const w=S.winner;const k=w==null?'draw':(typeof l[w]=='object'?JSON.stringify(l[w]):l[w]);win[k]=(win[k]||0)+1;if(w!=null){seat[w]++;hw[h[w]]=(hw[h[w]]||0)+1}h.forEach(x=>hp[x]=(hp[x]||0)+1);how[S.how]=(how[S.how]||0)+1;rounds+=S.round;
 for(const r in st.rec)rec[r]=(rec[r]||0)+st.rec[r];for(const r in st.rites)rites[r]=(rites[r]||0)+st.rites[r];board+=st.board;drag+=st.drag;ms+=st.ms;turns+=st.turns;mx=Math.max(mx,st.maxms);S.P.forEach(p=>{dr+=p.stats.drowned;sl+=p.stats.slain});}
console.log({win,seat,how,hw,hp,avgRounds:rounds/N,rec,rites,board:board/N,drag:drag/N,drowned:dr/N,slain:sl/N,avgms:ms/turns|0,maxms:mx|0});
