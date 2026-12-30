/* Kursy i ich ruch. Strona: window.Market, bot: require('./market.js').
   Uczciwa szansa = aktualny kurs po odjeciu marzy. Value = kurs u Twojego bukmachera wyzszy, niz wynika z tej szansy.
   Test wstecz (pilka, 2022-2026): gdy szansa urosla o 2 pkt proc., stary kurs dawal +4,7%, a nowy -4,3%. */
(function (root) {
  const T=typeof module!=='undefined'&&module.exports?require('./teams.js'):root.Teams;
  const groups=sp=>[sp==='football'?['1','X','2']:['1','2'],['O','U']];
  /* ruch kazdego rynku: szansa przy otwarciu i teraz; suma tylko, gdy linia sie nie zmienila */
  function moves(m){const x=m.x,o=x.odds||{},p=x.open||{},out=[];for(const g of groups(m.sport)){if(!g.every(k=>o[k]>1))continue;const now=T.fair(g.map(k=>o[k])),ok=g.every(k=>p[k]>1)&&(g[0]!=='O'||p.T===x.line?.total),was=ok?T.fair(g.map(k=>p[k])):null;
    g.forEach((k,i)=>out.push({m,k,p:now[i],p0:was?was[i]:null,d:was?now[i]-was[i]:0,odds:o[k],open:was?p[k]:null}))}return out}
  /* podatek 12% od stawki zmniejsza kazda wygrana */
  const edge=(p,odds,tax)=>p*odds*(tax?.88:1)-1, from=(p,tax)=>1.02/p/(tax?.88:1);
  const api={groups,moves,edge,from,MIN:.02,MOVE:.02};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Market=api;
})(typeof window!=='undefined'?window:globalThis);
