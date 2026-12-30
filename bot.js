/* Bot: mecze, kursy i wyniki z The Odds API (zrodlo.js), starsze wyniki pilki z openfootball (historia.json), typy z teams.js.
   Uruchomienie: node bot.js (Node 20+), klucz w ODDS_API_KEY. Zapis: stan.json, sports.json, history.json, odds.json.
   Nowe zrodlo wolno dodac dopiero po przeczytaniu jego regulaminu. */
const fs=require('fs'),path=require('path'),T=require('./teams.js'),V=require('./live.js'),Z=require('./zrodlo.js');
const NOW=process.env.NOW?Date.parse(process.env.NOW):Date.now(),HOURS=48,DAY=864e5,DIR=process.env.DATA_DIR||__dirname;
const LG=[
 {key:'eng.1',sport:'football',name:'Premier League'},{key:'esp.1',sport:'football',name:'La Liga'},{key:'ita.1',sport:'football',name:'Serie A'},{key:'ger.1',sport:'football',name:'Bundesliga'},{key:'fra.1',sport:'football',name:'Ligue 1'},{key:'eng.2',sport:'football',name:'Championship'},{key:'ned.1',sport:'football',name:'Eredivisie'},{key:'por.1',sport:'football',name:'Liga Portugal'},
 {key:'nba',sport:'nba',name:'NBA'},{key:'nfl',sport:'nfl',name:'NFL'},{key:'nhl',sport:'nhl',name:'NHL'}];
