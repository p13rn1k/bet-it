/* Testy bota bez sieci: node test.js */
const A=require('assert'),Z=require('./zrodlo.js'),N=require('./nazwy.js'),V=require('./live.js'),T=require('./teams.js'),H=36e5,t0=Date.parse('2027-01-02T09:00:00Z');let n=0;const ok=(c,m)=>{n++;A(c,m)},iso=t=>new Date(t).toISOString();
const bk=(key,h,d,a,at,o=1.9,u=1.9)=>({key,title:'TAJNA FIRMA',last_update:iso(at),markets:[{key:'h2h',outcomes:[{name:'Arsenal',price:h},{name:'Chelsea',price:a},{name:'Draw',price:d}]},{key:'totals',outcomes:[{name:'Over',price:o,point:2.5},{name:'Under',price:u,point:2.5}]}]});
const EV={id:'m1',commence_time:iso(t0+5*H),home_team:'Arsenal',away_team:'Chelsea'};
/* kursy */
{const o=Z.odds({...EV,bookmakers:[bk('pinnacle',2,3.6,3.9,t0),bk('a',1.95,3.5,3.8,t0),bk('b',2.1,3.5,3.7,t0),bk('c',2.02,3.5,3.8,t0),bk('betfair_ex_eu',9,9,9,t0),bk('stary',5,5,5,t0-5*H)]},'eng.1',t0);
 ok(o.odds['1']===2.01&&o.cmp.n===4,'mediana bez gield i starych');ok(o.line.total===2.5&&o.odds.O===1.9);ok(Math.abs(o.cmp.p[1]+o.cmp.p.X+o.cmp.p[2]-1)<.001);ok(o.cmp.best[1].join()==='2.1,2.02,2');ok(!/TAJNA|pinnacle/.test(JSON.stringify(o)),'bez nazw firm');
 ok(Z.odds({...EV,bookmakers:[]},'eng.1',t0)===null);ok(Z.odds({...EV,bookmakers:[bk('a',1.01,1.01,1.01,t0)]},'eng.1',t0)===null,'bledne kursy')}
/* udawany serwer */
const srv=(o={})=>{const C=[];let left=o.left??400;return{C,get:async u=>{const U=new URL(u),p=U.pathname.replace('/v4/sports','');C.push(p);if(U.host!=='api.the-odds-api.com')throw 0;if(o.down)throw new Error('fetch '+u);if(o.code)return new Response(JSON.stringify({error_code:o.code}),{status:401});const c=/odds|scores/.test(p)?2:0;left-=c;
 const j=p===''?[{key:'soccer_epl',active:true}]:p.endsWith('events')?(o.ev||[EV]):p.endsWith('scores')?(o.sc||[]):(o.ev||[EV]).map(e=>({...e,bookmakers:['pinnacle','a','b','c'].map(k=>bk(k,2,3.6,3.9,t0))}));return new Response(JSON.stringify(j),{headers:o.nohead?{}:{'x-requests-remaining':''+left,'x-requests-last':''+c}})}}};
