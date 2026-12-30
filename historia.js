/* Jednorazowo: wyniki pilkarskie z openfootball (CC0, domena publiczna) do historia.json. Uruchomienie: node historia.js KATALOG_Z_REPOZYTORIAMI
   Potrzebne repozytoria github.com/openfootball: england, espana, italy, deutschland, europe. */
const fs=require('fs'),path=require('path'),N=require('./nazwy.js'),R=process.argv[2];if(!R){console.error('Podaj katalog');process.exit(1)}
const SE=['2022-23','2023-24','2024-25','2025-26','2026-27'],F={'eng.1':s=>`england/${s}/1-premierleague.txt`,'eng.2':s=>`england/${s}/2-championship.txt`,'esp.1':s=>`espana/${s}/1-liga.txt`,'ita.1':s=>`italy/${s}/1-seriea.txt`,'ger.1':s=>`deutschland/${s}/1-bundesliga.txt`,'fra.1':s=>`europe/france/${s}_fr1.txt`,'ned.1':s=>`europe/netherlands/${s}_nl1.txt`,'por.1':s=>`europe/portugal/${s}_pt1.txt`};
const MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function read(f,se){const y0=+se.slice(0,4),o=[];let d=null;for(const l of fs.readFileSync(f,'utf8').split('\n')){let m=/^\s*\[?(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*\.?,?\s+([A-Z][a-z]{2})[a-z]*[ \/](\d{1,2})(?:\s+(20\d\d))?/.exec(l);
  if(m){const n=MO.indexOf(m[1])+1;d=`${n>=7?y0:y0+1}-${String(n).padStart(2,'0')}-${m[2].padStart(2,'0')}`;continue}
  /* baraze po sezonie sie nie licza */if(/^\s*[▪»=].*(play-?off|relegation|promotion)/i.test(l))break;
  m=/^\s*(?:\d{1,2}[:.]\d\d\s+)?(\S.*?)\s+v\s+(\S.*?)\s+(\d+)-(\d+)(?:\s|$)/.exec(l);if(m&&d){o.push([d,m[1],+m[3],+m[4],m[2]]);continue}
  /* drugi zapis: Dom  3-1 (1-0)  Gosc */m=/^\s*(?:\d{1,2}[:.]\d\d\s+)?([^\s(#].*?)\s{2,}(\d+)-(\d+)(?: \(\d+-\d+\))?\s{2,}([^\s(].*?)\s*$/.exec(l);if(m&&d)o.push([d,m[1],+m[2],+m[3],m[4]])}return o}
const L={};let last='';for(const k in F){L[k]=[];for(const s of SE){const f=path.join(R,F[k](s));if(!fs.existsSync(f)){console.log('brak',f);continue}const r=read(f,s);console.log(k,s,r.length);for(const x of r)L[k].push([x[0],N.team(k,x[1]),x[2],x[3],N.team(k,x[4])].join('|'))}L[k]=[...new Set(L[k])].sort();last=L[k].at(-1).slice(0,10)>last?L[k].at(-1).slice(0,10):last}
fs.writeFileSync(path.join(__dirname,'historia.json'),JSON.stringify({zrodlo:'openfootball, CC0 1.0',L}));console.log('ostatni wynik',last);
