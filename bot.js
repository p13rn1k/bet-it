/* Bot: pobiera z ESPN mecze, kursy, linie na zawodnikow i wyniki, liczy typy i rozlicza poprzednie.
   Uruchomienie: node bot.js (Node 20+). Bez kluczy i bez zewnetrznych bibliotek. Zapis: sports.json, players.json, history.json, odds.json */
const fs=require('fs'),path=require('path'),T=require('./teams.js'),P=require('./players.js'),V=require('./live.js'),K=require('./market.js'),Q=require('./compare.js');
const NOW=process.env.NOW?Date.parse(process.env.NOW):Date.now(),HOURS=48,FAR=240,DAY=864e5;
const SITE='https://site.api.espn.com/apis/site/v2/sports/',CORE='https://sports.core.api.espn.com/v2/sports/',WEB='https://site.web.api.espn.com/apis/common/v3/sports/';
/* k = sila sciagania do sredniej w prognozie wyniku */
const LG=[
 {key:'eng.1',sport:'football',name:'Premier League'},{key:'esp.1',sport:'football',name:'La Liga'},{key:'ita.1',sport:'football',name:'Serie A'},{key:'ger.1',sport:'football',name:'Bundesliga'},{key:'fra.1',sport:'football',name:'Ligue 1'},{key:'eng.2',sport:'football',name:'Championship'},{key:'ned.1',sport:'football',name:'Eredivisie'},{key:'por.1',sport:'football',name:'Liga Portugal'},
 {key:'nba',sport:'nba',name:'NBA'},{key:'nfl',sport:'nfl',name:'NFL'},{key:'nhl',sport:'nhl',name:'NHL'}];
const DIR={football:'soccer/',nba:'basketball/',nfl:'football/',nhl:'hockey/'},core=(l,e)=>`${CORE}${DIR[l.sport]}leagues/${l.key}/events/${e}/competitions/${e}/odds`;
let calls=0,fails=[];
async function get(u,must){for(let i=0;;i++){calls++;try{const r=await fetch(u,{signal:AbortSignal.timeout(25000)});if(r.status===404)return null;if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(e){if(i<2){await new Promise(r=>setTimeout(r,800*(i+1)));continue}fails.push(u.slice(0,120)+' '+e.message);if(must)throw e;return null}}}
async function pool(L,f,n=6){const o=[];let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<L.length){const k=i++;o[k]=await f(L[k])}}));return o}
const read=(f,d)=>{try{return JSON.parse(fs.readFileSync(path.join(__dirname,f),'utf8'))}catch(e){if(e.code==='ENOENT')return d;throw e}},write=(f,x)=>fs.writeFileSync(path.join(__dirname,f),JSON.stringify(x));
const war=(t,o)=>new Date(t).toLocaleString('pl-PL',{timeZone:'Europe/Warsaw',...o}),wday=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Warsaw'});
const dec=a=>{if(a==null||a==='')return null;if(/^even$/i.test(a))return 2;const n=+a;return!n||Math.abs(n)<100?null:Math.round((n>0?1+n/100:1+100/-n)*100)/100};
/* ---- mecze ---- */
const side=(ev,w)=>ev.competitions[0].competitors.find(c=>c.homeAway===w);
async function league(l,prev){
 const months=[];const start=l.sport==='football'||l.sport==='nfl'?8:10,d0=new Date(NOW),y=d0.getUTCMonth()+1>=8?d0.getUTCFullYear():d0.getUTCFullYear()-1;
 for(let m=start,yy=y;;m++){if(m>12){m=1;yy++}months.push(`${yy}${String(m).padStart(2,'0')}`);if(yy*12+m>=new Date(NOW+FAR*36e5).getUTCFullYear()*12+new Date(NOW+FAR*36e5).getUTCMonth()+1||months.length>11)break}
 const js=await pool(months,m=>get(`${SITE}${DIR[l.sport]}${l.key}/scoreboard?dates=${m}&limit=500`),4);if(js.some(j=>!j))return prev?{...prev,fixtures:prev.fixtures.filter(x=>Date.parse(x.tip)>NOW-18*36e5),stale:true}:null;
 const E=[...new Map(js.flatMap(j=>j.events||[]).map(e=>[e.id,e])).values()].filter(e=>e.season?.type!==1||l.sport==='football').sort((a,b)=>a.date<b.date?-1:1),teams={},results=[],fixtures=[],later=[];
 for(const e of E){const h=side(e,'home'),a=side(e,'away');if(!h||!a||/^TB[DA]$/.test(h.team.abbreviation+'')||/^TB[DA]$/.test(a.team.abbreviation+''))continue;const st=e.status.type,id=x=>l.sport==='football'?x.team.shortDisplayName:x.team.abbreviation;
  /* mecze pokazowe (All-Star) nie licza sie do formy */
  if(/all.?star/i.test(e.name||''))continue;
  teams[id(h)]=h.team.shortDisplayName||h.team.name;teams[id(a)]=a.team.shortDisplayName||a.team.name;const n=e.competitions[0].notes?.[0]?.headline;
  const t=Date.parse(e.date);if(st.completed&&/FINAL|FULL_TIME/.test(st.name))results.push([wday(e.date).slice(5),id(h),+h.score,+a.score,id(a)].join('|')+(q=>(/OT|SO|OT\d|Pen/i.test(st.shortDetail||'')?'|D':q?'|':'')+(q?'|'+[...q.c,...q.k,...q.s].join('|'):''))(l.sport==='football'&&V.extra(e.competitions[0])));
  /* rozpoczete zostaja 18 godzin na liscie wynikow na zywo */
  if(!/POSTPONED|CANCELED/.test(st.name)&&(st.state==='pre'||t<=NOW)&&t>NOW-18*36e5&&t<NOW+FAR*36e5&&e.timeValid!==false)(t<NOW+HOURS*36e5?fixtures:later).push({id:e.id,home:id(h),away:id(a),full:[h.team.displayName,a.team.displayName],tip:new Date(t).toISOString().replace('.000',''),...K.read(e)})}
 return{key:l.key,sport:l.sport,name:l.name,teams,results:results.slice(-600),fixtures,later}}