const read=(f,d,dir=DIR)=>{try{return JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'))}catch(e){if(e.code==='ENOENT')return d;throw e}},write=(f,x)=>fs.writeFileSync(path.join(DIR,f),JSON.stringify(x));
const war=(t,o)=>new Date(t).toLocaleString('pl-PL',{timeZone:'Europe/Warsaw',...o}),wday=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Warsaw'}),ahead=x=>Date.parse(x.tip)>NOW;
/* liga w postaci dla strony: ubiegly i biezacy sezon, najpierw historia, potem wlasne wyniki */
function league(l,s,hist){const y=new Date(NOW).getUTCMonth()>=6?new Date(NOW).getUTCFullYear():new Date(NOW).getUTCFullYear()-1,from=(l.sport==='football'?y-1:y)+'-07-01',own=s.own.filter(r=>r>=from),K=r=>{const x=r.split('|');return x[1]+'|'+x[4]+'|'+x[0].slice(0,7)},O=new Set(own.map(K)),old=(hist||[]).filter(r=>r>=from&&!O.has(K(r))),all=[...old,...own];
 const F=Object.values(s.fx).sort((a,b)=>a.tip<b.tip?-1:a.tip>b.tip?1:a.id<b.id?-1:1).filter(x=>Date.parse(x.tip)>NOW-66*36e5),teams={};for(const x of F){teams[x.home]=x.home;teams[x.away]=x.away}for(const r of all){const x=r.split('|');teams[x[1]]=x[1];teams[x[4]]=x[4]}
 /* mecze bezposrednie w pilce: z calej historii */
 if(l.sport==='football'){const A=[...(hist||[]),...s.own].map(r=>r.split('|'));for(const x of F)x.h2h=A.filter(r=>(r[1]===x.home&&r[4]===x.away)||(r[1]===x.away&&r[4]===x.home)).sort((a,b)=>a[0]<b[0]?1:-1).slice(0,6).map(r=>r[1]===x.home?[r[0],1,+r[2],+r[3]]:[r[0],0,+r[3],+r[2]])}
 return{key:l.key,sport:l.sport,name:l.name,teams,old:old.length,results:all.map(r=>r.slice(5)),fixtures:F.filter(x=>Date.parse(x.tip)<NOW+HOURS*36e5),later:F.filter(x=>Date.parse(x.tip)>=NOW+HOURS*36e5)}}
/* historia kursow: zapis tylko przy zmianie */
function track(O,L){const live=new Set();for(const l of L)for(const x of l.fixtures){live.add(x.id);if(!ahead(x)||!x.odds||!Object.keys(x.odds).length)continue;const{1:a,X,2:b,O:o,U}=x.odds,v={1:a,X,2:b,O:o,U,T:x.line?.total},h=O[x.id]=O[x.id]||[];if(!h.length||JSON.stringify(h.at(-1)[1])!==JSON.stringify(v))h.push([Math.round(NOW/1000),v]);if(h.length>60)h.splice(1,h.length-60)}for(const k in O)if(!live.has(k))delete O[k];return O}
/* rozliczenia: typ na pilke wg wyniku ligowego, bez statystyk; po 4 dniach bez wyniku zwrot */
function settle(H,S){for(const x of H){if(x.result||!x.eid)continue;const f=S.L[x.key]?.fin[x.eid],r=f&&(f[0]==='off'?{s:'off'}:{s:'final',hs:f[0],as:f[1]});if(!r){if(NOW-Date.parse(x.tip)>4*DAY)x.result='void';continue}const w=V.settle(x,r);if(w){x.result=w;x.actual=r.s==='off'?null:V.actual(x,r)}}}
/* opis dnia, zlozony z liczb */
const pc=p=>Math.round(p*100),num=(v,d=2)=>v.toFixed(d).replace('.',','),many=(n,a,b,c)=>n+' '+(n===1?a:n%10>1&&n%10<5&&(n%100<12||n%100>14)?b:c);
function analysis(M){const A={},SP=['football','nba','nfl','nhl'],hm=t=>war(t,{weekday:'long',hour:'2-digit',minute:'2-digit'});
 for(const k of SP){const m=M.filter(x=>x.sport===k),t=T.top(m,3);if(!m.length){A[k]='W najbliższych 48 godzinach nie ma meczów.';continue}
  A[k]=`${many(m.length,'mecz','mecze','meczów')} w ciągu 48 godzin, najbliższy: ${hm(m.map(x=>x.x.tip).sort()[0])}. `+(t.length?`Typ jest w ${m.filter(x=>x.pick).length} z ${m.length}. Najwyższa szansa: ${t.map(x=>`${x.hn} – ${x.an}, ${x.pick.label} (${pc(x.pick.p)}%)`).join('; ')}. `:'Żaden mecz nie ma typu z wystarczającą szansą. ')}
 const all=T.top(M,3);A.all=(M.length?`Bot sprawdził ${many(M.length,'mecz','mecze','meczów')} z najbliższych 48 godzin i wybrał typ w ${M.filter(x=>x.pick).length}. `:'W najbliższych 48 godzinach nie ma meczów. ')+(all.length?`Najwyższe szanse: ${all.map(x=>`${x.hn} – ${x.an}, ${x.pick.label} (${pc(x.pick.p)}%, kurs od ${num(x.pick.min)})`).join('; ')}. `:'')+'Im wyższa szansa, tym niższy kurs, więc wysoka trafność nie oznacza zysku.';
 return A}
async function main(get){const St=read('stan.json',{}),HI=read('historia.json',{L:{}},__dirname),H=read('history.json',[]);
 await Z.run(St,NOW,get);const L=LG.map(l=>league(l,St.L[l.key],HI.L[l.key]));
 /* rozegrane mecze czekaja na wynik; gotowe wyniki z ostatnich dni sluza stronie do rozliczania kuponow */
 const fin={};for(const k in St.L)Object.assign(fin,Object.fromEntries(Object.entries(St.L[k].fin).map(([i,v])=>[i,v.slice(0,2)])));
 const S={updated:new Date(NOW).toISOString(),sources:['The Odds API (mecze, kursy, wyniki)','openfootball, domena publiczna (starsze wyniki piłki)'],leagues:L,fin,cmp:{on:St.on,at:St.at,left:St.left,err:St.err}},M=T.all(S).filter(m=>ahead(m.x));
 S.analysis=analysis(M);if([...M,...T.all(S,true)].some(m=>m.mk.some(o=>!(o.p>=0&&o.p<=1))))throw new Error('Bledna szansa w wynikach modelu');
 settle(H,St);
 for(const k of['football','nba','nfl','nhl'])for(const m of T.top(M.filter(m=>m.sport===k),5)){const o=m.pick;if(H.some(x=>x.eid===m.x.id))continue;H.push({v:2,slate:wday(m.x.tip),eid:m.x.id,sport:k,league:m.league,key:m.key,home:m.x.home,away:m.x.away,tip:m.x.tip,name:m.hn+' – '+m.an,stat:o.q?o.q.t:o.k,...(o.q?{q:o.q}:{}),label:o.label[0].toUpperCase()+o.label.slice(1),line:o.q?o.q.l:o.k==='O'||o.k==='U'?m.total:null,score:pc(o.p),odds:o.odds||null,result:null,actual:null})}
 write('stan.json',St);write('odds.json',track(read('odds.json',{}),L));write('sports.json',S);write('history.json',H.slice(-3000));
 console.log(`The Odds API: ${St.on?`dzis ${St.used}, zostalo ${St.left}${St.err?', blad '+St.err:''}`:'brak klucza ODDS_API_KEY'}`);console.log(`Mecze ${M.length}, typy ${M.filter(m=>m.pick).length}, historia ${H.length}`);return{S,St,H,M}}
module.exports={main};if(require.main===module)main().catch(e=>{console.error(e);process.exit(1)});
