/* Mecze: pilka, NBA, NFL, NHL. Strona: window.Teams, bot: require('./teams.js').
   Szansa = kursy po odjeciu marzy + model ze statystyk: gole, sila ataku i obrony, boisko, forma, mecze bezposrednie, gra dzien po dniu.
   Statystyki waza najwyzej 20-30% (test wstecz: pilka 12 822 mecze), a mniej, gdy brakuje swiezych wynikow (conf).
   Wynik: "data|gospodarz|pkt gosp.|pkt gosci|gosc|D|rozne x2|kartki x2|celne x2", D po dogrywce, statystyki tylko gdy sa. Od najstarszego.
   Liga: old = ile pierwszych wynikow pochodzi z historii, a nie z biezacego zbierania. */
(function (root) {
  const phi=z=>{const t=1/(1+0.2316419*Math.abs(z)),d=0.3989423*Math.exp(-z*z/2),p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p};
  const pois=(l,n)=>{const a=[Math.exp(-l)];for(let k=1;k<=n;k++)a.push(a[k-1]*l/k);return a};
  const parse=r=>{const x=r.split('|');return{d:x[0],h:x[1],hs:+x[2],as:+x[3],a:x[4],ot:x[5]==='D',...(x[11]!=null&&x[11]!==''?{c:[+x[6],+x[7]],k:[+x[8],+x[9]],s:[+x[10],+x[11]]}:{})}};
  /* Sily ataku i obrony, sciagane do sredniej ligi (k = tyle "sztucznych" przecietnych meczow, dobrane testem wstecz) */
  function fit(L,rows){const R=rows||L.results.map((r,i)=>({...parse(r),old:i<(L.old||0)})),T={},nfl=L.sport==='nfl'||L.sport==='nba',k=L.k||{nfl:5,nba:8,nhl:50,football:6}[L.sport],N=R.length;
    /* pilka: 30% gole, 70% strzaly celne przeliczone na gole, bo mowia o sile druzyny wiecej niz same wyniki */
    let H=0,A=0;const Z=R.filter(r=>r.s),cv=Z.length?Z.reduce((s,r)=>s+r.hs+r.as,0)/Z.reduce((s,r)=>s+r.s[0]+r.s[1],0):0;
    for(const r of R){const m=r.ot&&!nfl?Math.min(r.hs,r.as):null;r.x=m??r.hs;r.y=m??r.as;if(r.s&&L.sport==='football'){r.x=.3*r.x+.7*r.s[0]*cv;r.y=.3*r.y+.7*r.s[1]*cv}H+=r.x;A+=r.y;for(const t of[r.h,r.a])T[t]=T[t]||{a:nfl?0:1,d:nfl?0:1}}
    /* malo wynikow: srednie dopelnione typowymi dla dyscypliny */const[d0,d1]=TYP[L.sport],n0=N<100?20:0,mh=(H+d0*n0)/(N+n0),ma=(A+d1*n0)/(N+n0),old=Math.min(L.old||0,N),gp=2*(N-old)/Math.max(18,Object.keys(L.teams||T).length);
    /* zaufanie do statystyk: pilka polowa z historii, reszta rosnie z wlasnymi wynikami */const conf=L.sport==='football'?(old?.5+.5*Math.min(1,gp/8):Math.min(1,gp/8)):Math.min(1,gp/15);
    for(let i=0;i<60;i++){const S={};for(const t in T)S[t]={f:0,ef:0,g:0,eg:0,n:0};
      for(const r of R){const h=T[r.h],a=T[r.a],s=S[r.h],u=S[r.a];s.n++;u.n++;
        if(nfl){s.f+=r.x-mh-a.d;u.g+=r.x-mh-h.a;u.f+=r.y-ma-h.d;s.g+=r.y-ma-a.a}
        else{s.f+=r.x;s.ef+=mh*a.d;u.g+=r.x;u.eg+=mh*h.a;u.f+=r.y;u.ef+=ma*h.d;s.g+=r.y;s.eg+=ma*a.a}}
      const m=(mh+ma)/2;for(const t in T){const s=S[t];T[t]=nfl?{a:s.f/(s.n+k),d:s.g/(s.n+k)}:{a:(s.f+k*m)/(s.ef+k*m),d:(s.g+k*m)/(s.eg+k*m)}}}
    const F={T,mh,ma,R,conf,old};if(L.sport==='football'&&Z.length>=40)for(const[q,kk]of[['c',30],['k',30],['s',20]])F[q]=ratio(Z.map(r=>[r.h,r.a,...r[q]]),kk);
    return F}
  /* rozne, kartki, strzaly celne: ile zdobywa i na ile pozwala kazda druzyna wzgledem sredniej ligi */
  function ratio(D,k){const T={},N=D.length,mh=D.reduce((s,d)=>s+d[2],0)/N,ma=D.reduce((s,d)=>s+d[3],0)/N,K=k*(mh+ma)/2;for(const d of D)T[d[0]]=T[d[1]]={a:1,d:1};
    for(let i=0;i<15;i++){const S={};for(const t in T)S[t]=[K,K,K,K];for(const[h,a,x,y]of D){const p=T[h],q=T[a],s=S[h],u=S[a];s[0]+=x;s[1]+=mh*q.d;u[2]+=x;u[3]+=mh*p.a;u[0]+=y;u[1]+=ma*p.d;s[2]+=y;s[3]+=ma*q.a}for(const t in T)T[t]={a:S[t][0]/S[t][1],d:S[t][2]/S[t][3]}}
    return(h,a)=>{const p=T[h]||{a:1,d:1},q=T[a]||{a:1,d:1};return[mh*p.a*q.d,ma*q.a*p.d]}}
  const PICK={football:['1','2','O','U','1X','X2'],nba:['1','2'],nfl:['1','2'],nhl:['1','2']},MINP={football:.7,nba:.65,nfl:.65,nhl:.65},MINO=1.2;
  const P0={football:{a:1,d:1},nhl:{a:1,d:1},nfl:{a:0,d:0},nba:{a:0,d:0}};
  /* marza: metoda potegowa (1/kurs)^k = 1, dokladniejsza w tescie niz zwykle dzielenie */
  const fair=o=>{const i=o.map(x=>1/x);let a=.5,b=2;for(let k=0;k<50;k++){const m=(a+b)/2;i.reduce((s,x)=>s+x**m,0)>1?a=m:b=m}return i.map(x=>x**a)};
  const inv=p=>{let a=-5,b=5;for(let i=0;i<40;i++){const m=(a+b)/2;phi(m)<p?a=m:b=m}return(a+b)/2};
  const mix=(a,b,w)=>{const v=a.map((x,i)=>x**w*b[i]**(1-w)),s=v.reduce((x,y)=>x+y,0);return v.map(x=>x/s)};
  const TYP={football:[1.5,1.2],nba:[115,113],nfl:[23,21.5],nhl:[3.1,2.9]};
  const WW={football:.7,nba:.7,nfl:.7,nhl:.7},WT={football:.7,nba:.8,nfl:.7,nhl:.8},SDT={nba:19.5,nfl:13.5},SDM={nba:13,nfl:13},SDS={nba:12.5,nfl:10};
  /* siatka wynikow; w NHL remis konczy sie jednym golem wiecej */
  function grid(x,y,f){const n=14,A=pois(x,n),B=pois(y,n);for(let i=0;i<=n;i++)for(let j=0;j<=n;j++)f(i,j,A[i]*B[j])}
  function sums(x,y,L,nh){let w=0,d=0,l=0,o=0,u=0,b=0;grid(x,y,(i,j,q)=>{if(i>j)w+=q;else if(i<j)l+=q;else d+=q;const t=i+j+(nh&&i===j?1:0);if(t>L)o+=q;else if(t<L)u+=q;if(i&&j)b+=q});const s=w+d+l;return{w:w/s,d:d/s,l:l/s,o:o/(o+u),b:b/s}}
  /* gole gospodarza i goscia zgodne z podana szansa na zwyciestwo i na sume */
  function solve(x,y,L,nh,tw,to){let a=Math.log(x),b=Math.log(y);const f=(a,b)=>{const q=sums(Math.exp(a),Math.exp(b),L,nh);return[(nh?q.w/(q.w+q.l):q.w-q.l)-tw,q.o-to]};
    for(let i=0;i<20;i++){const r=f(a,b);if(Math.abs(r[0])+Math.abs(r[1])<1e-5)break;const h=.001,p=f(a+h,b),q=f(a,b+h),A=(p[0]-r[0])/h,B=(q[0]-r[0])/h,C=(p[1]-r[1])/h,D=(q[1]-r[1])/h,d=A*D-B*C;if(!(Math.abs(d)>1e-6))break;const lim=v=>Math.max(-.5,Math.min(.5,v));a-=lim((D*r[0]-B*r[1])/d);b-=lim((A*r[1]-C*r[0])/d);a=Math.max(-3,Math.min(2.2,a));b=Math.max(-3,Math.min(2.2,b))}
    return[Math.exp(a),Math.exp(b)]}
  /* forma: o ile gole z 5 ostatnich meczow roznia sie od oczekiwanych; mecze bezposrednie: bilans z najwyzej 6 */
  const formOf=(F,t)=>{/* tylko biezace wyniki: stara forma nic nie mowi */const l=F.R.slice(F.old).filter(r=>r.h===t||r.a===t).slice(-5);return l.length>2?l.reduce((s,r)=>{const e=F.mh*F.T[r.h].a*F.T[r.a].d-F.ma*F.T[r.a].a*F.T[r.h].d,v=r.hs-r.as-e;return s+(r.h===t?v:-v)},0)/l.length:0};
  const h2hOf=x=>{const l=(x.h2h||[]).slice(0,6);return l.reduce((s,g)=>s+Math.sign(g[2]-g[3]),0)/(l.length+2)};
  const wday=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:'Europe/Warsaw'}).slice(5);
  const tired=(F,t,tip)=>{const r=F.R.filter(r=>r.h===t||r.a===t).at(-1);return!!r&&r.d===wday(Date.parse(tip)-864e5)};
  /* trzy wersje tej samej prognozy: stat (statystyki), odds (kursy), mix (obie razem, ta jest na stronie) */
  function probs(L,F,x){const sp=L.sport,cf=F.conf??1,ww=1-(1-WW[sp])*cf,wt=1-(1-WT[sp])*cf,h=F.T[x.home]||P0[sp],a=F.T[x.away]||P0[sp],ln=x.line||{},od=x.odds||{},has=(...k)=>k.every(q=>od[q]>1),z={},p={},big=sp==='nfl'||sp==='nba',nh=sp==='nhl',tl=ln.total??(big?null:nh?6.5:2.5);
    const b2=big||nh?(sp==='nfl'?0:tired(F,x.home,x.tip)-tired(F,x.away,x.tip)):0,KW=sp==='football'?['1','X','2']:['1','2'],mw=has(...KW)?fair(KW.map(k=>od[k])):null,mo=ln.total!=null&&has('O','U')?fair([od.O,od.U]):null;let q;
    if(big){const X=F.mh+h.a+a.d-(sp==='nba'?.75*b2:0),Y=F.ma+a.a+h.d+(sp==='nba'?.75*b2:0),w1=phi((X-Y)/SDM[sp]);z.stat={p:{1:w1,2:1-w1},x:X,y:Y};
      const T=tl??X+Y,so=phi((X+Y-T)/SDT[sp]);
      if(mw||ln.spread!=null){const M=ln.spread!=null?-ln.spread:SDM[sp]*inv(mw[0]),mu=mo?T+SDT[sp]*inv(mo[0]):T,v=mw||[phi(M/SDM[sp]),1-phi(M/SDM[sp])];z.odds={p:{1:v[0],2:v[1]},x:(mu+M)/2,y:(mu-M)/2};
        const W=ww,g=mix(v,[w1,1-w1],W),tm=tl==null?X+Y:T+SDT[sp]*inv(mo?mix(mo,[so,1-so],wt)[0]:wt*.5+(1-wt)*so),mm=W*M+(1-W)*(X-Y);z.mix={p:{1:g[0],2:g[1]},x:(tm+mm)/2,y:(tm-mm)/2}}else z.mix=z.stat;
      q=z.mix;Object.assign(p,q.p);if(mo){p.O=phi((q.x+q.y-T)/SDT[sp]);p.U=1-p.O}if(ln.spread!=null&&has('SH','SA'))[p.SH,p.SA]=fair([od.SH,od.SA]);
    }else{let X=F.mh*h.a*a.d,Y=F.ma*a.a*h.d;const m=Math.exp(sp==='football'?(.05*(formOf(F,x.home)-formOf(F,x.away)))/2+.2*h2hOf(x):-.025*b2);X=Math.max(.15,X*m);Y=Math.max(.15,Y/m);
      const s=sums(X,Y,tl,nh),win=s=>nh?[s.w/(s.w+s.l),s.l/(s.w+s.l)]:[s.w,s.d,s.l],pack=(v,x,y)=>({p:nh?{1:v[0],2:v[1]}:{1:v[0],X:v[1],2:v[2]},x,y}),sw=win(s),so=[s.o,1-s.o],go=(v,o)=>pack(v,...solve(X,Y,tl,nh,nh?v[0]:v[0]-v[2],o[0]));
      z.stat=pack(sw,X,Y);if(mw||mo){z.odds=go(mw||sw,mo||so);z.mix=go(mw?mix(mw,sw,ww):sw,mo?mix(mo,so,wt):so)}else z.mix=z.stat;
      q=z.mix;Object.assign(p,q.p);const e=sums(q.x,q.y,tl,nh);if(!nh){p['1X']=p[1]+p.X;p.X2=p[2]+p.X;p.B=e.b;p.N=1-e.b}if((tl%1&&cf>=.3)||mo){p.O=e.o;p.U=1-e.o}}
    return{p,z,eh:q.x,ea:q.y,total:tl,spread:ln.spread,b2,ww,wt,conf:cf,ex:F.c?{c:F.c(x.home,x.away),k:F.k(x.home,x.away),s:F.s(x.home,x.away)}:null,form:big||nh?null:[formOf(F,x.home),formOf(F,x.away)]}}
  /* P(suma > linia) przy wariancji wiekszej od sredniej (rozklad ujemny dwumianowy) */
  const PH={c:1.3,k:1.2,s:1.2};
  const nb=(mu,ph,L)=>{const r=mu/(ph-1),p=1/ph;let q=p**r,s=0,e=0;for(let i=0;i<=L;i++){if(i===L)e=q;else s+=q;q*=(r+i)/(i+1)*(1-p)}return(1-s-e)/(1-e)};
  /* Dowolny typ: q={t:'1'|'X'|'2'|'1X'|'X2'|'B'|'N'} albo {t:'g'|'c'|'k'|'s', s:'t'|'h'|'a', d:'o'|'u', l:linia}. v = mix, stat, odds. Brak danych = null */
  function bet(m,q,v='mix'){const Z=m.z[v],sp=m.sport,nh=sp==='nhl',big=sp==='nba'||sp==='nfl';if('ckst'.includes(q.t)&&q.t!=='t'){const e=m.ex?.[q.t];if(!e||v==='odds')return null;const mu=q.s==='h'?e[0]:q.s==='a'?e[1]:e[0]+e[1],o=nb(mu,PH[q.t],q.l);return q.d==='o'?o:1-o}
    if(!Z)return null;if(q.t==='1X'||q.t==='X2')return Z.p.X==null?null:Z.p[q.t==='1X'?1:2]+Z.p.X;if(q.t==='B'||q.t==='N'){if(big)return null;const b=sums(Z.x,Z.y,2.5).b;return q.t==='B'?b:1-b}
    if(q.t!=='g')return Z.p[q.t]??null;let o=0,u=0;
    if(big){const mu=q.s==='h'?Z.x:q.s==='a'?Z.y:Z.x+Z.y;o=phi((mu-q.l)/(q.s==='t'?SDT:SDS)[sp]);u=1-o}
    else{const w=Z.x/(Z.x+Z.y);grid(Z.x,Z.y,(i,j,r)=>{const add=(t,r)=>{if(t>q.l)o+=r;else if(t<q.l)u+=r},e=nh&&i===j;if(q.s==='t')add(i+j+(e?1:0),r);else{const t=q.s==='h'?i:j;if(e){const k=q.s==='h'?w:1-w;add(t+1,r*k);add(t,r*(1-k))}else add(t,r)}})}
    return(q.d==='o'?o:u)/(o+u)}
  /* wartosc typu w dawnym meczu g druzyny: true, false albo null, gdy brak danych. own = druzyna, ktorej dotyczy typ */
  function hit(g,q,own){const v=q.t==='g'?[g.f,g.g]:g[q.t];if(q.t==='B'||q.t==='N')return(g.f>0&&g.g>0)===(q.t==='B');if(q.t==='X')return g.w==='R';if(!('gcks'.includes(q.t)))return null;if(!v)return null;const x=q.s==='t'?v[0]+v[1]:own?v[0]:v[1];return q.d==='o'?x>q.l:x<q.l}
  const UN={g:m=>m.unit==='pkt'?'punktów':'gola',c:()=>'rzutu rożnego',k:()=>'kartki',s:()=>'strzału celnego'};
  function betLabel(m,q){const t={1:'wygra '+m.hn,2:'wygra '+m.an,X:'remis','1X':m.hn+' nie przegra',X2:m.an+' nie przegra',B:'obie strzelą',N:'nie obie strzelą'}[q.t];if(t)return t;return(q.s==='t'?'':(q.s==='h'?m.hn:m.an)+': ')+(q.d==='o'?'powyżej ':'poniżej ')+num(q.l)+' '+UN[q.t](m)}
  const last=(R,t,n)=>R.filter(r=>r.h===t||r.a===t).slice(-n).map(r=>{const H=r.h===t,f=H?r.hs:r.as,g=H?r.as:r.hs;return{d:r.d,old:r.old,o:H?r.a:r.h,home:H,f,g,t:r.hs+r.as,w:f>g?'W':f<g?'P':'R',ot:r.ot,...(r.c?{c:H?r.c:[r.c[1],r.c[0]],k:H?r.k:[r.k[1],r.k[0]],s:H?r.s:[r.s[1],r.s[0]]}:{})}});
  const num=(v,d=1)=>v==null?'':v.toFixed(d).replace('.',',');
  const label=(k,m)=>({'1':'wygra '+m.hn,'2':'wygra '+m.an,X:'remis','1X':m.hn+' nie przegra',X2:m.an+' nie przegra',O:'powyżej '+num(m.total)+' '+m.unit,U:'poniżej '+num(m.total)+' '+m.unit,B:'obie strzelą',N:'nie obie strzelą',SH:m.hn+' '+hc(m.spread),SA:m.an+' '+hc(-m.spread)})[k];
  const hc=v=>(v>0?'+':v<0?'−':'')+(v==null?'':num(Math.abs(v)));
  const grade=v=>{const p=Math.round(v*100);return p>=80?'A':p>=75?'B':p>=65?'C':'D'};
  /* Pilka: z kazdej grupy (wygrana, nie przegra, gole, BTTS, gole druzyny, rozne, kartki) typ, ktorego szansa najbardziej przewyzsza srednia ligi.
     Sama najwyzsza szansa prawie zawsze wskazywala "nie przegra", bo ten typ wchodzi czesto w kazdym meczu. */
  const LO=.62,HI=.82,QS=[];for(const d of['o','u']){for(const l of[1.5,2.5,3.5])QS.push(['G',{t:'g',s:'t',d,l}]);for(const s of['h','a']){for(const l of[.5,1.5,2.5])QS.push(['T',{t:'g',s,d,l}]);for(const l of[3.5,4.5,5.5])QS.push(['C',{t:'c',s,d,l}])}for(const l of[8.5,9.5,10.5])QS.push(['C',{t:'c',s:'t',d,l}]);for(const l of[2.5,3.5,4.5,5.5])QS.push(['K',{t:'k',s:'t',d,l}])}
  const CAT={1:'W',2:'W','1X':'D',X2:'D',B:'B',N:'B',O:'G',U:'G'},qk=q=>[q.t,q.s,q.d,q.l].join('_');
  const won=(r,q)=>{const h=r.hs,a=r.as;if(q.t==='1')return h>a;if(q.t==='2')return h<a;if(q.t==='1X')return h>=a;if(q.t==='X2')return h<=a;if(q.t==='B')return h>0&&a>0;if(q.t==='N')return!(h>0&&a>0);const v=q.t==='g'?[h,a]:r[q.t];if(!v)return null;const x=q.s==='h'?v[0]:q.s==='a'?v[1]:v[0]+v[1];return q.d==='o'?x>q.l:x<q.l};
  function baseOf(F,q){const k=q.d?qk(q):q.t;F.bs=F.bs||{};if(F.bs[k]==null){let n=0,s=0;for(const r of F.R){const w=won(r,q);if(w!=null){n++;s+=w}}F.bs[k]=(s+10*.5)/(n+10)}return F.bs[k]}
  function cands(m,F,eff){const best={},add=(c,o,q)=>{if(!(o.p>=LO&&o.p<=HI)||(eff(o)&&eff(o)<MINO))return;o.cat=c;o.base=baseOf(F,q);o.lift=o.p-o.base;if(o.lift>0&&(!best[c]||o.lift>best[c].lift))best[c]=o};
    for(const o of m.mk){const c=CAT[o.k];if(c)add(c,o,o.k==='O'||o.k==='U'?{t:'g',s:'t',d:o.k.toLowerCase(),l:m.total}:{t:o.k})}
    for(const[c,q]of QS){if(q.t!=='g'&&!m.ex||(q.t==='g'&&q.s==='t'&&q.l===m.total))continue;const p=bet(m,q);if(p!=null)add(c,{k:qk(q),q,p,min:1/p,odds:null,edge:null,label:betLabel(m,q),grade:grade(p)},q)}
    return Object.values(best).sort((a,b)=>b.lift-a.lift)}
  /* Pelna karta meczu */
  function match(L,F,x){const R=F.R,q=probs(L,F,{...x,line:{...(x.line||{})}}),m={x,key:L.key,sport:L.sport,league:L.name,hn:L.teams[x.home]||x.home,an:L.teams[x.away]||x.away,unit:{nfl:'pkt',nba:'pkt'}[L.sport]||'gola',...q};
    m.H=last(R,x.home,10);m.A=last(R,x.away,10);for(const g of[...m.H,...m.A])g.n=L.teams[g.o]||g.o;const od=x.odds||{};m.inj=[L.inj?.[x.home]||[],L.inj?.[x.away]||[]];m.h2h=x.h2h||(L.sport==='football'?[]:R.filter(r=>(r.h===x.home&&r.a===x.away)||(r.h===x.away&&r.a===x.home)).reverse().map(r=>r.h===x.home?[r.d,1,r.hs,r.as]:[r.d,0,r.as,r.hs]));
    m.mk=Object.keys(q.p).map(k=>{const p=q.p[k],o=od[k]||null;return{k,p,min:1/p,odds:o,edge:o?p*o-1:null,label:label(k,m),grade:grade(p)}});
    /* podwojna szansa: kurs wyliczony z dwoch pojedynczych, nie znaleziony u bukmachera */
    const dc=(a,b)=>od[a]&&od[b]?1/(1/od[a]+1/od[b]):null,eff=o=>o.k==='1X'?dc('1','X'):o.k==='X2'?dc('X','2'):o.odds;
    if(L.sport==='football'){m.cand=cands(m,F,eff);/* bez kursow typ zawyzal szanse (test: 72% zapowiadane, 69% trafione), wiec polecamy tylko z kursami */m.pick=od['1']>1?m.cand[0]||null:null;for(const c of m.cand)if(!m.mk.includes(c))m.mk.push(c)}
    else m.pick=m.mk.filter(o=>PICK[L.sport].includes(o.k)&&o.p>=MINP[L.sport]&&eff(o)>=MINO).sort((a,b)=>b.p-a.p)[0]||null;
    if(m.pick)m.why=why(m,m.pick.k);return m}
  function why(m,k){const O=m.pick;if(O.q||CAT[k]==='B'){const q=O.q||{t:k},c=(l,h)=>{const v=l.map(g=>hit(g,q,q.s==='t'||(q.s==='h')===h)).filter(x=>x!=null);return v.filter(Boolean).length+' z '+v.length};return`W ostatnich znanych meczach wchodziło: ${m.hn} ${c(m.H,true)}, ${m.an} ${c(m.A,false)}. W całej lidze wchodzi w ${Math.round(O.base*100)}% meczów, tu szansa to ${Math.round(O.p*100)}%.`}
    const H=m.H,A=m.A,c=(l,f)=>l.filter(f).length,av=(l,f)=>l.length?num(l.reduce((s,g)=>s+f(g),0)/l.length):'–',T=m.total,u=m.unit,W=l=>c(l,g=>g.w==='W')+' z '+l.length;
    if(k==='1X'||k==='X2'){const t=k==='1X'?[m.hn,H]:[m.an,A];return`${t[0]} bez porażki w ${c(t[1],g=>g.w!=='P')} z ${t[1].length} ostatnich meczów.`}
    if(!H.length&&!A.length)return'Szansa z kursów, bo bot dopiero zbiera wyniki tej ligi.';if(k==='1'||k==='2')return`Wygrane w ostatnich znanych meczach: ${m.hn} ${W(H)}, ${m.an} ${W(A)}. Średnio ${m.hn} ${av(H,g=>g.f)}:${av(H,g=>g.g)}, ${m.an} ${av(A,g=>g.f)}:${av(A,g=>g.g)}.`;
    if(k==='O'||k==='U'){const f=g=>k==='O'?g.t>T:g.t<T,s=(k==='O'?'powyżej ':'poniżej ')+num(T);return`Mecze ${s} ${u}: ${m.hn} ${c(H,f)} z ${H.length}, ${m.an} ${c(A,f)} z ${A.length}. Prognoza modelu: ${num(m.eh+m.ea+(m.sport==='nhl'?.2:0))}.`}
    if(k==='B'||k==='N'){const f=g=>(g.f>0&&g.g>0)===(k==='B');return`${k==='B'?'Obie strzeliły':'Nie obie strzeliły'}: ${m.hn} ${c(H,f)} z ${H.length}, ${m.an} ${c(A,f)} z ${A.length}.`}
    return`Prognoza modelu z linią rynku: ${m.hn} ${num(m.eh)}, ${m.an} ${num(m.ea)} pkt.`}
  /* later = mecze za 2-10 dni, tylko do wyszukiwarki */
  const FC=new WeakMap();
  function all(S,later){const o=[];for(const L of S.leagues){const X=(later?L.later:L.fixtures)||[];if(!X.length)continue;let F=FC.get(L);if(!F)FC.set(L,F=fit(L));/* bez kursow i bez statystyk nie ma z czego liczyc */for(const x of X)if(F.conf>=.3||x.odds?.['1']>1)o.push(match(L,F,x))}return o}
  /* najlepsze typy; w pilce najwyzej 1/3 z jednej grupy, zeby nie powtarzac ciagle tego samego */
  const top=(M,n)=>{const S=M.filter(m=>m.pick).sort((a,b)=>b.pick.p-a.pick.p),c={},o=[];for(const m of S){const k=m.pick.cat;if(o.length<n&&(!k||(c[k]||0)<Math.ceil(n/3))){c[k]=(c[k]||0)+1;o.push(m)}}return o};
  /* mniej oczywiste typy: gole druzyny, BTTS, rozne i kartki, najwyzej 2 z grupy i 1 z meczu */
  function side(M,n){const c={},u=new Set(),o=[];for(const z of M.flatMap(m=>(m.cand||[]).filter(p=>'TBCK'.includes(p.cat)&&p!==m.pick).map(p=>({m,p}))).sort((a,b)=>b.p.lift-a.p.lift)){if(o.length>=n||u.has(z.m)||(c[z.p.cat]||0)>=2)continue;c[z.p.cat]=(c[z.p.cat]||0)+1;u.add(z.m);o.push(z)}return o}
  const api={side,won,bet,hit,betLabel,fair,parse,fit,probs,match,all,top,hc};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Teams=api;
})(typeof window!=='undefined'?window:globalThis);