/* ---- zawodnicy: tylko z prawdziwymi kursami powyzej i ponizej ---- */
const PR={nba:{'Total Points':'PTS','Total Rebounds':'REB','Total Assists':'AST','Total 3-Point Field Goals':'3PM','Total Points, Rebounds, and Assists':'PRA','Total Points and Rebounds':'PR','Total Points and Assists':'PA','Total Assists and Rebounds':'RA'},
 nhl:{'Total Points':'P','Total Assists':'A','Total Shots on Goal':'SOG'},
 nfl:{'Total Passing Yards':'PYD','Total Passing Touchdowns':'PTD','Total Pass Completions':'CMP','Total Rushing Yards':'RUY','Total Carries':'CAR','Total Receptions':'REC','Total Receiving Yards':'RYD','Total Rushing Plus Receiving Yards':'RRY'}};
const TOP={nba:15,nhl:10,nfl:10};
async function props(l,x){const u=core(l,x.id)+'/100/propBets?limit=1000',j=await get(u);if(!j)return[];let I=j.items||[];for(let p=2;p<=(j.pageCount||1);p++)I=I.concat((await get(u+'&page='+p))?.items||[]);
 const G={};for(const i of I){const id=/athletes\/(\d+)/.exec(i.athlete?.$ref||'')?.[1],k=PR[l.sport][(i.type?.name||'').replace(/ \(incl\. overtime\)$/,'')],line=i.current?.target?.value??+i.odds?.total?.value,o=+i.odds?.decimal?.value||dec(i.odds?.american?.value);if(!id||!k||!(line>=0)||!(o>1))continue;((G[id]=G[id]||{})[k]=G[id][k]||{});(G[id][k][line]=G[id][k][line]||[]).push(o)}
 /* ESPN podaje pare: najpierw powyzej, potem ponizej. Przy kilku liniach bierzemy najbardziej wyrownana */
 return Object.entries(G).map(([id,S])=>{const mk={};for(const k in S){const c=Object.entries(S[k]).filter(([,v])=>v.length===2&&1/v[0]+1/v[1]>1&&1/v[0]+1/v[1]<1.25).map(([L,v])=>({line:+L,o:v[0],u:v[1]})).sort((a,b)=>Math.abs(a.o-a.u)-Math.abs(b.o-b.u))[0];if(c)mk[k]=c}return{espn:+id,mk,x,sport:l.sport}}).filter(p=>Object.keys(p.mk).length)}
