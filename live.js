/* Wyniki na zywo z ESPN i rozliczanie typow. Strona: window.Live, bot: require('./live.js').
   Zapis meczu: {s:'pre'|'live'|'final'|'off', h, a (skroty lub nazwy), hs, as, clock, box:{id zawodnika:{statystyka:liczba}}} */
(function (root) {
  const PARTS={PRA:['PTS','REB','AST'],PR:['PTS','REB'],PA:['PTS','AST'],RA:['REB','AST'],RRY:['RUY','RYD']};
  const BOX={nba:{points:'PTS',rebounds:'REB',assists:'AST','threePointFieldGoalsMade-threePointFieldGoalsAttempted':'3PM'},nhl:{goals:'G',assists:'A',shotsTotal:'SOG'},nfl:{passingYards:'PYD',passingTouchdowns:'PTD','completions/passingAttempts':'CMP',rushingYards:'RUY',rushingAttempts:'CAR',receptions:'REC',receivingYards:'RYD'}};
  const NFLC={passing:1,rushing:1,receiving:1};
  function clock(st,sp){const t=st.type,d=t.shortDetail||'',n=st.period||0;if(t.state!=='in')return'';
    if(sp==='football')return/half/i.test(d)&&/HT|Half/i.test(d)?'przerwa':(st.displayClock||'')+' min';
    if(/half/i.test(t.name))return'przerwa';const u=sp==='nhl'?'tercja':'kwarta',max=sp==='nhl'?3:4;return n>max?'dogrywka':`${n}. ${u}${st.displayClock&&st.displayClock!=='0.0'&&st.displayClock!=='0:00'?', zostało '+st.displayClock:', koniec'}`}
  /* pilka: rozne, kartki zawodnikow (zolta i czerwona po 1, bez trenerow i lawki), strzaly celne [gospodarz, gosc] */
  function extra(c){const T=['home','away'].map(w=>c.competitors.find(x=>x.homeAway===w)),v=n=>T.map(t=>{const s=t.statistics?.find(s=>s.name===n);return s?+s.displayValue:null}),s=v('shotsOnTarget'),k=v('wonCorners'),a=v('totalShots');if([...s,...k,...a].some(x=>x==null||isNaN(x))||a[0]+a[1]===0)return null;
    return{c:k,k:T.map(t=>(c.details||[]).filter(d=>(d.yellowCard||d.redCard)&&d.athletesInvolved?.length&&d.team?.id===t.team.id).length),s}}
  function rec(c,st,sp){const s=w=>c.competitors.find(x=>x.homeAway===w),h=s('home'),a=s('away'),t=st.type,nm=x=>sp==='football'?x.team.shortDisplayName:x.team.abbreviation;
    return{s:/POSTPONED|CANCELED|ABANDONED|FORFEIT/.test(t.name)?'off':t.completed?'final':t.state==='in'?'live':'pre',h:nm(h),a:nm(a),hs:+h.score||0,as:+a.score||0,clock:clock(st,sp),...(sp==='football'?{x:extra(c)}:{})}}
  const fromEvent=(e,sp)=>rec(e.competitions[0],e.status,sp);
  function fromSummary(j,sp){const c=j.header?.competitions?.[0];if(!c?.status?.type)return null;const r=rec(c,c.status,sp);
    /* pilka: statystyki sa tu w innym miejscu niz na tablicy wynikow; kartek nie bierzemy, bo sa liczone inaczej */
    if(sp==='football'&&!r.x&&j.boxscore?.teams){const Q=['home','away'].map(w=>{const t=c.competitors.find(x=>x.homeAway===w),s=j.boxscore.teams.find(b=>b.team.id===t.team.id)?.statistics||[];return n=>{const v=s.find(q=>q.name===n)?.displayValue;return v==null?NaN:+v}}),x={c:Q.map(v=>v('wonCorners')),s:Q.map(v=>v('shotsOnTarget'))};if(Object.values(x).flat().every(n=>n>=0))r.x=x}
    if(BOX[sp]&&j.boxscore?.players){r.box={};for(const t of j.boxscore.players)for(const g of t.statistics||[]){if(sp==='nfl'&&!NFLC[g.name])continue;const K=g.keys||[];
      for(const q of g.athletes||[]){if(!q.stats?.length)continue;/* minuty 0 = nie zagral */const mi=K.indexOf('minutes');if(mi>=0&&!(parseFloat(q.stats[mi])>0))continue;const o=r.box[q.athlete.id]=r.box[q.athlete.id]||{};K.forEach((k,i)=>{const n=BOX[sp][k];if(n)o[n]=parseFloat(q.stats[i])||0});if(sp==='nhl'&&o.G!=null)o.P=o.G+(o.A||0)}}
      if(sp==='nfl')for(const o of Object.values(r.box))for(const k of Object.values(BOX.nfl))o[k]=o[k]||0}
    return r}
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
  const api={PARTS,fromEvent,fromSummary,value,actual,settle,extra,qval};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Live=api;
})(typeof window!=='undefined'?window:globalThis);
