/* Jedyne zrodlo na zywo: The Odds API (klucz w sekrecie ODDS_API_KEY, tylko w bocie).
   Regulamin (31.08.2026): wolno pokazywac i przechowywac dane oraz wlasne wyliczenia, takze komercyjnie; nie wolno odsprzedawac surowych danych.
   Darmowy plan: 500 zapytan miesiecznie. Terminarz (/events) nic nie kosztuje, kursy 2 (zwyciezca i suma, region eu), wyniki z 3 dni 2 na lige.
   Stan (stan.json): {left, day, used, ev, L:{liga:{fx:{id:mecz}, own:["RRRR-MM-DD|dom|a|b|gosc"], fin:{id:[a,b,czas]}, od, at}}} */
const T=require('./teams.js'),N=require('./nazwy.js');
const SPORT={'eng.1':'soccer_epl','eng.2':'soccer_efl_champ','esp.1':'soccer_spain_la_liga','ita.1':'soccer_italy_serie_a','ger.1':'soccer_germany_bundesliga','fra.1':'soccer_france_ligue_one','ned.1':'soccer_netherlands_eredivisie','por.1':'soccer_portugal_primeira_liga',nba:'basketball_nba',nfl:'americanfootball_nfl',nhl:'icehockey_nhl'};
const EXCH=/betfair_ex|matchbook|smarkets/; /* gieldy pobieraja prowizje, wiec ich kurs nie jest porownywalny */
const H=36e5,DAY=24*H,FAR=10*DAY,COST=2,med=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n%2?s[n>>1]:(s[n/2-1]+s[n/2])/2},r2=v=>Math.round(v*100)/100,r4=v=>Math.round(v*1e4)/1e4;
const wday=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Warsaw'}),whour=t=>+new Date(t).toLocaleString('en-GB',{timeZone:'Europe/Warsaw',hour:'2-digit',hourCycle:'h23'}),fb=k=>k.includes('.');
/* kursy jednego meczu: mediana firm, szansa z Pinnacle albo ze sredniej, najlepsze ceny bez nazw firm */
function odds(ev,k,now){const K=fb(k)?['1','X','2']:['1','2'],name={'1':ev.home_team,X:'Draw','2':ev.away_team},B=[],TT={};
  for(const b of ev.bookmakers||[]){if(EXCH.test(b.key))continue;for(const m of b.markets||[]){if(now-Date.parse(m.last_update||b.last_update)>3*H)continue;const O=m.outcomes||[];
    if(m.key==='h2h'){const o=K.map(x=>O.find(q=>q.name===name[x])?.price);if(O.length!==K.length||!o.every(v=>v>1&&v<200))continue;const s=o.reduce((z,v)=>z+1/v,0);if(s<1||s>1.25)continue;B.push({key:b.key,o,p:T.fair(o)})}
    if(m.key==='totals'){const a=O.find(q=>q.name==='Over'),c=O.find(q=>q.name==='Under');if(O.length!==2||!a||!c||a.point!==c.point||!(a.point>0)||!(a.price>1&&c.price>1))continue;const s=1/a.price+1/c.price;if(s<1||s>1.25)continue;(TT[a.point]=TT[a.point]||[]).push([a.price,c.price])}}}
  const out={odds:{},line:{}},pin=B.find(b=>b.key==='pinnacle');
  if(pin||B.length>=4){K.forEach((x,i)=>out.odds[x]=r2(med(B.map(b=>b.o[i]))));let p=pin?pin.p:K.map((_,i)=>med(B.map(b=>b.p[i])));const z=p.reduce((s,v)=>s+v,0);p=p.map(v=>v/z);
    const c=out.cmp={at:new Date(now).toISOString(),n:B.length,p:{},best:{}};K.forEach((x,i)=>{c.p[x]=r4(p[i]);c.best[x]=B.map(b=>b.o[i]).sort((a,b)=>b-a).slice(0,3)})}
  /* linia: w pilce 2,5, gdy sa co najmniej 3 firmy, w innych najczestsza; linie calkowite daja zwroty, wiec tylko polowki */
  const L=Object.entries(TT).filter(([l,v])=>v.length>=3&&+l%1===.5).sort((a,b)=>(fb(k)?(b[0]==='2.5')-(a[0]==='2.5'):0)||b[1].length-a[1].length)[0];
  if(L){out.line.total=+L[0];out.odds.O=r2(med(L[1].map(v=>v[0])));out.odds.U=r2(med(L[1].map(v=>v[1])))}
  return Object.keys(out.odds).length?out:null}
/* co zrobic teraz: wyniki, ktore zaraz przepadna, zawsze; reszta w ramach dziennego limitu */
const LEN=k=>fb(k)?2.3*H:3.6*H;
function plan(S,now){const day=wday(now);if(S.day!==day){S.day=day;S.used=0}
  const d=new Date(now),days=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()-d.getUTCDate()+1;let left=S.left??500,room=Math.min(60,Math.floor((left+S.used-6)/days))-S.used;const out=[],hour=whour(now),I=Object.keys(S.L).filter(k=>SPORT[k]).map(k=>{const t=Object.values(S.L[k].fx).map(x=>Date.parse(x.tip)),done=t.filter(x=>x+LEN(k)<now),next=Math.min(...t.filter(x=>x>now));return{k,l:S.L[k],old:Math.min(...done),n:done.length,next,run:t.some(x=>x<=now&&x+LEN(k)>=now)}});
  const add=(what,k,must)=>{if(left<COST||(!must&&room<COST)||out.some(o=>o[0]===what&&o[1]===k))return;out.push([what,k]);left-=COST;room-=COST};
  for(const x of I.filter(x=>now-x.old>=54*H).sort((a,b)=>a.old-b.old))add('wyniki',x.k,true);
  /* kursy raz dziennie w dniu meczu albo wieczorem przed nim; mecze w ciagu doby */
  for(const x of I.filter(x=>x.l.at?hour>=7&&x.next-now<22*H&&x.l.od!==day:x.next-now<46*H).sort((a,b)=>a.next-b.next))add('kursy',x.k);
  /* wyniki, gdy skonczyla sie cala seria meczow */
  for(const x of I.filter(x=>x.n&&!x.run&&x.next-now>5*H&&now-(x.l.sc||0)>10*H).sort((a,b)=>b.n-a.n))add('wyniki',x.k);
  /* drugi raz tuz przed meczem, gdy zostaje zapas */
  if(room>=8)for(const x of I.filter(x=>x.next-now<4*H&&now-Date.parse(x.l.at||0)>6*H).sort((a,b)=>a.next-b.next))add('kursy',x.k);
  return out}
