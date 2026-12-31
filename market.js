/* Kursy i ich ruch. Strona: window.Market, bot: require('./market.js').
   Uczciwa szansa = aktualny kurs po odjeciu marzy. Value = kurs u Twojego bukmachera wyzszy, niz wynika z tej szansy.
   Test wstecz (pilka, 2022-2026): gdy szansa urosla o 2 pkt proc., stary kurs dawal +4,7%, a nowy -4,3%. */
(function (root) {
  const T=typeof module!=='undefined'&&module.exports?require('./teams.js'):root.Teams;
  const dec=a=>{if(a==null||a==='')return null;if(/^even$/i.test(a))return 2;const n=+a;return!n||Math.abs(n)<100?null:Math.round((n>0?1+n/100:1+100/-n)*100)/100};
  const num=v=>{const n=v==null?NaN:parseFloat(String(v).replace(/^[ou]/i,''));return isNaN(n)?null:n};
  /* kursy z tablicy wynikow ESPN: aktualne (odds, line) i otwarcia (open) */
  function read(ev){const o=(ev.competitions[0].odds||[]).find(Boolean);if(!o)return{};const ml=o.moneyline||{},t=o.total||{},ps=o.pointSpread||{},r={},op={},line={},now=(c,s)=>c&&(c.close||c.current||c.open)?.[s];
    const add=(k,c,alt)=>{const d=dec(now(c,'odds')??alt),z=dec(c?.open?.odds);if(d)r[k]=d;if(z)op[k]=z};
    add('1',ml.home,o.homeTeamOdds?.moneyLine);add('2',ml.away,o.awayTeamOdds?.moneyLine);add('X',ml.draw,o.drawOdds?.moneyLine);add('O',t.over,o.overOdds);add('U',t.under,o.underOdds);add('SH',ps.home);add('SA',ps.away);
    const tl=num(now(t.over,'line'))??o.overUnder,sp=num(now(ps.home,'line'))??o.spread,ol=num(t.over?.open?.line);if(tl!=null)line.total=tl;if(sp!=null)line.spread=sp;if(ol!=null)op.T=ol;
    return{odds:r,open:op,line,book:o.provider?.name}}
  const groups=sp=>[sp==='football'?['1','X','2']:['1','2'],['O','U']];
  /* ruch kazdego rynku: szansa przy otwarciu i teraz; suma tylko, gdy linia sie nie zmienila */
  function moves(m){const x=m.x,o=x.odds||{},p=x.open||{},out=[];for(const g of groups(m.sport)){if(!g.every(k=>o[k]>1))continue;const now=T.fair(g.map(k=>o[k])),ok=g.every(k=>p[k]>1)&&(g[0]!=='O'||p.T===x.line?.total),was=ok?T.fair(g.map(k=>p[k])):null;
    g.forEach((k,i)=>out.push({m,k,p:now[i],p0:was?was[i]:null,d:was?now[i]-was[i]:0,odds:o[k],open:was?p[k]:null}))}return out}
  /* podatek 12% od stawki zmniejsza kazda wygrana */
  const edge=(p,odds,tax)=>p*odds*(tax?.88:1)-1, from=(p,tax)=>1.02/p/(tax?.88:1);
  const api={read,groups,moves,edge,from,MIN:.02,MOVE:.02};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Market=api;
})(typeof window!=='undefined'?window:globalThis);
