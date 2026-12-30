/* Po uruchomieniu bota: 3 darmowe typy dnia i wyslanie danych na serwer. Potrzebuje SITE_URL i INGEST_KEY; bez nich zapisuje tylko site/free.json.
   Darmowe typy sa stale przez caly dzien (UTC), zeby odswiezanie nie odslanialo kolejnych. */
const fs=require('fs'),path=require('path'),R=process.env.DATA_DIR||path.join(__dirname,'..'),D=path.join(__dirname,'dist/app'),NOW=process.env.NOW?Date.parse(process.env.NOW):Date.now();
const T=require(path.join(D,'teams.js')),V=require(path.join(D,'live.js')),rd=(f,d)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch(e){if(e.code==='ENOENT')return d;throw e}};
const S=rd(path.join(R,'sports.json')),H=rd(path.join(R,'history.json'),[]),F=path.join(R,'site-free.json'),old=rd(F,{}),cap=s=>s[0].toUpperCase()+s.slice(1),day=new Date(NOW).toISOString().slice(0,10);
const M=T.all(S).filter(m=>m.pick&&Date.parse(m.x.tip)>NOW&&Date.parse(m.x.tip)<NOW+30*36e5);
/* z kazdej dyscypliny po jednym, potem najlepsze pozostale */
function choose(have){const L=[...have],used=new Set(L.map(x=>x.eid)),top=['football','nba','nfl','nhl'].map(k=>T.top(M.filter(m=>m.sport===k),6)),Q=[];for(let i=0;i<6;i++)for(const t of top)if(t[i])Q.push(t[i]);
  for(const m of Q){if(L.length>=3)break;if(used.has(m.x.id))continue;used.add(m.x.id);L.push({eid:m.x.id,sport:m.sport,league:m.league,tip:m.x.tip,home:m.hn,away:m.an,label:cap(m.pick.label),p:Math.round(m.pick.p*100),fair:Math.ceil(100/m.pick.p-1e-9)/100,why:m.why})}return L}
const free=choose(old.day===day?old.picks:[]);
const done=H.filter(x=>x.result==='hit'||x.result==='miss'),lab=x=>{const[hn,an]=x.name.split(' – ');if(!an)return null;const q=x.q||(/^[OU]$/.test(x.stat)?{t:'g',s:'t',d:x.stat.toLowerCase(),l:x.line}:{t:x.stat});return cap(T.betLabel({hn,an,unit:/nba|nfl/.test(x.sport)?'points':'goals'},q))};
const out={day,updated:S.updated,picks:free,covered:T.all(S).filter(m=>Date.parse(m.x.tip)>NOW).length+T.all(S,true).filter(m=>Date.parse(m.x.tip)>NOW).length,record:{hit:done.filter(x=>x.result==='hit').length,n:done.length,
  last:done.filter(lab).sort((a,b)=>a.tip<b.tip?1:-1).slice(0,8).map(x=>({name:x.name,label:lab(x),p:x.score,hit:x.result==='hit',tip:x.tip}))}};
/* wersja platna bez nazw bukmacherow: czesc nie ma licencji w krajach uzytkownikow */
delete S.analysis;S.sources=[];S.cmp={on:S.cmp?.on,at:S.cmp?.at,err:S.cmp?.err};for(const l of S.leagues)for(const x of[...l.fixtures,...(l.later||[])]){delete x.book;if(x.cmp){x.cmp.src='';for(const k in x.cmp.best)x.cmp.best[k]=x.cmp.best[k].map(b=>[b[0]])}if(x.books)for(const k in x.books)if(k!=='at')x.books[k]=[x.books[k][0]]}
module.exports={out,S};
if(require.main===module)(async()=>{fs.writeFileSync(F,JSON.stringify(out));const{SITE_URL:U,INGEST_KEY:K}=process.env;if(!U||!K){console.log('Brak SITE_URL lub INGEST_KEY, nic nie wysylam. Darmowe typy: '+free.length);return}
  const send={'sports.json':JSON.stringify(S),'free.json':JSON.stringify(out)};for(const f of['players.json','history.json','odds.json'])send[f]=fs.readFileSync(path.join(R,f),'utf8');
  for(const[f,b]of Object.entries(send)){const r=await fetch(U.replace(/\/$/,'')+'/api/ingest/'+f,{method:'PUT',headers:{authorization:'Bearer '+K,'content-type':'application/json'},body:b,signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error(f+': HTTP '+r.status)}console.log('Wyslano '+Object.keys(send).length+' plikow')})().catch(e=>{console.error(e.message);process.exit(1)});
