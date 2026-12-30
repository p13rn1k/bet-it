/* Wlasna baza wynikow, zbierana z The Odds API. Regulamin (31.08.2026) pozwala przechowywac dane bezterminowo i uzywac ich w platnej stronie,
   ale nie udostepniac jako zrodla surowych danych. Dlatego baza lezy tylko w prywatnym magazynie Cloudflare, nigdy w repo ani na stronie.
   Terminarz (/events) nic nie kosztuje. Wyniki (/scores?daysFrom=3) kosztuja 2 zapytania na lige i siegaja 3 dni wstecz,
   wiec bot pyta o lige dopiero, gdy najstarszy mecz bez wyniku ma 48 godzin.
   Baza: {at, left, L:{liga:{wait:{id:[start,gospodarz,gosc]}, done:{id:[start,gospodarz,gosc,pkt gosp.,pkt gosci]}}}} */
const{SPORT}=require('../compare.js'),H=36e5,DUE=48*H,EVERY=6*H,RESERVE=12,PER_RUN=4;
const count=D=>Object.values(D.L).reduce((s,l)=>s+Object.keys(l.done).length,0);
/* call(sciezka) zwraca {j,left}; zmienia D i zwraca opis tego, co zrobiono */
async function collect(D,call,now){D.L=D.L||{};const log=[],lg=k=>D.L[k]=D.L[k]||{wait:{},done:{}},note=r=>{if(r.left!=null)D.left=r.left;return r.j},ms=t=>Date.parse(t);
  if(!D.at||now-ms(D.at)>=EVERY){const on=new Set(note(await call('')).filter(s=>s.active).map(s=>s.key));
    for(const[k,s]of Object.entries(SPORT)){if(!on.has(s))continue;const l=lg(k);for(const e of note(await call(`/${s}/events`)))if(!l.done[e.id])l.wait[e.id]=[e.commence_time,e.home_team,e.away_team]}
    D.at=new Date(now).toISOString()}
  const old=k=>Math.min(...Object.values(D.L[k].wait).map(w=>ms(w[0]))),due=Object.keys(D.L).filter(k=>SPORT[k]&&now-old(k)>=DUE).sort((a,b)=>old(a)-old(b));
  for(const k of due.slice(0,PER_RUN)){if(D.left!=null&&D.left<RESERVE){log.push('za malo zapytan w tym miesiacu, zostalo '+D.left);break}
    const l=lg(k),E=note(await call(`/${SPORT[k]}/scores?daysFrom=3`));let n=0;
    for(const e of E){if(!e.completed||l.done[e.id])continue;const p=t=>{const v=(e.scores||[]).find(s=>s.name===t)?.score;return v==null||v===''?NaN:+v},a=p(e.home_team),b=p(e.away_team);if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0)continue;
      l.done[e.id]=[e.commence_time,e.home_team,e.away_team,a,b];delete l.wait[e.id];n++}
    /* mecz sprzed ponad doby bez wyniku: przelozony albo odwolany. Nowy termin wroci sam z terminarza */
    let x=0;for(const id in l.wait)if(now-ms(l.wait[id][0])>24*H){delete l.wait[id];x++}
    log.push(`${k}: +${n}${x?', bez wyniku '+x:''}`)}
  return log}
module.exports={collect,count};
if(require.main===module)(async()=>{const{SITE_URL:U,INGEST_KEY:I,ODDS_API_KEY:K}=process.env;if(!U||!I||!K){console.log('Baza wynikow: brak SITE_URL, INGEST_KEY lub ODDS_API_KEY');return}
  const at=U.replace(/\/$/,'')+'/api/ingest/results.json',auth={authorization:'Bearer '+I},t=()=>AbortSignal.timeout(25000);
  /* pusta baza tylko wtedy, gdy serwer wyraznie mowi, ze jej nie ma; kazdy inny blad przerywa, zeby jej nie nadpisac */
  const r=await fetch(at,{headers:auth,signal:t()}),b=await r.json().catch(()=>null);let D;if(r.ok&&b?.L)D=b;else if(r.status===404&&b?.error==='No data yet')D={L:{}};else throw new Error('nie moge odczytac bazy, HTTP '+r.status);
  const before=JSON.stringify(D),n=count(D),call=async p=>{let r;try{r=await fetch('https://api.the-odds-api.com/v4/sports'+p+(p.includes('?')?'&':'?')+'apiKey='+encodeURIComponent(K.trim()),{signal:t()})}catch(e){throw new Error('brak polaczenia z The Odds API')}/* bez adresu, bo zawiera klucz */
    const j=await r.json().catch(()=>null),h=r.headers.get('x-requests-remaining');if(!r.ok||!Array.isArray(j))throw new Error('The Odds API: '+(j?.error_code||'HTTP '+r.status));return{j,left:h?+h:null}};
  let log=[],err;try{log=await collect(D,call,Date.now())}catch(e){err=e}
  if(count(D)<n)throw new Error('baza by sie zmniejszyla, nie zapisuje');
  if(JSON.stringify(D)!==before){const w=await fetch(at,{method:'PUT',headers:{...auth,'content-type':'application/json'},body:JSON.stringify(D),signal:t()});if(!w.ok)throw new Error('zapis bazy, HTTP '+w.status)}
  if(err)throw err;console.log(`Baza wynikow: ${count(D)} meczow, czeka ${Object.values(D.L).reduce((s,l)=>s+Object.keys(l.wait).length,0)}, zostalo zapytan ${D.left}${log.length?' | '+log.join('; '):''}`)
})().catch(e=>{console.error('Baza wynikow: '+e.message);process.exit(1)});
