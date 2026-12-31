/* Kursy meczow z tablicy wynikow. Strona: window.Market, bot: require('./market.js'). */
(function (root) {
  const dec=a=>{if(a==null||a==='')return null;if(/^even$/i.test(a))return 2;const n=+a;return!n||Math.abs(n)<100?null:Math.round((n>0?1+n/100:1+100/-n)*100)/100};
  const num=v=>{const n=v==null?NaN:parseFloat(String(v).replace(/^[ou]/i,''));return isNaN(n)?null:n};
  /* kursy z tablicy wynikow ESPN: aktualne (odds, line) i otwarcia (open) */
  function read(ev){const o=(ev.competitions[0].odds||[]).find(Boolean);if(!o)return{};const ml=o.moneyline||{},t=o.total||{},ps=o.pointSpread||{},r={},op={},line={},now=(c,s)=>c&&(c.close||c.current||c.open)?.[s];
    const add=(k,c,alt)=>{const d=dec(now(c,'odds')??alt),z=dec(c?.open?.odds);if(d)r[k]=d;if(z)op[k]=z};
    add('1',ml.home,o.homeTeamOdds?.moneyLine);add('2',ml.away,o.awayTeamOdds?.moneyLine);add('X',ml.draw,o.drawOdds?.moneyLine);add('O',t.over,o.overOdds);add('U',t.under,o.underOdds);add('SH',ps.home);add('SA',ps.away);
    const tl=num(now(t.over,'line'))??o.overUnder,sp=num(now(ps.home,'line'))??o.spread,ol=num(t.over?.open?.line);if(tl!=null)line.total=tl;if(sp!=null)line.spread=sp;if(ol!=null)op.T=ol;
    return{odds:r,open:op,line,book:o.provider?.name}}
  const api={read};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Market=api;
})(typeof window!=='undefined'?window:globalThis);
