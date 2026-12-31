/* Buduje angielska wersje strony do site/dist: ten sam kod co w katalogu glownym, inne teksty.
   Zatrzymuje sie, gdy tlumaczenie nie pasuje do kodu albo zostal polski tekst. Uruchomienie: node site/build.js */
/* nazwa strony, jedyne miejsce do zmiany */
const NAME='Pickmatics';
const fs=require('fs'),path=require('path'),R=path.join(__dirname,'..'),D=path.join(__dirname,'dist'),err=[];
const list=f=>fs.readFileSync(path.join(__dirname,f),'utf8').split('\n').filter(Boolean).map(l=>{const i=l.indexOf('\t');if(i<0)throw new Error(f+': brak tabulatora: '+l.slice(0,60));return[l.slice(0,i),l.slice(i+1)]});
const strip=s=>s.replace(/\/\*[\s\S]*?\*\//g,'');
function tr(file,dict){let s=strip(fs.readFileSync(path.join(R,file),'utf8'));/* znaczniki, zeby przetlumaczony tekst nie byl tlumaczony drugi raz */const out=[];
  for(const[a,b]of list(dict).sort((x,y)=>y[0].length-x[0].length)){if(!s.includes(a)){if(!OPT.has(a))err.push(`${file}: nie ma w kodzie: ${a.slice(0,90)}`);continue}s=s.split(a).join('\u0001'+out.length+'\u0002');out.push(b)}
  s=s.replace(/\u0001(\d+)\u0002/g,(_,i)=>out[i]);
  s.split('\n').forEach((l,n)=>{for(const m of l.matchAll(/[^<>`'"{}]*(?:[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]|\b(?:kurs|kursy|mecz|mecze|typy?|szansa|ocena|ostatnie|remis|wygra|koniec|trwa|czeka|Kupon|Punkty|Gole|zwrot|zl|Warsaw|DraftKings)\b(?=[ <:]))[^<>`'"{}]*/g))if(!/pl-PL|^,?(typy|mecze|kursy)[:(]?$|\.normalize/.test(m[0].trim())||/Warsaw/.test(m[0]))err.push(`${file}:${n+1} zostalo: ${m[0].trim().slice(0,110)}`)});
  return s}
const OPT=new Set(["(${esc(x[1])})"]);
const sub=(s,a,b)=>{if(s.split(a).length!==2){err.push('wstawka, trafien '+(s.split(a).length-1)+': '+a.slice(0,80));return s}return s.replace(a,()=>b)};
/* zamknieta wersja: tylko jedna strona, bez kont, platnosci i typow. Otwarcie: OPEN=1 i CLOSED "off" w wrangler.jsonc */
if(!process.env.OPEN){fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D,{recursive:true});fs.writeFileSync(path.join(D,'index.html'),`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${NAME}</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0d18;color:#fff;font:18px/1.5 system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}h1{font-size:34px;margin:0 0 8px}p{margin:0;color:#aab3cc}</style></head><body><main><h1>${NAME}</h1><p>Not open yet.</p></main></body></html>`);fs.writeFileSync(path.join(D,'robots.txt'),'User-agent: *\nDisallow: /\n');console.log('Zbudowano zamknieta strone');process.exit(0)}
fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(path.join(D,'app/art'),{recursive:true});
let h=tr('index.html','en.txt');
/* typy zapisane po polsku (historia bota) opisujemy od nowa z ich danych */
h=sub(h,"const txt=x=>x.label?esc(x.label):","const txt=x=>x.label?esc(relabel(x)):");
h=sub(h,"const words=n","const relabel=x=>{const [hn,an]=x.name.split(' – '),pts=x.sport==='nba'||x.sport==='nfl',q=x.q||(x.stat==='O'||x.stat==='U'?{t:'g',s:'t',d:x.stat.toLowerCase(),l:x.line}:{t:x.stat});return an&&(q.t!=='g'||q.l!=null)&&!/^S[HA]$/.test(q.t)?cap(Teams.betLabel({hn,an,unit:pts?'points':'goals'},q)):x.label};\nconst words=n");
/* kupony na koncie zamiast tylko w telefonie */
h=sub(h,"const keep=()=>{try{localStorage.setItem(LS,JSON.stringify(B));return true}","let sv;const push=()=>{clearTimeout(sv);sv=setTimeout(()=>fetch('/api/slips',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(B),keepalive:B.length<150}).then(r=>{if(!r.ok)throw 0}).catch(()=>toast('Could not sync your slips. They are saved on this device.')),700)};\nconst keep=()=>{push();try{localStorage.setItem(LS,JSON.stringify(B));return true}");
h=sub(h,"B=loc();load();","B=loc();fetch('/api/slips').then(r=>r.ok?r.json():null).then(d=>{if(d&&(d.slips||!B.length)){B=d.slips||[];try{localStorage.setItem(LS,JSON.stringify(B))}catch(e){}if(D)mine()}else if(d)push()}).catch(()=>{}).finally(load);");
h=sub(h,"const get=u=>fetch(u,{cache:'no-store'}).then(r=>{","const get=u=>fetch(u,{cache:'no-store'}).then(r=>{if(r.status===401||r.status===402)location.href='/?upgrade=1';");
h=sub(h,'<header><h1 id="ttl">','<header style="position:relative"><a href="/account" style="position:absolute;right:16px;top:20px;padding:12px 0;color:var(--dim);font-weight:700">Account</a><h1 id="ttl">');
fs.writeFileSync(path.join(D,'app/index.html'),h);
fs.writeFileSync(path.join(D,'app/teams.js'),tr('teams.js','en-teams.txt'));fs.writeFileSync(path.join(D,'app/live.js'),tr('live.js','en-live.txt'));
for(const f of['search.js','players.js','market.js'])fs.writeFileSync(path.join(D,'app',f),strip(fs.readFileSync(path.join(R,f),'utf8')));
for(const f of fs.readdirSync(path.join(R,'art')))fs.copyFileSync(path.join(R,'art',f),path.join(D,'app/art',f));
fs.copyFileSync(path.join(R,'icon.png'),path.join(D,'app/icon.png'));fs.copyFileSync(path.join(R,'icon.png'),path.join(D,'icon.png'));
fs.writeFileSync(path.join(D,'app/manifest.webmanifest'),JSON.stringify({name:NAME,short_name:NAME,start_url:'/app/',display:'standalone',background_color:'#0a0d18',theme_color:'#0a0d18',icons:[{src:'icon.png',sizes:'512x512',type:'image/png'}]}));
const pub=path.join(__dirname,'public');if(fs.existsSync(pub))fs.cpSync(pub,D,{recursive:true});
for(const f of['app/index.html',...fs.readdirSync(D).filter(f=>f.endsWith('.html'))]){const p=path.join(D,f);fs.writeFileSync(p,fs.readFileSync(p,'utf8').replaceAll('{{NAME}}',NAME))}
/* skladnia skryptow */
for(const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g))try{new Function(m[1])}catch(e){err.push('skladnia: '+e.message)}
for(const f of['teams.js','live.js'])try{new Function('module',fs.readFileSync(path.join(D,'app',f),'utf8'))}catch(e){err.push(f+' skladnia: '+e.message)}
if(err.length){console.error(err.join('\n')+`\nBledy: ${err.length}`);process.exit(1)}console.log('Zbudowano site/dist');
