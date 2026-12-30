/* Rozliczanie typow na podstawie wyniku. Strona: window.Live, bot: require('./live.js').
   Wynik meczu: {s:'final'|'off', hs, as} z The Odds API. Statystyk zawodnikow nie ma, wiec takie typy rozlicza sie recznie. */
(function (root) {
  const PARTS={PRA:['PTS','REB','AST'],PR:['PTS','REB'],PA:['PTS','AST'],RA:['REB','AST'],RRY:['RUY','RYD']};
  const value=(x,r)=>{const o=r.box?.[x.espn];if(!o)return null;const v=(PARTS[x.stat]||[x.stat]).map(k=>o[k]);return v.some(n=>n==null)?null:v.reduce((s,n)=>s+n,0)};
  /* typ z wyszukiwarki: suma albo jedna druzyna */
  const qval=(x,r)=>{const v=x.q.t==='g'?[r.hs,r.as]:r.x?.[x.q.t];return v?(x.q.s==='h'?v[0]:x.q.s==='a'?v[1]:v[0]+v[1]):null};
  const actual=(x,r)=>x.q&&x.q.t!=='g'?qval(x,r):x.label?r.hs+':'+r.as:value(x,r);
  function settle(x,r){if(!r)return null;if(r.s==='off')return'void';if(r.s!=='final')return null;const cmp=d=>d>0?'hit':d<0?'miss':'void';
    if(!x.label){if(!r.box||!Object.keys(r.box).length)return null;const v=value(x,r);if(v==null)return r.box[x.espn]?null:'void';return cmp(x.dir==='over'?v-x.line:x.line-v)}
    if(x.q){const v=qval(x,r);return v==null?null:cmp(x.q.d==='o'?v-x.q.l:x.q.l-v)}
    const h=r.hs,a=r.as,d=h-a,yes=c=>c?'hit':'miss',L=x.line==null?NaN:+x.line,tie=d===0&&x.sport!=='football';
    switch(x.stat){case'1':return tie?'void':yes(d>0);case'2':return tie?'void':yes(d<0);case'X':return yes(d===0);case'1X':return yes(d>=0);case'X2':return yes(d<=0);case'B':return yes(h>0&&a>0);case'N':return yes(!(h>0&&a>0));
      case'O':return isNaN(L)?null:cmp(h+a-L);case'U':return isNaN(L)?null:cmp(L-h-a);case'SH':return isNaN(L)?null:cmp(d+L);case'SA':return isNaN(L)?null:cmp(L-d)}return null}
  const api={PARTS,value,actual,settle,qval};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Live=api;
})(typeof window!=='undefined'?window:globalThis);