const NUM={nba:{PTS:'points',REB:'totalRebounds',AST:'assists','3PM':'threePointFieldGoalsMade-threePointFieldGoalsAttempted'},nhl:{SOG:'shotsTotal',P:'points',A:'assists'},nfl:{PYD:'passingYards',PTD:'passingTouchdowns',CMP:'completions',RUY:'rushingYards',CAR:'rushingAttempts',REC:'receptions',RYD:'receivingYards'}};
const SUM=V.PARTS;
async function player(l,p){const u=`${WEB}${DIR[l.sport]}${l.key}/athletes/${p.espn}`,[g,a]=await Promise.all([get(u+'/gamelog'),get(u)]);if(!g?.names||!a?.athlete)return null;
 const seen=new Set(),L=[];for(const t of g.seasonTypes||[]){if(!/regular/i.test(t.displayName))continue;for(const c of t.categories||[])if(c.type==='event')for(const e of c.events||[]){const m=g.events?.[e.eventId];if(m&&!seen.has(e.eventId)){seen.add(e.eventId);L.push([m,e.stats])}}}
 L.sort((x,y)=>x[0].gameDate<y[0].gameDate?1:-1);const val=(s,k)=>(SUM[k]||[k]).reduce((z,q)=>{const i=g.names.indexOf(NUM[l.sport][q]);return z+(i<0?0:parseFloat(s[i])||0)},0);
 const team=a.athlete.team?.abbreviation;if(!team||![p.x.home,p.x.away].includes(team)||L.length<5)return null;const home=p.x.home===team,cols=Object.keys(p.mk);
 const inj=a.athlete.injuries?.[0],bad=inj&&/out|doubtful|reserve/i.test(inj.status||'');if(bad)return null;
 return{sport:l.sport,name:a.athlete.displayName,team,opp:home?p.x.away:p.x.home,home,pos:a.athlete.position?.abbreviation||'',espn:p.espn,eid:p.x.id,tip:p.x.tip,status:inj&&/question|day/i.test(inj.status||'')?'niepewny występ':'',cols,season:Object.fromEntries(cols.map(k=>[k,Math.round(L.reduce((z,q)=>z+val(q[1],k),0)/L.length*100)/100])),
  games:L.slice(0,10).map(([m,s])=>[new Date(m.gameDate).toLocaleDateString('en-US',{timeZone:'America/New_York',month:'numeric',day:'numeric'}),(m.atVs==='@'?'@':'')+(m.opponent?.abbreviation||'?'),...cols.map(k=>val(s,k))]),mk:p.mk}}
const ahead=x=>Date.parse(x.tip)>NOW;
async function players(L){const out=[];for(const l of L.filter(l=>TOP[l.sport])){const raw=(await pool(l.fixtures.filter(ahead),x=>props(l,x),4)).flat();
  /* wstepna kolejnosc z samych kursow, profile pobieramy tylko dla najlepszych */
  const S=raw.map(p=>({p,b:P.best({...p,cols:Object.keys(p.mk),season:{},games:[]})})).filter(z=>z.b?.pick).sort((a,b)=>b.b.prob-a.b.prob),got=[];
  for(let i=0;i<S.length&&got.length<TOP[l.sport]&&i<TOP[l.sport]*3;i+=5)got.push(...(await pool(S.slice(i,i+5),z=>player(l,z.p),5)).filter(Boolean));
  out.push(...got.slice(0,TOP[l.sport]))}return out}
