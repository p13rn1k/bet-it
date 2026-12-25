/* Mecze: pilka, NBA, NFL, NHL. Strona: window.Teams, bot: require('./teams.js').
   Szansa = kursy po odjeciu marzy. Test wstecz na 12 615 meczach pilki: dodanie wlasnego modelu pogarszalo trafnosc, dlatego model z wynikow sluzy tylko do prognozy i rynkow bez kursow.
   Wynik: "data|gospodarz|pkt gosp.|pkt gosci|gosc" i "|D" po dogrywce/karnych. Od najstarszego. */
(function (root) {
  const phi=z=>{const t=1/(1+0.2316419*Math.abs(z)),d=0.3989423*Math.exp(-z*z/2),p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p};
  const pois=(l,n)=>{const a=[Math.exp(-l)];for(let k=1;k<=n;k++)a.push(a[k-1]*l/k);return a};
  const parse=r=>{const x=r.split('|');return{d:x[0],h:x[1],hs:+x[2],as:+x[3],a:x[4],ot:x[5]==='D'}};
  /* Sily ataku i obrony, sciagane do sredniej ligi (k = tyle "sztucznych" przecietnych meczow, dobrane testem wstecz) */
  function fit(L,rows){const R=rows||L.results.map(parse),T={},nfl=L.sport==='nfl'||L.sport==='nba',k=L.k||{nfl:5,nba:8,nhl:50,football:12}[L.sport],N=R.length;
    let H=0,A=0;for(const r of R){const m=r.ot&&!nfl?Math.min(r.hs,r.as):null;r.x=m??r.hs;r.y=m??r.as;H+=r.x;A+=r.y;for(const t of[r.h,r.a])T[t]=T[t]||{a:nfl?0:1,d:nfl?0:1}}
    const mh=H/N,ma=A/N;
    for(let i=0;i<60;i++){const S={};for(const t in T)S[t]={f:0,ef:0,g:0,eg:0,n:0};
      for(const r of R){const h=T[r.h],a=T[r.a],s=S[r.h],u=S[r.a];s.n++;u.n++;
        if(nfl){s.f+=r.x-mh-a.d;u.g+=r.x-mh-h.a;u.f+=r.y-ma-h.d;s.g+=r.y-ma-a.a}
        else{s.f+=r.x;s.ef+=mh*a.d;u.g+=r.x;u.eg+=mh*h.a;u.f+=r.y;u.ef+=ma*h.d;s.g+=r.y;s.eg+=ma*a.a}}
      const m=(mh+ma)/2;for(const t in T){const s=S[t];T[t]=nfl?{a:s.f/(s.n+k),d:s.g/(s.n+k)}:{a:(s.f+k*m)/(s.ef+k*m),d:(s.g+k*m)/(s.eg+k*m)}}}
    return{T,mh,ma}}
  const PICK={football:['1','2','O','U','1X','X2'],nba:['1','2'],nfl:['1','2'],nhl:['1','2']},MINP={football:.7,nba:.65,nfl:.65,nhl:.65},MINO=1.2;
  const P0={football:{a:1,d:1},nhl:{a:1,d:1},nfl:{a:0,d:0},nba:{a:0,d:0}};
  /* marza: metoda potegowa (1/kurs)^k = 1, dokladniejsza w tescie niz zwykle dzielenie */
  const fair=o=>{const i=o.map(x=>1/x);let a=.5,b=2;for(let k=0;k<50;k++){const m=(a+b)/2;i.reduce((s,x)=>s+x**m,0)>1?a=m:b=m}return i.map(x=>x**a)};
  function probs(L,F,x){const h=F.T[x.home]||P0[L.sport],a=F.T[x.away]||P0[L.sport],ln=x.line||{},od=x.odds||{},p={},pair=(k,l)=>{if(od[k]&&od[l]){[p[k],p[l]]=fair([od[k],od[l]]);return true}};let eh,ea,tl=ln.total;
    if(L.sport==='nfl'||L.sport==='nba'){eh=F.mh+h.a+a.d;ea=F.ma+a.a+h.d;if(ln.spread!=null&&tl!=null){eh=(tl-ln.spread)/2;ea=(tl+ln.spread)/2}
      if(!pair('1','2')){p['1']=phi((eh-ea)/(L.sport==='nfl'?13:12.5));p['2']=1-p['1']}
      if(tl!=null)pair('O','U');if(ln.spread!=null)pair('SH','SA');
    }else{eh=F.mh*h.a*a.d;ea=F.ma*a.a*h.d;const n=14,A=pois(eh,n),B=pois(ea,n),nh=L.sport==='nhl';tl=tl??(nh?6.5:2.5);let w=0,d=0,l=0,o=0,b=0;
      for(let i=0;i<=n;i++)for(let j=0;j<=n;j++){const q=A[i]*B[j];if(i>j)w+=q;else if(i<j)l+=q;else d+=q;if(i+j+(nh&&i===j?1:0)>tl)o+=q;if(i&&j)b+=q}
      const s=w+d+l;w/=s;d/=s;l/=s;
      if(nh){if(!pair('1','2')){p['1']=w+d*w/(w+l);p['2']=1-p['1']}}
      else{if(od['1']&&od.X&&od['2'])[w,d,l]=fair([od['1'],od.X,od['2']]);p['1']=w;p.X=d;p['2']=l;p['1X']=w+d;p.X2=l+d;p.B=b;p.N=1-b}
      if(!pair('O','U')&&tl%1){p.O=o;p.U=1-o}}
    return{p,eh,ea,total:tl,spread:ln.spread}}
  const last=(R,t,n)=>R.filter(r=>r.h===t||r.a===t).slice(-n).map(r=>{const H=r.h===t,f=H?r.hs:r.as,g=H?r.as:r.hs;return{d:r.d,o:H?r.a:r.h,home:H,f,g,t:r.hs+r.as,w:f>g?'W':f<g?'P':'R',ot:r.ot}});
  const num=(v,d=1)=>v==null?'':v.toFixed(d).replace('.',',');
  const label=(k,m)=>({'1':'wygra '+m.hn,'2':'wygra '+m.an,X:'remis','1X':m.hn+' nie przegra',X2:m.an+' nie przegra',O:'powyżej '+num(m.total)+' '+m.unit,U:'poniżej '+num(m.total)+' '+m.unit,B:'obie strzelą',N:'nie obie strzelą',SH:m.hn+' '+hc(m.spread),SA:m.an+' '+hc(-m.spread)})[k];
  const hc=v=>(v>0?'+':v<0?'−':'')+(v==null?'':num(Math.abs(v)));
  const grade=v=>{const p=Math.round(v*100);return p>=80?'A':p>=75?'B':p>=65?'C':'D'};
  /* Pelna karta meczu */
  function match(L,F,x){const R=L.results.map(parse),q=probs(L,F,{...x,line:{...(x.line||{})}}),m={x,key:L.key,sport:L.sport,league:L.name,hn:L.teams[x.home]||x.home,an:L.teams[x.away]||x.away,unit:{nfl:'pkt',nba:'pkt'}[L.sport]||'gola',...q};
    m.H=last(R,x.home,10);m.A=last(R,x.away,10);for(const g of[...m.H,...m.A])g.n=L.teams[g.o]||g.o;const od=x.odds||{};
    m.mk=Object.keys(q.p).map(k=>{const p=q.p[k],o=od[k]||null;return{k,p,min:1/p,odds:o,edge:o?p*o-1:null,label:label(k,m),grade:grade(p)}});
    /* podwojna szansa: kurs wyliczony z dwoch pojedynczych, nie znaleziony u bukmachera */
    const dc=(a,b)=>od[a]&&od[b]?1/(1/od[a]+1/od[b]):null,eff=o=>o.k==='1X'?dc('1','X'):o.k==='X2'?dc('X','2'):o.odds;
    m.pick=m.mk.filter(o=>PICK[L.sport].includes(o.k)&&o.p>=MINP[L.sport]&&eff(o)>=MINO).sort((a,b)=>b.p-a.p)[0]||null;
    if(m.pick)m.why=why(m,m.pick.k);return m}
  function why(m,k){const H=m.H,A=m.A,c=(l,f)=>l.filter(f).length,av=(l,f)=>num(l.reduce((s,g)=>s+f(g),0)/l.length),T=m.total,u=m.unit,W=l=>c(l,g=>g.w==='W')+' z '+l.length;
    if(k==='1X'||k==='X2'){const t=k==='1X'?[m.hn,H]:[m.an,A];return`${t[0]} bez porażki w ${c(t[1],g=>g.w!=='P')} z ${t[1].length} ostatnich meczów.`}
    if(k==='1'||k==='2')return`Wygrane w ostatnich meczach: ${m.hn} ${W(H)}, ${m.an} ${W(A)}. Średnio ${m.hn} ${av(H,g=>g.f)}:${av(H,g=>g.g)}, ${m.an} ${av(A,g=>g.f)}:${av(A,g=>g.g)}.`;
    if(k==='O'||k==='U'){const f=g=>k==='O'?g.t>T:g.t<T,s=(k==='O'?'powyżej ':'poniżej ')+num(T);return`Mecze ${s} ${u}: ${m.hn} ${c(H,f)} z ${H.length}, ${m.an} ${c(A,f)} z ${A.length}. Prognoza modelu: ${num(m.eh+m.ea+(m.sport==='nhl'?.2:0))}.`}
    if(k==='B'||k==='N'){const f=g=>(g.f>0&&g.g>0)===(k==='B');return`${k==='B'?'Obie strzeliły':'Nie obie strzeliły'}: ${m.hn} ${c(H,f)} z ${H.length}, ${m.an} ${c(A,f)} z ${A.length}.`}
    return`Prognoza modelu z linią rynku: ${m.hn} ${num(m.eh)}, ${m.an} ${num(m.ea)} pkt.`}
  function all(S){const o=[];for(const L of S.leagues){if(!L.fixtures.length||L.results.length<20)continue;const F=fit(L);for(const x of L.fixtures)o.push(match(L,F,x))}return o}
  const top=(M,n)=>M.filter(m=>m.pick).sort((a,b)=>b.pick.p-a.pick.p).slice(0,n);
  const api={fair,parse,fit,probs,match,all,top,hc};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Teams=api;
})(typeof window!=='undefined'?window:globalThis);
