/* Zawodnicy NBA, NFL i NHL. Strona: window.Players, bot: require('./players.js').
   p.mk = {statystyka: {line, o, u}}: linia i kursy bukmachera. Szansa = 80% kurs po odjeciu marzy (w tescie wstecz najdokladniejszy) + 20% srednie zawodnika.
   p.season = srednie, p.games = [data, rywal, ...wartosci w kolejnosci cols] od najnowszego. */
(function (root) {
  const phi=z=>{const t=1/(1+0.2316419*Math.abs(z)),d=0.3989423*Math.exp(-z*z/2),p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p};
  const inv=p=>{let a=-5,b=5;for(let i=0;i<50;i++){const m=(a+b)/2;phi(m)<p?a=m:b=m}return a};
  const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
  /* typ: szansa co najmniej 60% i kurs co najmniej 1,25 (regula sprawdzona testem wstecz) */
  const MIN=.6,MINO=1.25;
  function rate(p,stat,ownLine){const i=p.cols.indexOf(stat)+2,vals=p.games.map(g=>g[i]),season=p.season[stat]||0,m=p.mk[stat],l10=mean(vals),l5=mean(vals.slice(0,5)),own=ownLine!=null&&ownLine!==m.line,line=own?ownLine:m.line;
    let over=(1/m.o)/(1/m.o+1/m.u);
    /* inna linia niz u bukmachera: przesuwamy szanse o rozrzut wynikow zawodnika (przyblizenie) */
    if(own){const sd=Math.max(Math.sqrt(vals.reduce((s,v)=>s+(v-l10)**2,0)/Math.max(1,vals.length-1)),.6*Math.sqrt(Math.max(m.line,.5)));over=Math.min(.97,Math.max(.03,phi(inv(over)+(m.line-line)/sd)))}
    /* srednie: sezon 50%, 10 meczow 30%, 5 meczow 20%; male liczby rozklad Poissona, duze normalny */
    if(vals.length>=5){const mu=Math.max(.05,.5*season+.3*l10+.2*l5);let s;if(mu<8){let q=Math.exp(-mu),c=0,e=0;for(let k=0;k<=line;k++){if(k===line)e=q;else c+=q;q*=mu/(k+1)}s=(1-c-e)/(1-e)}else{const sd=Math.max(Math.sqrt(vals.reduce((z,v)=>z+(v-l10)**2,0)/(vals.length-1)),Math.sqrt(mu));s=phi((mu-line)/sd)}s=Math.min(.95,Math.max(.05,s));const a=over**.8*s**.2,b=(1-over)**.8*(1-s)**.2;over=a/(a+b)}
    const dir=over>=.5?'over':'under',prob=Math.max(over,1-over),odds=own?null:dir==='over'?m.o:m.u,score=Math.round(prob*100),hits=vals.filter(v=>v>line).length;
    return{stat,vals,season,l10,l5,line,src:own?'own':'book',prob,odds,min:1/prob,hits,n:vals.length,over:Math.round(over*100),dir,score,grade:score>=70?'A':score>=65?'B':score>=60?'C':'D',dirHits:dir==='over'?hits:vals.filter(v=>v<line).length,pick:prob>=MIN&&(own||odds>=MINO)}}
  /* p.fx = typ zapisany przez bota: ta sama statystyka, strona i linia, nawet gdy bukmacher zmienil linie */
  function best(p,own){if(p.fx){const x=p.fx,r=rate(p,x.stat,x.line);if(r.dir===x.dir)return{...r,pick:true};const prob=1-r.prob;return{...r,dir:x.dir,prob,score:100-r.score,min:1/prob,odds:r.src==='own'?null:x.dir==='over'?p.mk[x.stat].o:p.mk[x.stat].u,grade:'D',dirHits:x.dir==='over'?r.hits:r.vals.filter(v=>v<x.line).length,pick:true}}
    const r=p.cols.map(k=>rate(p,k,own&&own[k])).sort((a,b)=>b.pick-a.pick||b.prob-a.prob);return r[0]}
  /* n najlepszych z listy ulozonej od najwyzszej szansy, najwyzej cap z tym samym rodzajem typu (np. asysty ponizej) */
  function top(L,n,cap=2){const c={},o=[];for(const p of L){const b=best(p),k=b.stat+b.dir;if(o.length<n&&(c[k]||0)<cap){c[k]=(c[k]||0)+1;o.push(p)}}for(const p of L)if(o.length<n&&!o.includes(p))o.push(p);return L.filter(p=>o.includes(p))}
  const api={rate,best,top};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Players=api;
})(typeof window!=='undefined'?window:globalThis);
