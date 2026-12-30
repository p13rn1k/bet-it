/* Porownanie kursow bukmacherow: The Odds API (tylko bot, klucz w sekrecie ODDS_API_KEY).
   Darmowy plan: 500 zapytan miesiecznie, jedno zapytanie = jedna liga, region eu, rynek zwyciezcy. */
const T=require('./teams.js');
const SPORT={'eng.1':'soccer_epl','eng.2':'soccer_efl_champ','esp.1':'soccer_spain_la_liga','ita.1':'soccer_italy_serie_a','ger.1':'soccer_germany_bundesliga','fra.1':'soccer_france_ligue_one','ned.1':'soccer_netherlands_eredivisie','por.1':'soccer_portugal_primeira_liga',nba:'basketball_nba',nfl:'americanfootball_nfl',nhl:'icehockey_nhl'};
const EXCH=/betfair_ex|matchbook/; /* gieldy pobieraja prowizje, wiec ich kurs nie jest porownywalny */
const HOUR=36e5,med=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n%2?s[n>>1]:(s[n/2-1]+s[n/2])/2};
const SKIP=new Set(['fc','afc','cf','sc','ac','as','cd','ud','rc','sv','ssc','us','the','and','club','de','of','calcio']);
const words=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f']/g,'').toLowerCase().split(/[^a-z0-9]+/).filter(w=>w&&!SKIP.has(w));
const sim=(a,b)=>{const x=words(a),y=words(b);if(!x.length||!y.length)return 0;return x.filter(w=>y.some(v=>v===w||(Math.min(v.length,w.length)>=4&&(v.startsWith(w)||w.startsWith(v))))).length/Math.min(x.length,y.length)};
/* ta sama godzina i podobne nazwy OBU druzyn */
function find(ev,F){const c=F.filter(x=>Math.abs(Date.parse(x.tip)-Date.parse(ev.commence_time))<=90*6e4).map(x=>{const h=sim(ev.home_team,x.full[0]),a=sim(ev.away_team,x.full[1]);return{x,s:h+a,ok:h>=.5&&a>=.5}}).filter(z=>z.ok).sort((p,q)=>q.s-p.s);return c.length&&(c.length===1||c[0].s>c[1].s)?c[0].x:null}
function one(ev,sport,now){const K=sport==='football'?['1','X','2']:['1','2'],name={'1':ev.home_team,X:'Draw','2':ev.away_team},B=[];
  for(const b of ev.bookmakers||[]){const m=(b.markets||[]).find(m=>m.key==='h2h');if(!m||EXCH.test(b.key)||now-Date.parse(m.last_update||b.last_update)>HOUR)continue;const o=K.map(k=>m.outcomes.find(q=>q.name===name[k])?.price);if(!o.every(v=>v>1&&v<200)||m.outcomes.length!==K.length)continue;const s=o.reduce((z,v)=>z+1/v,0);if(s<1||s>1.25)continue;B.push({key:b.key,t:b.title,o,p:T.fair(o)})}
  const pin=B.find(b=>b.key==='pinnacle');if(!pin&&B.length<4)return null;
  let p=pin?pin.p:K.map((_,i)=>med(B.map(b=>b.p[i])));const z=p.reduce((s,v)=>s+v,0);p=p.map(v=>v/z);
  const r={at:new Date(now).toISOString(),src:pin?'Pinnacle':'średnia firm',n:B.length,p:{},best:{}};K.forEach((k,i)=>{r.p[k]=Math.round(p[i]*1e4)/1e4;r.best[k]=B.filter(b=>b!==pin).sort((a,b)=>b.o[i]-a.o[i]).slice(0,3).map(b=>[b.o[i],b.t])});return r}
const RES=50; /* zapas dla bazy wynikow (site/collect.js) */
/* ile zapytan wolno dzis zuzyc do tej godziny: rowno w miesiacu, miedzy 8 a 23 */
function allow(left,used,now){const d=new Date(now),h=+d.toLocaleString('en-GB',{timeZone:'Europe/Warsaw',hour:'2-digit',hourCycle:'h23'}),days=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()-d.getUTCDate()+1,cap=Math.floor((left+used-RES)/days);if(h<8)return 0;return Math.max(0,Math.min(left-RES,Math.ceil(Math.min(cap,60)*(h-7)/16)-used))}
async function run(L,old,st,now,get=fetch,key=process.env.ODDS_API_KEY){
  const prev=new Map(old.flatMap(l=>l.fixtures).filter(x=>x.cmp&&now-Date.parse(x.cmp.at)<24*HOUR).map(x=>[x.id,x.cmp]));for(const l of L)for(const x of l.fixtures)if(prev.has(x.id))x.cmp=prev.get(x.id);
  const day=new Date(now).toLocaleDateString('sv-SE',{timeZone:'Europe/Warsaw'});if(st.day!==day){st.day=day;st.used=0}st.last=st.last||{};st.err='';st.on=!!key;if(!key)return st;
  const call=async p=>{let r;try{r=await get('https://api.the-odds-api.com/v4/sports'+p+(p.includes('?')?'&':'?')+'apiKey='+encodeURIComponent(key.trim()),{signal:AbortSignal.timeout(25000)})}catch(e){throw new Error('brak połączenia')}/* bez adresu, bo zawiera klucz */
    const left=r.headers.get('x-requests-remaining');if(left!=null&&left!=='')st.left=+left;const j=await r.json().catch(()=>null);if(!r.ok)throw new Error(j?.error_code||'HTTP '+r.status);return j};
  try{const on=new Set((await call('')).filter(s=>s.active).map(s=>s.key));/* lista lig nic nie kosztuje, a podaje stan limitu */
    let n=allow(st.left??500,st.used,now);const next=l=>Math.min(...l.fixtures.map(x=>Date.parse(x.tip)).filter(t=>t>now));
    const C=L.filter(l=>on.has(SPORT[l.key])&&next(l)-now<30*HOUR&&now-(st.last[l.key]||0)>2*HOUR).sort((a,b)=>(st.last[a.key]||0)-(st.last[b.key]||0)||next(a)-next(b));
    for(const l of C.slice(0,Math.min(n,4))){const iso=t=>new Date(t).toISOString().slice(0,19)+'Z',E=await call(`/${SPORT[l.key]}/odds?regions=eu&markets=h2h&oddsFormat=decimal&commenceTimeFrom=${iso(now)}&commenceTimeTo=${iso(now+48*HOUR)}`);st.last[l.key]=now;st.at=new Date(now).toISOString();if(E.length)st.used++;let hit=0;
      for(const ev of E){const x=find(ev,l.fixtures);if(!x)continue;const c=one(ev,l.sport,now);if(!c)continue;
        /* duza roznica wobec DraftKings oznacza zle dopasowany mecz albo nieaktualny kurs */
        const o=x.odds||{},ks=Object.keys(c.p);if(ks.every(k=>o[k]>1)){const f=T.fair(ks.map(k=>o[k]));if(ks.some((k,i)=>Math.abs(f[i]-c.p[k])>.12))continue}x.cmp=c;hit++}
      console.log(`Porownanie ${l.name}: ${hit} z ${E.length} meczow`)}
  }catch(e){st.err=e.message}return st}
module.exports={SPORT,run,one,find,sim,allow};
