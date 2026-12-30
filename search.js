/* Wyszukiwarka: "arsenal over 2,5 goli", "chelsea wygra", "btts", "nba powyzej 220". Strona: window.Search. */
(function (root) {
  const T=typeof module!=='undefined'&&module.exports?require('./teams.js'):root.Teams;
  const norm=s=>String(s).toLowerCase().replace(/ł/g,'l').replace(/ø/g,'o').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  /* polskie i skrocone nazwy druzyn */
  const AL={barca:'barcelona',monachium:'munich',juve:'juventus',spurs:'tottenham san antonio',psg:'paris',wilki:'wolves',atletico:'atletico atleti',united:'united utd',utd:'utd united',manchester:'manchester man',man:'man manchester',lizbona:'sporting',mediolan:'milan',rzym:'roma',neapol:'napoli',marsylia:'marseille',lipsk:'leipzig',sevilla:'sevilla sevilla',sixers:'76ers',jankesi:'yankees',gladbach:'monchengladbach',bvb:'dortmund',madryt:'madrid',kolonia:'koln',brema:'bremen',turyn:'torino',walencja:'valencia',nicea:'nice',genua:'genoa',bolonia:'bologna',stuttgard:'stuttgart'};
  const SKIP=new Set(['fc','cf','sc','ac','afc','the','de','vs','v','kontra','z','i','w','na','mecz','meczu','mecze','typ','typy','ze','do','a','czy','ile','jaka','szansa','szanse','bedzie','padnie','lub','albo','procent','to','on','target','or','and','game','match']);
  const TYPE=[['c',/^(corner\w*|rozn\w*|rog\w*)$/],['k',/^(kart\w*|card\w*|zolt\w*|yellow\w*|booking\w*)$/],['s',/^(celn\w*|strzal\w*|shot\w*|sot)$/],['g',/^(gol\w*|goal\w*|bram\w*|pkt|punkt\w*|point\w*)$/]];
  const lev1=(a,b)=>{if(Math.abs(a.length-b.length)>1)return false;let i=0;while(i<a.length&&a[i]===b[i])i++;let p=a.length-1,q=b.length-1;while(p>=i&&q>=i&&a[p]===b[q]){p--;q--}return p-i<1&&q-i<1};
  /* 3 = cale slowo, 2 = poczatek, 1 = literowka */
  const like=(t,W)=>{let s=0;for(const w of W){if(w===t)return 3;if(t.length>=3&&w.startsWith(t))s=Math.max(s,2);else if(t.length>=5&&w.length>=5&&lev1(t,w))s=Math.max(s,1);else if(w.length>=5&&t.length>w.length&&t.startsWith(w.slice(0,-1)))s=Math.max(s,1)}return s};
  const wordsOf=(...n)=>[...new Set(n.flatMap(x=>norm(x).split(/[^a-z0-9]+/)).filter(w=>w&&!SKIP.has(w)))];
  function parse(text){let s=' '+norm(text).replace(/(\d),(\d)/g,'$1.$2').replace(/\bbtts\b/g,' btts ')+' ',q={},m;const cut=r=>{m=s.match(r);if(m)s=s.replace(r,' ');return m};
    if(cut(/ (btts|obie(?: druzyny)? strzela\w*|gole? obu(?: druzyn)?|both teams(?: to)? score) /)){q.t='B';if(cut(/ (nie|no) /))q.t='N'}
    const D=cut(/ (over|powyzej|ponad|wiecej niz|under|ponizej|mniej niz)\s*(\d{1,3}(?:\.\d+)?)?(?= )/)||cut(/ ([ou+])\s?(\d{1,3}(?:\.\d+)?)(?= )/);
    if(D){q.d=/^(u|under|poni|mniej)/.test(D[1])?'u':'o';if(D[2])q.l=+D[2]}
    if(!q.t&&!D){if(cut(/ (1x|x2) /))q.t=m[1].toUpperCase();else if(cut(/ (nie przegra|(win )?or draw|double chance|dc) /))q.t='DC';else if(cut(/ (remis\w*|draw|x) /))q.t='X'}
    let tk=s.split(/[^a-z0-9.]+/).filter(Boolean),win=-1,team=false;const out=[];
    for(const w of tk){const y=TYPE.find(z=>z[1].test(w));if(/^(strzel\w*|scores?)$/.test(w)){team=true;if(!q.t&&q.d)q.t='g';continue}if(y){if(!q.t||(q.t==='g'&&y[0]!=='g'))q.t=y[0];continue}if(/^(win|wins|wygra\w*|zwyci\w*|pokona)$/.test(w)){if(!q.t)q.t='W';win=out.length;continue}
      if(/^\d{1,3}(\.\d+)?$/.test(w)){if(q.l==null&&('gcks'.includes(q.t||'-')||q.d||w.includes('.'))){q.l=+w;q.d=q.d||'o'}else if(!q.t&&(w==='1'||w==='2')&&!q.d)q.t=w;continue}
      if(!SKIP.has(w))out.push(w.replace(/\./g,''))}
    if(q.d&&!q.t)q.t='g';if(q.l!=null&&!q.t)q.t='g';
    /* "over 2" to wiecej niz 2, czyli 2,5; "under 3" to mniej niz 3, czyli 2,5 */
    if(q.l!=null&&q.l%1===0)q.l+=q.d==='u'?-.5:.5;if(q.l<.5)q.l=.5;
    return{q,tk:out.filter(Boolean),win,team}}
  const LINE={t:{g:2.5,c:9.5,k:3.5,s:8.5},h:{g:1.5,c:4.5,k:1.5,s:4.5}};
  const line=(m,t,s)=>{if(t!=='g'||m.sport==='football')return LINE[s==='t'?'t':'h'][t];const v=s==='h'?m.eh:s==='a'?m.ea:m.total??m.eh+m.ea;return Math.floor(v)+.5};
  const types=m=>m.sport==='football'?['1','X','2','1X','X2','g','B','N',...(m.ex?['c','k','s']:[])]:m.sport==='nhl'?['1','2','g','B','N']:['1','2','g'];
  /* uzupelnia brakujace czesci typu dla danego meczu; null = tego typu nie ma w tej dyscyplinie */
  function full(m,q,side){if(!q.t&&m.pick?.q)return{...m.pick.q};let t=q.t||(m.pick?(m.pick.k==='O'||m.pick.k==='U'?'g':m.pick.k):m.z.mix.p[1]>=m.z.mix.p[2]?'1':'2');if(t==='W')t=side==='a'?'2':side==='h'?'1':m.z.mix.p[1]>=m.z.mix.p[2]?'1':'2';if(t==='DC')t=side==='a'?'X2':side==='h'?'1X':m.z.mix.p[1]>=m.z.mix.p[2]?'1X':'X2';if(!types(m).includes(t))return null;if(!'gcks'.includes(t))return{t};const s=q.s||'t';return{t,s,d:q.d||(m.pick?.k==='U'&&!q.t?'u':'o'),l:q.l??line(m,t,s)}}
  /* wynik: {q, hits:[{m,q,p}], none} */
  function find(text,M){const P=parse(text),W=M.map(m=>({m,h:wordsOf(m.hn,m.x.full?.[0]||'',m.x.home),a:wordsOf(m.an,m.x.full?.[1]||'',m.x.away),l:wordsOf(m.league,m.sport==='football'?'pilka nozna football':m.sport)}));let tk=P.tk,L=W;
    /* nazwy lig zawezaja liste, o ile slowo nie pasuje lepiej do druzyny */
    const lg=tk.filter(t=>W.some(w=>w.l.includes(t))&&!W.some(w=>w.h.includes(t)||w.a.includes(t)));if(lg.length){L=W.filter(w=>lg.every(t=>w.l.includes(t)));tk=tk.filter(t=>!lg.includes(t))}
    let R;if(tk.length){R=L.map(w=>{let s=0,n=0,nh=0,na=0;const sd=[];tk.forEach((t,i)=>{const e=(AL[t]||t).split(' '),h=Math.max(...e.map(x=>like(x,w.h))),a=Math.max(...e.map(x=>like(x,w.a)));if(h||a){n++;if(h)nh++;if(a)na++;s+=Math.max(h,a);sd.push([i,h>=a?'h':'a',h===a])}});/* slowa pasujace do jednej druzyny ("man utd") sa wazniejsze niz rozrzucone po obu */return{w,s:s+10*Math.max(nh,na),n,sd}}).filter(r=>r.n);const mx=Math.max(0,...R.map(r=>r.n)),ms=Math.max(0,...R.filter(r=>r.n===mx).map(r=>r.s));R=R.filter(r=>r.n===mx&&r.s>=ms-(ms>13?1:0));if(!R.length||(mx<tk.length/2))return{...P,hits:[]}}
    else{/* sam rodzaj typu: bez nazwy ligi szukamy w pilce, a suma powyzej 60 to punkty */if(!lg.length&&P.q.t)L=L.filter(w=>P.q.t==='g'&&P.q.l>60?w.m.total>60:P.q.t==='W'||w.m.sport==='football');R=P.q.t||lg.length?L.map(w=>({w,s:0,n:0,sd:[]})):[]}
    const hits=R.map(r=>{const c=r.sd.filter(x=>!x[2]).sort((x,y)=>P.win>=0?Math.abs(x[0]+.5-P.win)-Math.abs(y[0]+.5-P.win):x[0]-y[0])[0],q=full(r.w.m,P.team&&c?{...P.q,s:c[1]}:P.q,c?.[1]);return{m:r.w.m,q,p:q&&T.bet(r.w.m,q),s:r.s}}).filter(r=>r.p!=null);
    hits.sort(tk.length?(a,b)=>b.s-a.s||(a.m.x.tip<b.m.x.tip?-1:1):(a,b)=>b.p-a.p);return{...P,byType:!tk.length,hits,none:R.length&&!hits.length?'type':null}}
  const api={parse,find,full,types,line,norm};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Search=api;
})(typeof window!=='undefined'?window:globalThis);