const Q=()=>{};
(async()=>{
 let s=srv(),S=await Z.run({},t0,s.get,'KLUCZ',Q);ok(!S.err&&S.L['eng.1'].fx.m1.odds['1']===2&&S.left===398&&S.used===2,'pobiera kursy');ok(S.L['eng.1'].fx.m1.open['1']===2);
 const k=s.C.length;await Z.run(S,t0+H,s.get,'KLUCZ',Q);ok(!s.C.slice(k).some(p=>/scores/.test(p))&&s.C.length-k<=1,'nie pyta bez potrzeby');
 /* wynik */
 s=srv({ev:[],sc:[{...EV,completed:true,scores:[{name:'Chelsea',score:'1'},{name:'Arsenal',score:'3'}]}]});await Z.run(S,t0+12*H,s.get,'KLUCZ',Q);ok(S.L['eng.1'].fin.m1.slice(0,2).join()==='3,1','gospodarz po nazwie, nie po kolejnosci');ok(S.L['eng.1'].own[0]==='2027-01-02|Arsenal|3|1|Chelsea'&&!S.L['eng.1'].fx.m1);
 await Z.run(S,t0+24*H,s.get,'KLUCZ',Q);ok(S.L['eng.1'].own.length===1,'bez powtorek');
 /* mecz w toku nie jest wynikiem */
 S={};s=srv();await Z.run(S,t0,s.get,'KLUCZ',Q);s=srv({ev:[EV],sc:[{...EV,completed:false,scores:[{name:'Chelsea',score:'1'},{name:'Arsenal',score:'3'}]}]});await Z.run(S,t0+12*H,s.get,'KLUCZ',Q);ok(!S.L['eng.1'].fin.m1);
 /* po 2 dniach bez wyniku: odwolany */
 await Z.run(S,t0+60*H,s.get,'KLUCZ',Q);ok(S.L['eng.1'].fin.m1?.[0]==='off');
 /* awarie: klucz nie wycieka, dane zostaja */
 S={};await Z.run(S,t0,srv().get,'KLUCZ',Q);S.ev=null;await Z.run(S,t0+H,srv({down:1}).get,'KLUCZ',Q);ok(S.err&&!JSON.stringify(S).includes('KLUCZ')&&S.L['eng.1'].fx.m1,'awaria');
 S.ev=null;await Z.run(S,t0+H,srv({code:'OUT_OF_USAGE_CREDITS'}).get,'KLUCZ',Q);ok(S.err==='OUT_OF_USAGE_CREDITS');s=srv();S=await Z.run({},t0,s.get,'',Q);ok(!s.C.length&&S.on===false,'bez klucza nie laczy sie');
 /* limit: przy zerze nie pyta o platne, po 1. dnia miesiaca znowu */
 S={left:0,mon:'2027-01'};s=srv({nohead:1});await Z.run(S,t0,s.get,'KLUCZ',Q);ok(!s.C.some(p=>/odds|scores/.test(p)),'koniec limitu');s=srv({nohead:1,ev:[{...EV,commence_time:iso(t0+30*24*H+5*H)}]});await Z.run(S,t0+30*24*H,s.get,'KLUCZ',Q);ok(s.C.some(p=>/odds/.test(p)),'nowy miesiac');
 /* nazwy */
 for(const k in Z.SPORT){const l=N.list(k);ok(l.every(x=>N.known(k,x)===x),'nazwy '+k)}ok(N.known('esp.1','Real Sociedad')==='Real Sociedad'&&N.known('fra.1','Paris Saint Germain')==='PSG'&&N.known('nba','Portland Trail Blazers')==='Trail Blazers');
 /* rozliczanie */
 const st=(x,h,a)=>V.settle({label:'x',sport:'football',...x},{s:'final',hs:h,as:a});ok(st({stat:'1X'},1,1)==='hit'&&st({stat:'1'},1,1)==='miss'&&st({stat:'1',sport:'nfl'},1,1)==='void');ok(V.settle({label:'x',stat:'1'},{s:'off'})==='void');
 /* liga bez wynikow i bez kursow nie daje typu */
 const L={key:'nba',sport:'nba',name:'NBA',teams:{A:'A',B:'B'},old:0,results:[],fixtures:[{id:'1',home:'A',away:'B',full:['A','B'],tip:iso(t0),odds:{},line:{}}],later:[]};ok(T.all({leagues:[L]}).every(m=>!m.pick));L.fixtures[0].odds={1:1.4,2:3};const m=T.all({leagues:[L]})[0];ok(m&&m.pick&&m.pick.p>.6&&m.pick.p<.72,'same kursy');
 console.log('OK, sprawdzen: '+n)})().catch(e=>{console.error(e.message,e.stack.split('\n').slice(1,4).join());process.exit(1)});
