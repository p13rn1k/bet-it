/* Test serwera bez internetu: node site/test.js */
const{st,sub,handle,sign}=require('./mock.js'),assert=require('assert'),O='https://site.test';
globalThis.fetch=async(u,o={})=>{const h={};for(const[k,v]of new Headers(o.headers))h[k]=v;const[s,j]=handle(o.method||'GET',u,h,o.body==null?'':String(o.body));return new Response(j==null||s===204?null:JSON.stringify(j),{status:s})};
const kv={},env={SUPABASE_URL:'http://sb',SUPABASE_ANON_KEY:'anon',SUPABASE_SERVICE_KEY:'service',STRIPE_API:'http://st',STRIPE_KEY:'sk_test_x',STRIPE_PRICE:'price_x',STRIPE_WEBHOOK_SECRET:'whsec_x',INGEST_KEY:'ing',PRICE_LABEL:'$7.99',BLOCKED_COUNTRIES:'XX, YY',DATA:{get:async k=>kv[k]??null,put:async(k,v)=>{kv[k]=v}},ASSETS:{fetch:async r=>new Response('ASSET '+new URL(r.url).pathname)}};
let n=0;const ok=(c,m)=>{n++;assert(c,m)};
(async()=>{const W=(await import('./worker.js')).default;console.error=()=>{};
const cli=()=>{const jar={};const f=async(m,p,b,h={})=>{const r=await W.fetch(new Request(O+p,{method:m,headers:{cookie:Object.entries(jar).map(x=>x.join('=')).join('; '),...(m!=='GET'?{origin:O}:{}),...h},body:b==null?undefined:typeof b==='string'?b:JSON.stringify(b)}),env);for(const c of r.headers.getSetCookie()){const[k,v]=c.split(';')[0].split('=');ok(/HttpOnly; Secure; SameSite=Lax/.test(c),'flagi ciasteczka');if(v)jar[k]=v;else delete jar[k]}f.last=r;const t=await r.text();try{return{s:r.status,j:JSON.parse(t),t,loc:r.headers.get('location')}}catch(e){return{s:r.status,t,loc:r.headers.get('location')}}};f.jar=jar;return f};
const join=async email=>{const c=cli(),[,g]=handle('POST','/auth/v1/signup',{},JSON.stringify({email,password:'haslo123'}));ok((await c('POST','/api/session',g)).s===200,'sesja');c.id=g.user.id;return c};
const hook=async(e,sig)=>{const raw=JSON.stringify(e);return W.fetch(new Request(O+'/api/webhook',{method:'POST',body:raw,headers:{'stripe-signature':sig===undefined?sign(raw):sig}}),env)};
const F=['sports.json','players.json','history.json','odds.json'],anon=cli();
/* dane od bota */
ok((await anon('PUT','/api/ingest/sports.json','{"a":1}')).s===401,'ingest bez klucza');ok((await anon('PUT','/api/ingest/sports.json','{"a":1}',{authorization:'Bearer zly'})).s===401,'ingest zly klucz');ok((await anon('PUT','/api/ingest/zle.json','{}',{authorization:'Bearer ing'})).s===404,'ingest inny plik');ok((await anon('PUT','/api/ingest/sports.json','<html>',{authorization:'Bearer ing'})).s===400,'ingest nie json');
for(const f of[...F,'free.json'])ok((await anon('PUT','/api/ingest/'+f,JSON.stringify({tajne:f}),{authorization:'Bearer ing'})).s===200,'ingest '+f);
{const k=env.INGEST_KEY;env.INGEST_KEY=undefined;ok((await anon('PUT','/api/ingest/sports.json','{}',{authorization:'Bearer undefined'})).s===401,'brak ustawionego klucza');env.INGEST_KEY=k}
/* blokada */
const a=await join('a@x.io'),b=await join('b@x.io');
for(const f of F){ok((await anon('GET','/app/'+f)).s===401,'gosc '+f);const r=await a('GET','/app/'+f);ok(r.s===402&&!r.t.includes('tajne'),'darmowy '+f)}
for(const p of['/app/','/app/index.html','/app'])ok([302].includes((await a('GET',p)).s),'strona '+p);
for(const p of['/app/%73ports.json','/app//sports.json','/app/./sports.json','/app/sports.json/','/app/SPORTS.json','/app/sports.json?x=1','/api/../app/sports.json','/sports.json','/free.json','/api/ingest/sports.json'])ok(!(await a('GET',p)).t.includes('tajne'),'obejscie '+p);
ok((await anon('GET','/api/free')).t.includes('free.json'),'darmowe typy dla goscia');
ok((await anon('GET','/api/__proto__')).s===404&&(await anon('GET','/api/constructor')).s===404,'dziwne sciezki');
/* platnosc */
ok((await anon('POST','/api/checkout',{})).s===401,'checkout gosc');ok((await a('POST','/api/checkout',{})).j.url.includes(a.id),'checkout');ok(st.calls.at(-1).includes('subscription_data%5Bmetadata%5D%5Buser_id%5D='+a.id),'user w metadanych');
ok((await a('POST','/api/checkout',{},{origin:'https://zly.test'})).s===403,'obca strona');ok((await a('POST','/api/portal',{})).s===404,'portal bez subskrypcji');
const s=sub(a.id),ev=(t,o)=>({type:t,data:{object:o}});
for(const bad of['',null,'t=1,v1=00',sign(JSON.stringify(ev('customer.subscription.created',s)),Math.floor(Date.now()/1e3)-900),sign(JSON.stringify(ev('customer.subscription.created',s)),undefined,'inny')])ok((await hook(ev('customer.subscription.created',s),bad??'')).status===400,'zly podpis');
{const k=env.STRIPE_WEBHOOK_SECRET,e=ev('customer.subscription.created',{id:'x'}),why=async(v,sig)=>{env.STRIPE_WEBHOOK_SECRET=v;const r=await hook(e,sig);return r.status+' '+(await r.json()).error};
ok(/^400.*not set/.test(await why('')),'brak sekretu');ok(/^400.*not set/.test(await why(undefined)),'brak sekretu 2');ok(/^400.*whsec_/.test(await why('we_123')),'zly rodzaj klucza');ok(/^400.*does not match/.test(await why('whsec_inny')),'inny sekret');ok(/^400 Missing/.test(await why(k,'')),'brak podpisu');ok(/^400.*old/.test(await why(k,sign(JSON.stringify(e),1))),'stary podpis');
env.STRIPE_WEBHOOK_SECRET=' '+k+'\n';ok((await hook({type:'inne',data:{object:{}}})).status===200,'spacje przy kluczu');env.STRIPE_WEBHOOK_SECRET=k}
ok((await a('GET','/app/sports.json')).s===402,'zly podpis nic nie dal');
ok((await hook(ev('checkout.session.completed',{subscription:s.id}))).status===200,'webhook');ok((await a('GET','/app/sports.json')).t.includes('tajne'),'dostep po platnosci');ok((await a('GET','/app/')).s===200,'aplikacja');ok((await b('GET','/app/sports.json')).s===402,'drugi uzytkownik bez dostepu');
await a('GET','/app/sports.json');ok(a.last.headers.get('cache-control')==='private, no-store','bez pamieci podrecznej');ok((await a('POST','/api/checkout',{})).s===409,'druga subskrypcja');ok((await a('POST','/api/portal',{})).j.url.includes(s.customer),'portal');
let me=(await a('GET','/api/me')).j;ok(me.pro&&me.sub.until&&!me.sub.ending,'me');
s.cancel_at_period_end=true;await hook(ev('customer.subscription.updated',s));me=(await a('GET','/api/me')).j;ok(me.pro&&me.sub.ending,'wypowiedziana dziala do konca okresu');
/* stare zdarzenie "active" po anulowaniu: liczy sie stan w Stripe */
const oldEv=ev('customer.subscription.updated',{...s,status:'active'});s.status='canceled';await hook(ev('customer.subscription.deleted',s));await hook(oldEv);ok((await a('GET','/app/sports.json')).s===402,'po koncu brak dostepu');
const s2=sub(a.id);await hook(ev('customer.subscription.created',s2));await hook(ev('customer.subscription.deleted',s));ok((await a('GET','/api/me')).j.pro,'stara subskrypcja nie kasuje nowej');
s2.status='past_due';await hook(ev('customer.subscription.updated',s2));ok((await a('GET','/app/sports.json')).s===402&&(await a('POST','/api/checkout',{})).s===409,'nieudana platnosc');s2.status='active';await hook(ev('customer.subscription.updated',s2));
st.subs[b.id]={user_id:b.id,customer_id:'cus_gone',status:'canceled'};ok((await b('POST','/api/checkout',{})).s===200,'nieistniejacy klient Stripe');
/* potwierdzenie po powrocie z platnosci, bez webhooka */
{const c=await join('c@x.io'),x=sub(c.id);st.sess.cs_test_ok={status:'complete',client_reference_id:c.id,subscription:x.id};st.sess.cs_test_open={status:'open',client_reference_id:c.id,subscription:null};
ok((await anon('POST','/api/confirm',{id:'cs_test_ok'})).s===401,'confirm gosc');ok((await b('POST','/api/confirm',{id:'cs_test_ok'})).s===403&&(await b('GET','/app/sports.json')).s===402,'cudza platnosc');
ok((await c('POST','/api/confirm',{id:'cs_test_open'})).j.pro===false&&(await c('GET','/app/sports.json')).s===402,'nieoplacona');ok((await c('POST','/api/confirm',{id:'../subscriptions/x'})).s===400,'zly identyfikator');
ok((await c('POST','/api/confirm',{id:'cs_test_ok'})).j.pro===true&&(await c('GET','/app/sports.json')).s===200,'dostep od razu');x.status='canceled';ok((await c('POST','/api/confirm',{id:'cs_test_ok'})).j.pro===false,'stary adres po anulowaniu')}
{const r=await hook(ev('customer.subscription.updated',{id:'sub_brak'}));ok(r.status===500&&(await r.text()).includes('resource_missing'),'powod bledu dla Stripe')}
/* Managed Payments i Stripe Tax: nowy i powracajacy klient */
st.subs[b.id].customer_id='cus_stary';const last=()=>decodeURIComponent(st.calls.at(-1));
for(const[m,t,yes,no]of[['on','off','managed_payments[enabled]=true','automatic_tax'],['on','on','managed_payments[enabled]=true','automatic_tax'],['off','on','automatic_tax[enabled]=true','managed_payments'],['off','off','mode=subscription','managed_payments']]){env.STRIPE_MANAGED=m;env.STRIPE_TAX=t;ok((await b('POST','/api/checkout',{})).s===200&&last().includes(yes)&&!last().includes(no)&&last().includes('customer=cus_stary'),'platnosc '+m+t)}
env.STRIPE_MANAGED='on';delete st.subs[b.id];ok((await b('POST','/api/checkout',{})).s===200&&last().includes('managed_payments[enabled]=true')&&last().includes('customer_email=b@x.io'),'managed, nowy klient');
/* sesja */
delete a.jar.at;ok((await a('GET','/app/sports.json')).s===200&&a.jar.at,'odswiezenie sesji');a.jar.at='zly';a.jar.rt='zly';ok((await a('GET','/app/sports.json')).s===401&&!a.jar.rt,'zla sesja');
{const[,g]=handle('POST','/auth/v1/token?grant_type=password',{},JSON.stringify({email:'a@x.io',password:'haslo123'}));await a('POST','/api/session',g);st.down=true;const r=await a('GET','/app/sports.json');ok(r.s===503&&a.jar.rt,'awaria nie wylogowuje');st.down=false}
/* kupony */
ok((await anon('PUT','/api/slips',[])).s===401,'kupony gosc');ok((await a('GET','/api/slips')).j.slips===null,'brak kuponow');await a('PUT','/api/slips',[{id:1}]);ok((await a('GET','/api/slips')).j.slips.length===1&&(await b('GET','/api/slips')).j.slips===null,'kupony osobno');ok((await a('PUT','/api/slips',{x:1})).s===400&&(await a('PUT','/api/slips','{')).s===400&&(await a('PUT','/api/slips','['+'1,'.repeat(6e5)+'1]')).s===413,'zle kupony');
/* kraje */
ok((await a('GET','/app/sports.json',null,{'cf-ipcountry':'YY'})).s===451&&(await b('POST','/api/checkout',{},{'cf-ipcountry':'XX'})).s===451&&(await b('POST','/api/checkout',{},{'cf-ipcountry':'PL'})).s===200,'kraje');ok((await a('POST','/api/portal',{},{'cf-ipcountry':'XX'})).s===200,'anulowac mozna wszedzie');
/* usuniecie konta */
ok((await a('POST','/api/delete',{confirm:'inny'})).s===400,'potwierdzenie');ok((await a('POST','/api/delete',{confirm:'a@x.io'})).s===200&&s2.status==='canceled'&&!st.users.some(x=>x.id===a.id)&&!a.jar.at,'usuniecie');ok((await hook(ev('customer.subscription.deleted',s2))).status===200,'webhook po usunieciu konta');
await b('POST','/api/logout',{});ok(!b.jar.at&&(await b('GET','/api/me')).j.user===null,'wylogowanie');
/* baza wynikow: dostep tylko z kluczem */
{const A={authorization:'Bearer ing'},p='/api/ingest/results.json';ok((await anon('GET',p,null,A)).s===404,'baza pusta');ok((await anon('PUT',p,'{"L":{"nba":{}}}')).s===401,'baza zapis bez klucza');ok((await anon('PUT',p,'{"L":{"nba":{}}}',A)).s===200,'baza zapis');ok((await anon('GET',p,null,A)).j.L.nba,'baza odczyt');
 ok((await anon('GET',p)).s===401&&(await anon('GET',p,null,{authorization:'Bearer zly'})).s===401,'baza odczyt bez klucza');ok((await anon('GET','/api/ingest/sports.json',null,A)).s===405,'odczyt innych plikow');ok(!/nba/.test((await b('GET','/app/results.json')).t),'baza nie na stronie')}
/* zbieranie wynikow */
{const{collect,count}=require('./collect.js'),H=36e5,t0=Date.parse('2026-12-01T12:00:00Z'),iso=t=>new Date(t).toISOString(),C=[];let now=t0,G=[{id:'m1',t:t0+2*H,s:['3','1']},{id:'m2',t:t0+30*H,s:['0','0']},{id:'px',t:t0+3*H,s:null}],left=100,boom='';
 const ev=g=>({id:g.id,commence_time:iso(g.t),home_team:'Dom',away_team:'Gosc'}),call=async p=>{C.push(p);if(boom&&p.includes(boom))throw new Error('awaria');if(p==='')return{left,j:[{key:'soccer_epl',active:true},{key:'icehockey_nhl',active:false}]};if(p==='/soccer_epl/events')return{left,j:G.filter(g=>g.t>now).map(ev)};
  if(p==='/soccer_epl/scores?daysFrom=3'){left-=2;return{left,j:G.filter(g=>now-g.t<72*H).map(g=>({...ev(g),completed:!!g.s&&now-g.t>2*H,scores:g.s&&now>g.t?[{name:'Gosc',score:g.s[1]},{name:'Dom',score:g.s[0]}]:null}))}}throw new Error('nieznane '+p)};
 const D={};await collect(D,call,now);ok(Object.keys(D.L['eng.1'].wait).length===3&&left===100,'terminarz za darmo');now=t0+H;await collect(D,call,now);ok(C.length===2,'terminarz co 6 godzin');
 now=t0+49*H;await collect(D,call,now);ok(left===100,'przed 48 h bez platnych zapytan');now=t0+50*H;boom='scores';let e0;await collect(D,call,now).catch(e=>e0=e);ok(e0&&Object.keys(D.L['eng.1'].wait).length===3,'awaria nic nie gubi');boom='';
 await collect(D,call,now+H);const d=D.L['eng.1'].done;ok(left===98&&d.m1.slice(3).join()==='3,1'&&d.m2.slice(3).join()==='0,0','wyniki, takze 0:0, gospodarz pierwszy');ok(!('px' in D.L['eng.1'].wait)&&!d.px,'przelozony mecz znika');
 const c=C.length;await collect(D,call,now+2*H);ok(!C.slice(c).some(p=>p.includes('scores')),'nie pyta drugi raz');G.push({id:'px',t:now+20*H,s:['2','2']});now+=8*H;await collect(D,call,now);ok(D.L['eng.1'].wait.px,'nowy termin wraca');
 now+=61*H;left=11;D.left=11;await collect(D,call,now);ok(left===11,'pilnuje limitu');left=D.left=50;await collect(D,call,now);ok(count(D)===3&&left===48,'komplet')}
/* budzik */
await W.scheduled({},env);ok(!st.calls.some(x=>x.includes('/dispatches')),'budzik bez klucza');await W.scheduled({},{...env,GH_TOKEN:'g',GH_REPO:'a/b'});ok(st.calls.at(-1)==='POST /repos/a/b/actions/workflows/bot.yml/dispatches {"ref":"main"}','budzik');
console.log('OK, sprawdzen: '+n)})().catch(e=>{console.log('BLAD: '+e.message,e.stack.split('\n').find(l=>/test\.js/.test(l)));process.exit(1)});
