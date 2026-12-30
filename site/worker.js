/* Serwer (Cloudflare Worker): sesja, blokada platnych danych, subskrypcja Stripe, kupony, odbior danych od bota.
   Hasla i maile obsluguje Supabase bezposrednio z przegladarki, tu trafia tylko token sesji w ciasteczku HttpOnly. */
const FILES=['sports.json','players.json','history.json','odds.json'],PRO=['active','trialing'];
const json=(d,s=200,h={})=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json','cache-control':'no-store',...h}});
const fail=(s,m)=>json({error:m},s);
const cookies=r=>Object.fromEntries((r.headers.get('cookie')||'').split(/;\s*/).filter(Boolean).map(c=>{const i=c.indexOf('=');return[c.slice(0,i),c.slice(i+1)]}));
const ck=(n,v,age)=>`${n}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const setTok=t=>[ck('at',t.access_token,t.expires_in||3600),ck('rt',t.refresh_token,60*86400)],clr=[ck('at','',0),ck('rt','',0)];
const withCk=(res,L)=>{if(!L?.length)return res;const r=new Response(res.body,res);for(const c of L)r.headers.append('set-cookie',c);return r};
const enc=new TextEncoder();
const eq=async(a,b)=>{const h=async x=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),[x,y]=[await h(a),await h(b)];let d=0;for(let i=0;i<32;i++)d|=x[i]^y[i];return d===0};
/* cialo zadania z limitem wielkosci */
async function body(req,max=2e5){const t=await req.text();if(t.length>max)throw new HttpError(413,'Too large');try{return JSON.parse(t)}catch(e){throw new HttpError(400,'Invalid JSON')}}
class HttpError extends Error{constructor(s,m){super(m);this.status=s}}

/* ---- Supabase ---- */
const auth=(env,p,o={})=>fetch(env.SUPABASE_URL+'/auth/v1/'+p,{...o,headers:{apikey:env.SUPABASE_ANON_KEY,'content-type':'application/json',...o.headers}});
const db=async(env,p,o={})=>{const r=await fetch(env.SUPABASE_URL+'/rest/v1/'+p,{...o,headers:{apikey:env.SUPABASE_SERVICE_KEY,authorization:'Bearer '+env.SUPABASE_SERVICE_KEY,'content-type':'application/json',...o.headers}});if(!r.ok)throw new Error('baza '+r.status+' '+(await r.text()).slice(0,200));const t=await r.text();return t?JSON.parse(t):null};
async function session(req,env){const c=cookies(req),ask=t=>auth(env,'user',{headers:{authorization:'Bearer '+t}});
  if(c.at){const r=await ask(c.at);if(r.ok)return{user:await r.json()};if(r.status>=500)throw new HttpError(503,'Sign-in service unavailable')}
  if(!c.rt)return{user:null};
  const r=await auth(env,'token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:c.rt})});if(r.status>=500||r.status===429)throw new HttpError(503,'Sign-in service unavailable');if(!r.ok)return{user:null,set:clr};
  const t=await r.json();return{user:t.user,set:setTok(t)}}
const subOf=async(env,id)=>(await db(env,'subscriptions?user_id=eq.'+encodeURIComponent(id)+'&select=*'))?.[0]||null;
const isPro=s=>!!s&&PRO.includes(s.status);

/* ---- Stripe ---- */
async function stripe(env,p,data,method){const f=new URLSearchParams();for(const[k,v]of Object.entries(data||{}))if(v!=null)f.append(k,v);
  const r=await fetch((env.STRIPE_API||'https://api.stripe.com')+'/v1/'+p,{method:method||(data?'POST':'GET'),headers:{authorization:'Bearer '+env.STRIPE_KEY,'stripe-version':'2026-04-22.dahlia','content-type':'application/x-www-form-urlencoded'},...(data?{body:f}:{})}),j=await r.json();if(!r.ok){const e=new Error('Stripe '+r.status+' '+(j.error?.code||j.error?.type));e.code=j.error?.code;throw e}return j}
/* zwraca null, gdy podpis jest dobry, albo powod odrzucenia (bez wartosci klucza) */
async function unsigned(env,raw,head){const S=(env.STRIPE_WEBHOOK_SECRET||'').trim();if(!S)return'STRIPE_WEBHOOK_SECRET is not set';if(!S.startsWith('whsec_'))return'STRIPE_WEBHOOK_SECRET should start with whsec_';
  const P=(head||'').split(',').map(x=>x.trim().split('=')),t=P.find(x=>x[0]==='t')?.[1],V=P.filter(x=>x[0]==='v1').map(x=>x[1]);if(!t||!V.length)return'Missing signature';if(!(Math.abs(Date.now()/1e3-t)<=300))return'Signature too old';
  const k=await crypto.subtle.importKey('raw',enc.encode(S),{name:'HMAC',hash:'SHA-256'},false,['sign']),h=[...new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(t+'.'+raw)))].map(b=>b.toString(16).padStart(2,'0')).join('');for(const v of V)if(await eq(v,h))return null;return'Signature does not match STRIPE_WEBHOOK_SECRET'}
/* zdarzenia przychodza w dowolnej kolejnosci, wiec stan zawsze czytamy ze Stripe */
async function sync(env,sid){const s=await stripe(env,'subscriptions/'+encodeURIComponent(sid)),uid=s.metadata?.user_id;if(!uid)return;const old=await subOf(env,uid);
  if(old&&old.subscription_id!==s.id&&isPro(old)&&!PRO.includes(s.status))return;/* stara, zakonczona subskrypcja nie kasuje nowej */
  const end=s.current_period_end??s.items?.data?.[0]?.current_period_end;
  /* 23503: konto juz usuniete, nie ma czego zapisac */
  await db(env,'subscriptions?on_conflict=user_id',{method:'POST',headers:{prefer:'resolution=merge-duplicates'},body:JSON.stringify({user_id:uid,customer_id:s.customer,subscription_id:s.id,status:s.status,cancel_at_period_end:!!(s.cancel_at_period_end||s.cancel_at),current_period_end:end?new Date(end*1e3).toISOString():null,updated_at:new Date().toISOString()})}).catch(e=>{if(!e.message.includes('23503'))throw e})}

const api={
  async 'GET config'(q,env){return json({url:env.SUPABASE_URL,key:env.SUPABASE_ANON_KEY,price:env.PRICE_LABEL,test:(env.STRIPE_KEY||'').startsWith('sk_test_')||(env.STRIPE_KEY||'').startsWith('rk_test_')},200,{'cache-control':'public, max-age=300'})},
  async 'GET free'(q,env){const t=await env.DATA.get('free.json');return t?new Response(t,{headers:{'content-type':'application/json','cache-control':'public, max-age=60'}}):fail(503,'No data yet')},
  async 'POST session'(q,env){const t=await body(q);if(!t.access_token||!t.refresh_token||/[;\s]/.test(t.access_token+t.refresh_token))return fail(400,'Missing token');const r=await auth(env,'user',{headers:{authorization:'Bearer '+t.access_token}});if(!r.ok)return fail(401,'Invalid session');
    return withCk(json({ok:true}),setTok({access_token:t.access_token,refresh_token:t.refresh_token,expires_in:Math.min(+t.expires_in||3600,86400)}))},
  async 'POST logout'(q,env){const c=cookies(q);if(c.at)await auth(env,'logout?scope=local',{method:'POST',headers:{authorization:'Bearer '+c.at}}).catch(()=>{});return withCk(json({ok:true}),clr)},
  async 'GET me'(q,env,{user}){if(!user)return json({user:null});const s=await subOf(env,user.id);return json({user:{email:user.email},pro:isPro(s),sub:s?{status:s.status,until:s.current_period_end,ending:s.cancel_at_period_end}:null})},
  async 'GET slips'(q,env,{user}){if(!user)return fail(401,'Sign in');const r=await db(env,'slips?user_id=eq.'+user.id+'&select=data');return json({slips:r?.[0]?.data??null})},
  async 'PUT slips'(q,env,{user}){if(!user)return fail(401,'Sign in');const d=await body(q,1e6);if(!Array.isArray(d)||d.length>2000)return fail(400,'Invalid slips');await db(env,'slips?on_conflict=user_id',{method:'POST',headers:{prefer:'resolution=merge-duplicates'},body:JSON.stringify({user_id:user.id,data:d,updated_at:new Date().toISOString()})});return json({ok:true})},
  async 'POST checkout'(q,env,{user}){if(!user)return fail(401,'Sign in');const s=await subOf(env,user.id);if(isPro(s)||s?.status==='past_due')return fail(409,'You already have a subscription. Manage it from your account.');const o=new URL(q.url).origin;
    /* managed: Stripe jest sprzedawca i sam liczy podatki, wtedy automatic_tax i customer_update sa niedozwolone */
    const managed=env.STRIPE_MANAGED==='on',tax=!managed&&env.STRIPE_TAX==='on';
    const base={mode:'subscription','line_items[0][price]':env.STRIPE_PRICE,'line_items[0][quantity]':1,client_reference_id:user.id,'subscription_data[metadata][user_id]':user.id,success_url:o+'/account?paid={CHECKOUT_SESSION_ID}',cancel_url:o+'/?upgrade=1',...(managed?{'managed_payments[enabled]':'true'}:tax?{'automatic_tax[enabled]':'true'}:{})};
    const mk=c=>stripe(env,'checkout/sessions',{...base,...(c?{customer:c,...(tax?{'customer_update[address]':'auto'}:{})}:{customer_email:user.email})});
    let r;try{r=await mk(s?.customer_id)}catch(e){if(e.code!=='resource_missing'||!s?.customer_id)throw e;r=await mk(null)}return json({url:r.url})},
  /* powrot z platnosci: pytamy Stripe od razu, zeby dostep nie zalezal tylko od webhooka */
  async 'POST confirm'(q,env,{user}){if(!user)return fail(401,'Sign in');const id=String((await body(q)).id||'');if(!/^cs_\w{5,200}$/.test(id))return fail(400,'Invalid session');const c=await stripe(env,'checkout/sessions/'+id);if(c.client_reference_id!==user.id)return fail(403,'Not your payment');
    if(c.status!=='complete'||!c.subscription)return json({pro:false});await sync(env,c.subscription);return json({pro:isPro(await subOf(env,user.id))})},
  async 'POST portal'(q,env,{user}){if(!user)return fail(401,'Sign in');const s=await subOf(env,user.id);if(!s?.customer_id)return fail(404,'No subscription yet');return json({url:(await stripe(env,'billing_portal/sessions',{customer:s.customer_id,return_url:new URL(q.url).origin+'/account'})).url})},
  /* usuniecie konta: najpierw koniec platnosci, potem dane (tabele kasuja sie razem z uzytkownikiem) */
  async 'POST delete'(q,env,{user}){if(!user)return fail(401,'Sign in');if((await body(q)).confirm!==user.email)return fail(400,'Type your email to confirm');const s=await subOf(env,user.id);
    if(s?.subscription_id&&!['canceled','incomplete_expired'].includes(s.status))try{await stripe(env,'subscriptions/'+s.subscription_id,null,'DELETE')}catch(e){if(e.code!=='resource_missing')throw e}
    const r=await fetch(env.SUPABASE_URL+'/auth/v1/admin/users/'+user.id,{method:'DELETE',headers:{apikey:env.SUPABASE_SERVICE_KEY,authorization:'Bearer '+env.SUPABASE_SERVICE_KEY}});if(!r.ok)throw new Error('usuwanie konta '+r.status);return withCk(json({ok:true}),clr)}};

/* klucze wklejone z przypadkowa spacja lub enterem */
const clean=env=>{const o={...env};for(const k of['SUPABASE_SERVICE_KEY','STRIPE_KEY','STRIPE_WEBHOOK_SECRET','INGEST_KEY'])if(typeof o[k]==='string')o[k]=o[k].trim();return o};
async function route(req,env){const u=new URL(req.url),p=u.pathname,m=req.method;
  if(p==='/api/webhook'){if(m!=='POST')return fail(405,'POST only');const raw=await req.text();const bad=await unsigned(env,raw,req.headers.get('stripe-signature'));if(bad)return fail(400,bad);const e=JSON.parse(raw),o=e.data?.object||{};
    const sid=/^customer\.subscription\./.test(e.type)?o.id:e.type==='checkout.session.completed'?o.subscription:null;/* podpis sie zgadza, wiec pyta Stripe: przyczyne bledu widac w jego panelu */
    if(sid)try{await sync(env,sid)}catch(x){console.error(x.message);return fail(500,x.message)}return json({ok:true})}
  const ing=/^\/api\/ingest\/([a-z]+\.json)$/.exec(p);
  if(ing){const base=ing[1]==='results.json';if(m!=='PUT'&&!(m==='GET'&&base))return fail(405,'PUT only');if(!env.INGEST_KEY||!await eq(req.headers.get('authorization')||'','Bearer '+env.INGEST_KEY))return fail(401,'Unauthorized');if(![...FILES,'free.json','results.json'].includes(ing[1]))return fail(404,'Unknown file');
    /* baza wynikow: odczyt tylko dla bota, z kluczem */
    if(m==='GET'){const t=await env.DATA.get(ing[1]);return t?new Response(t,{headers:{'content-type':'application/json','cache-control':'no-store'}}):fail(404,'No data yet')}
    const t=await req.text();if(!t||t.length>2e7||!/^[[{]/.test(t))return fail(400,'Invalid file');await env.DATA.put(ing[1],t);return json({ok:true})}
  const no=(env.BLOCKED_COUNTRIES||'').split(',').map(x=>x.trim()).filter(Boolean).includes(req.cf?.country||req.headers.get('cf-ipcountry')||'');
  if(p.startsWith('/api/')){const k=m+' '+p.slice(5),h=Object.hasOwn(api,k)?api[k]:null;if(!h)return fail(404,'Not found');
    /* zadania zmieniajace dane tylko z naszej strony */
    if(m!=='GET'&&req.headers.get('origin')!==u.origin)return fail(403,'Bad origin');if(no&&k==='POST checkout')return fail(451,'Not available in your country');
    const S=['GET config','GET free','POST session','POST logout'].includes(k)?{}:await session(req,env);return withCk(await h(req,env,S),S.set)}
  if(p==='/app')return Response.redirect(u.origin+'/app/',302);
  if(p.startsWith('/app/')){const f=p.slice(5),data=FILES.includes(f),page=f===''||f==='index.html';if(!data&&!page)return env.ASSETS.fetch(req);
    if(no)return data?fail(451,'Not available in your country'):Response.redirect(u.origin+'/?blocked=1',302);
    const S=await session(req,env),pro=S.user&&isPro(await subOf(env,S.user.id));if(!pro)return withCk(data?fail(S.user?402:401,'Subscription required'):Response.redirect(u.origin+'/?upgrade=1',302),S.set);
    if(page)return withCk(await env.ASSETS.fetch(new Request(u.origin+'/app/',req)),[...(S.set||[])]);
    const t=await env.DATA.get(f);return withCk(t?new Response(t,{headers:{'content-type':'application/json','cache-control':'private, no-store'}}):fail(503,'No data yet'),S.set)}
  return env.ASSETS.fetch(req)}

export default{
  async fetch(req,env){try{return await route(req,clean(env))}catch(e){if(e instanceof HttpError)return fail(e.status,e.message);console.error(e.message);return fail(500,'Something went wrong. Please try again.')}},
  /* budzik bota: GitHub sam uruchamia go zbyt rzadko */
  async scheduled(ev,env){if(!env.GH_TOKEN)return;const r=await fetch(`https://api.github.com/repos/${env.GH_REPO}/actions/workflows/bot.yml/dispatches`,{method:'POST',headers:{authorization:'Bearer '+env.GH_TOKEN,accept:'application/vnd.github+json','user-agent':'bot-clock'},body:JSON.stringify({ref:'main'})});if(!r.ok)console.error('budzik '+r.status)}};