/* ---- kursy innych bukmacherow (football-data.co.uk, tylko pilka, plik zmienia sie kilka razy w tygodniu) ---- */
const FD={E0:'eng.1',E1:'eng.2',SP1:'esp.1',I1:'ita.1',D1:'ger.1',F1:'fra.1',N1:'ned.1',P1:'por.1'},BK={B365:'Bet365',BFD:'Betfair',BV:'BetVictor',BW:'bwin',PP:'Paddy Power',SKB:'Sky Bet'};
const norm=s=>String(s).normalize('NFD').replace(/[^A-Za-z]/g,'').toLowerCase();
async function books(L){let r;try{r=await fetch('https://www.football-data.co.uk/fixtures.csv',{signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error('HTTP '+r.status)}catch(e){fails.push('fixtures.csv '+e.message);return}
 const at=r.headers.get('last-modified'),[h,...R]=(await r.text()).replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(l=>l.split(','));if(!at||NOW-Date.parse(at)>5*DAY)return;
 for(const q of R){const g=Object.fromEntries(h.map((k,i)=>[k,q[i]])),l=L.find(l=>l.key===FD[g.Div]);if(!l||!g.Date)continue;const d=g.Date.split('/').reverse().join('-');
  /* druzyna gra najwyzej raz dziennie, wiec wystarczy zgodnosc jednej nazwy, ligi i dnia */
  const c=l.fixtures.filter(x=>new Date(x.tip).toLocaleDateString('sv-SE',{timeZone:'Europe/London'})===d&&(norm(x.home)===norm(g.HomeTeam)||norm(x.away)===norm(g.AwayTeam)));if(c.length!==1)continue;const b={at:new Date(at).toISOString()};
  for(const [k,s] of [['1','H'],['X','D'],['2','A'],...(c[0].line?.total===2.5?[['O','>2.5'],['U','<2.5']]:[])]){const z=Object.keys(BK).map(n=>[+g[n+s]||0,BK[n]]).sort((a,b)=>b[0]-a[0])[0];if(z[0]>1)b[k]=z}c[0].books=b}}
/* ---- mecze bezposrednie (pilka, raz na mecz) i kontuzje (NBA, NFL, NHL) ---- */
async function extras(L,old){const seen=new Map(old.flatMap(l=>[...l.fixtures,...(l.later||[])]).filter(x=>x.h2h).map(x=>[x.id,x.h2h])),W=[];
 for(const l of L)if(l.sport==='football')for(const x of [...l.fixtures,...(l.later||[])]){if(seen.has(x.id))x.h2h=seen.get(x.id);else if(ahead(x))W.push([l,x])}
 W.sort((a,b)=>a[1].tip<b[1].tip?-1:1);await pool(W.slice(0,150),async([l,x])=>{const s=await get(`${SITE}${DIR[l.sport]}${l.key}/summary?event=${x.id}`);if(!s)return;const E=(s.seasonseries||[]).find(q=>q.type==='head-to-head')?.events||[];
  x.h2h=E.filter(e=>e.statusType?.completed).map(e=>{const c=w=>e.competitors.find(z=>z.homeAway===w),h=c('home'),a=c('away'),n=h?.team.displayName===x.full[0];return h&&a&&(n||a.team.displayName===x.full[0])?[e.date.slice(0,10),n?1:0,+(n?h:a).score,+(n?a:h).score]:null}).filter(g=>g&&g[2]>=0&&g[3]>=0).sort((p,q)=>p[0]<q[0]?1:-1).slice(0,6)});
 await pool(L.filter(l=>l.sport!=='football'),async l=>{const j=await get(`${SITE}${DIR[l.sport]}${l.key}/injuries`);if(!j)return;const N={};for(const x of [...l.fixtures,...(l.later||[])]){N[x.full[0]]=x.home;N[x.full[1]]=x.away}l.inj={};
  for(const t of j.injuries||[]){const k=N[t.displayName];if(!k)continue;const g=(t.injuries||[]).filter(i=>/^(out|doubtful|questionable|day-to-day|injured reserve)$/i.test(i.status||'')).sort((a,b)=>a.date<b.date?1:-1).map(i=>[i.athlete?.displayName,/^(out|injured reserve)$/i.test(i.status)?'nie zagra':'niepewny']).filter(i=>i[0]);if(g.length)l.inj[k]=g.slice(0,12)}})}
/* ---- historia kursow: zapis tylko przy zmianie ---- */
function track(O,L){const live=new Set();for(const l of L)for(const x of l.fixtures){live.add(x.id);if(!ahead(x)||!x.odds||!Object.keys(x.odds).length)continue;const {1:a,X,2:b,O:o,U}=x.odds,v={1:a,X,2:b,O:o,U,T:x.line?.total},h=O[x.id]=O[x.id]||[];if(!h.length||JSON.stringify(h.at(-1)[1])!==JSON.stringify(v))h.push([Math.round(NOW/1000),v]);if(h.length>60)h.splice(1,h.length-60)}for(const k in O)if(!live.has(k))delete O[k];return O}
/* ---- rozliczenia ---- */
const lkey=x=>x.key||x.psport,ldir=x=>DIR[x.sport||x.psport];
async function settle(H){const W=H.filter(x=>!x.result&&x.eid&&Date.parse(x.tip)<NOW-90*6e4),ids=[...new Map(W.map(x=>[x.eid,x])).values()];
 await pool(ids,async q=>{const s=await get(`${SITE}${ldir(q)}${lkey(q)}/summary?event=${q.eid}`);if(!s)return;const r=V.fromSummary(s,q.sport||q.psport);if(!r)return;
  if(r.s==='final'&&W.some(x=>x.eid===q.eid&&x.q?.t==='k')){const d=new Date(q.tip).toLocaleDateString('sv-SE',{timeZone:'America/New_York'}).replace(/-/g,''),j=await get(`${SITE}${ldir(q)}${lkey(q)}/scoreboard?dates=${d}&limit=300`),e=(j?.events||[]).find(e=>e.id===q.eid);if(e)r.x=V.fromEvent(e,'football').x}
  for(const x of W.filter(x=>x.eid===q.eid)){if(r.s==='off'||(NOW-Date.parse(x.tip)>4*DAY&&r.s!=='final')){x.result='void';x.actual=null;continue}if(r.s!=='final')continue;const w=V.settle(x,r);if(w){x.result=w;x.actual=V.actual(x,r)}}},5)}
/* ---- opis dnia, zlozony z liczb ---- */
const pc=p=>Math.round(p*100),num=(v,d=2)=>v.toFixed(d).replace('.',','),many=(n,a,b,c)=>n+' '+(n===1?a:n%10>1&&n%10<5&&(n%100<12||n%100>14)?b:c);
function analysis(M,PL){const A={},SP={football:'Piłka nożna',nba:'NBA',nfl:'NFL',nhl:'NHL'},hm=t=>war(t,{weekday:'long',hour:'2-digit',minute:'2-digit'});
 for(const k in SP){const m=M.filter(x=>x.sport===k),t=T.top(m,3),p=PL.filter(x=>x.sport===k).map(p=>({p,b:P.best(p)}));if(!m.length){A[k]='W najbliższych 48 godzinach nie ma meczów.';continue}
  A[k]=`${many(m.length,'mecz','mecze','meczów')} w ciągu 48 godzin, najbliższy: ${hm(m.map(x=>x.x.tip).sort()[0])}. `+(t.length?`Typ jest w ${m.filter(x=>x.pick).length} z ${m.length}. Najwyższa szansa: ${t.map(x=>`${x.hn} – ${x.an}, ${x.pick.label} (${pc(x.pick.p)}%)`).join('; ')}. `:'Żaden mecz nie ma typu z wystarczającą szansą. ')+(p.length?`Zawodnicy: najwyżej ${p[0].p.name} (${p[0].b.score}%).`:'')}
 const all=T.top(M,3);A.all=(M.length?`Bot sprawdził ${many(M.length,'mecz','mecze','meczów')} z najbliższych 48 godzin i wybrał typ w ${M.filter(x=>x.pick).length}. `:'W najbliższych 48 godzinach nie ma meczów. ')+(all.length?`Najwyższe szanse: ${all.map(x=>`${x.hn} – ${x.an}, ${x.pick.label} (${pc(x.pick.p)}%, kurs od ${num(x.pick.min)})`).join('; ')}. `:'')+'Im wyższa szansa, tym niższy kurs, więc wysoka trafność nie oznacza zysku.';
 return A}
(async()=>{
 const old=read('sports.json',{leagues:[]}),H=read('history.json',[]);
 const L=(await pool(LG,l=>league(l,old.leagues.find(o=>o.key===l.key)),3)).filter(Boolean);if(!L.length)throw new Error('ESPN nie odpowiada, dane zostaja bez zmian');
 const S={updated:new Date(NOW).toISOString(),sources:['ESPN (wyniki, statystyki)','DraftKings przez ESPN (kursy)'],leagues:L},_=await books(L),__=await extras(L,old.leagues),cs=await Q.run(L,old.leagues,read('quota.json',{}),NOW),M=T.all(S).filter(m=>ahead(m.x));
 const PL=(await players(L.filter(l=>!l.stale))).sort((a,b)=>P.best(b).prob-P.best(a).prob);
 S.analysis=analysis(M,PL);S.cmp={on:cs.on,at:cs.at,left:cs.left,err:cs.err};
 if(M.some(m=>m.mk.some(o=>!(o.p>=0&&o.p<=1))))throw new Error('Bledna szansa w wynikach modelu');
 await settle(H);
 const has=(e,n)=>H.some(x=>x.eid===e&&x.name===n);
 for(const k of ['football','nba','nfl','nhl']){for(const m of T.top(M.filter(m=>m.sport===k),5)){const n=m.hn+' – '+m.an,o=m.pick;if(has(m.x.id,n))continue;H.push({slate:wday(m.x.tip),eid:m.x.id,sport:k,league:m.league,key:m.key,home:m.x.home,away:m.x.away,tip:m.x.tip,name:n,stat:o.q?o.q.t:o.k,...(o.q?{q:o.q}:{}),label:o.label[0].toUpperCase()+o.label.slice(1),line:o.q?o.q.l:o.k==='O'||o.k==='U'?m.total:null,score:pc(o.p),odds:o.odds||null,result:null,actual:null})}
  for(const p of PL.filter(p=>p.sport===k).slice(0,5)){const b=P.best(p);if(has(p.eid,p.name))continue;H.push({slate:wday(p.tip),eid:p.eid,psport:k,league:k.toUpperCase(),name:p.name,espn:p.espn,stat:b.stat,dir:b.dir,line:b.line,score:b.score,odds:b.odds,tip:p.tip,result:null,actual:null})}}
 write('quota.json',cs);write('odds.json',track(read('odds.json',{}),L));write('sports.json',S);write('players.json',{updated:S.updated,players:PL});write('history.json',H.slice(-3000));
 console.log(cs.on?`The Odds API: dzis ${cs.used}, zostalo ${cs.left}${cs.err?', blad '+cs.err:''}`:'The Odds API: brak klucza ODDS_API_KEY');
 console.log(`Mecze ${M.length}, typy ${M.filter(m=>m.pick).length}, zawodnicy ${PL.length}, historia ${H.length}, zapytania ${calls}, bledy ${fails.length}`);fails.slice(0,5).forEach(f=>console.log(' ',f));
})().catch(e=>{console.error(e);process.exit(1)});