async function run(S,now,get=fetch,key=process.env.ODDS_API_KEY,say=console.log){S.L=S.L||{};for(const k in SPORT)S.L[k]=S.L[k]||{fx:{},own:[],fin:{}};S.on=!!key;S.err='';
  /* limit odnawia sie 1. dnia miesiaca (UTC); bez tego stare "zostalo 0" zatrzymaloby bota */const mon=new Date(now).toISOString().slice(0,7);if(S.mon!==mon){if(S.mon)S.left=500;S.mon=mon}S.used=S.used||0;if(!key)return S;
  const call=async p=>{let r;try{r=await get('https://api.the-odds-api.com/v4/sports'+p+(p.includes('?')?'&':'?')+'apiKey='+encodeURIComponent(key.trim()),{signal:AbortSignal.timeout(25000)})}catch(e){throw new Error('brak połączenia')}/* bez adresu, bo zawiera klucz */
    const j=await r.json().catch(()=>null),left=r.headers.get('x-requests-remaining'),cost=+r.headers.get('x-requests-last')||0;if(left!=null&&left!=='')S.left=+left;if(r.ok)S.used+=cost;if(!r.ok||!Array.isArray(j))throw new Error(j?.error_code||'HTTP '+r.status);return j};
  const odd=new Set(),put=(k,e)=>{const l=S.L[k],t=Date.parse(e.commence_time);if(!(t<now+FAR)||l.fin[e.id])return null;const h=N.team(k,e.home_team),a=N.team(k,e.away_team);for(const[n,x]of[[e.home_team,h],[e.away_team,a]])if(!N.known(k,n)&&!odd.has(n)){odd.add(n);say(`Nieznana druzyna ${k}: ${n}`)}return l.fx[e.id]={...(l.fx[e.id]||{}),id:e.id,home:h,away:a,full:[e.home_team,e.away_team],tip:new Date(t).toISOString().replace('.000','')}};
  try{
    if(!S.ev||now-Date.parse(S.ev)>5*H){const on=new Set((await call('')).filter(s=>s.active).map(s=>s.key));
      for(const k in SPORT){if(!on.has(SPORT[k]))continue;const E=await call(`/${SPORT[k]}/events`),ids=new Set(E.map(e=>e.id)),l=S.L[k];for(const e of E)put(k,e);/* mecz zniknal przed startem: przelozony */for(const id in l.fx)if(!ids.has(id)&&Date.parse(l.fx[id].tip)>now)delete l.fx[id]}
      S.ev=new Date(now).toISOString()}
    for(const[what,k]of plan(S,now)){const l=S.L[k];
      if(what==='wyniki'){let n=0;for(const e of await call(`/${SPORT[k]}/scores?daysFrom=3`)){const v=t=>{const s=(e.scores||[]).find(s=>s.name===t)?.score;return s==null||s===''?NaN:+s},a=v(e.home_team),b=v(e.away_team);if(!e.completed||l.fin[e.id]||!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0)continue;
          l.fin[e.id]=[a,b,e.commence_time];const row=[wday(e.commence_time),N.team(k,e.home_team),a,b,N.team(k,e.away_team)].join('|');if(!l.own.includes(row))l.own.push(row);delete l.fx[e.id];n++}
        l.own.sort();l.sc=now;/* 2 dni po starcie bez wyniku: odwolany albo przelozony, nie pytamy znowu */for(const id in l.fx)if(now-Date.parse(l.fx[id].tip)>48*H){l.fin[id]=['off','off',l.fx[id].tip];delete l.fx[id]}
        say(`Wyniki ${k}: +${n}`)}
      else{const E=await call(`/${SPORT[k]}/odds?regions=eu&markets=h2h,totals&oddsFormat=decimal&dateFormat=iso`);let n=0;for(const e of E){if(Date.parse(e.commence_time)<=now)continue;const x=put(k,e),o=x&&odds(e,k,now);if(!o)continue;Object.assign(x,o);if(!x.open||x.open.T!==o.line.total){const w=x.open;x.open={...o.odds,T:o.line.total};if(w)for(const q of['1','X','2'])if(w[q])x.open[q]=w[q]}n++}
        l.od=wday(now);l.at=new Date(now).toISOString();S.at=l.at;say(`Kursy ${k}: ${n} z ${E.length}`)}}
  }catch(e){S.err=e.message}
  for(const k in S.L)for(const id in S.L[k].fin)if(now-Date.parse(S.L[k].fin[id][2])>12*DAY)delete S.L[k].fin[id];
  return S}
module.exports={run,plan,odds,SPORT};
