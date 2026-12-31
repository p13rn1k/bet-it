/* Jedna lista typow (history.json). Bot zapisuje typ raz i juz go nie zmienia, a kazda zakladka pokazuje dokladnie ten zapis.
   Strona: window.Typy, bot: require('./typy.js').
   Wpis: sport = typ na mecz, psport = typ na zawodnika, e:1 = drugi typ na ten sam mecz. */
(function (root) {
  const node=typeof module!=='undefined'&&module.exports,T=node?require('./teams.js'):root.Teams,P=node?require('./players.js'):root.Players;
  const DAY=864e5,pc=p=>Math.round(p*100),cap=t=>t[0].toUpperCase()+t.slice(1),wday=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Warsaw'});
  /* typy tylko na dzis i jutro (czas polski) */
  const soon=(tip,now)=>Date.parse(tip)>now&&wday(tip)<=wday(now+DAY);
  /* nowe wpisy: kazdy mecz i zawodnik raz, potem bez zmian. Mecz czeka na kursy, chyba ze zostalo malo czasu */
  function record(H,M,PL,now){let n=0;const E=new Set(H.filter(x=>x.sport).map(x=>x.eid)),Z=new Set(H.filter(x=>x.psport).map(x=>x.eid+'|'+x.espn));
    for(const m of M){const x=m.x;if(!m.pick||E.has(x.id)||!soon(x.tip,now)||(!m.z.odds&&Date.parse(x.tip)-now>6*36e5))continue;
      const add=(o,e)=>{H.push({v:2,...(e?{e:1}:{}),slate:wday(x.tip),eid:x.id,sport:m.sport,league:m.league,key:m.key,home:x.home,away:x.away,tip:x.tip,name:m.hn+' – '+m.an,stat:o.q?o.q.t:o.k,...(o.q?{q:o.q}:{}),label:cap(o.label),line:o.q?o.q.l:o.k==='O'||o.k==='U'?m.total:null,score:pc(o.p),odds:o.odds||null,result:null,actual:null});n++};
      add(m.pick);const s=m.cand.find(o=>o!==m.pick&&o.p>=.7);if(s)add(s,1)}
    for(const p of PL){const b=P.best(p);if(!b.pick||Z.has(p.eid+'|'+p.espn)||!soon(p.tip,now))continue;H.push({v:2,slate:wday(p.tip),eid:p.eid,psport:p.sport,league:p.sport.toUpperCase(),name:p.name,espn:p.espn,stat:b.stat,dir:b.dir,line:b.line,score:b.score,odds:b.odds,tip:p.tip,result:null,actual:null});n++}
    return n}
  /* mecze i zawodnicy z zapisanymi typami zamiast liczonych na biezaco; szansa zostaje aktualna */
  function matches(M,H){const G={};for(const x of H)if(x.sport)(G[x.eid]=G[x.eid]||[]).push(x);for(const m of M){const l=(G[m.x.id]||[]).sort((a,b)=>(a.e||0)-(b.e||0));m.cand=l.map(x=>T.saved(m,x));m.pick=m.cand[0]||null;m.why=m.pick?T.why(m,m.pick.k):''}return M}
  function players(L,H){const G=new Map(H.filter(x=>x.psport).map(x=>[x.eid+'|'+x.espn,x]));for(const p of L){const x=G.get(p.eid+'|'+p.espn);p.fx=x&&p.mk[x.stat]?{stat:x.stat,dir:x.dir,line:+x.line}:null}return L}
  const api={record,matches,players,soon,wday};
  if(node)module.exports=api;else root.Typy=api;
})(typeof window!=='undefined'?window:globalThis);
