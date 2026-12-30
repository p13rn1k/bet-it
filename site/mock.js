/* Udawane Supabase i Stripe do testow. Uruchomienie: node site/mock.js 8901 */
const http=require('http'),crypto=require('crypto');
const st={users:[],tok:{},rt:{},subs:{},slips:{},stripe:{},sess:{},calls:[],down:false},id=()=>crypto.randomUUID();
const grant=u=>{const a='at_'+id(),r='rt_'+id();st.tok[a]=u.id;st.rt[r]=u.id;return{access_token:a,refresh_token:r,expires_in:3600,user:{id:u.id,email:u.email}}};
const sub=(uid,status='active',x={})=>{const s={id:'sub_'+id().slice(0,8),customer:'cus_'+uid.slice(0,8),status,cancel_at_period_end:false,items:{data:[{current_period_end:Math.floor(Date.now()/1e3)+30*86400}]},metadata:{user_id:uid},...x};st.stripe[s.id]=s;return s};
function handle(m,url,h,raw){const u=new URL(url,'http://x'),p=u.pathname,J=()=>JSON.parse(raw||'{}'),tok=(h.authorization||'').slice(7),svc=h.apikey==='service'&&tok==='service',U=st.users.find(x=>x.id===st.tok[tok]);st.calls.push(m+' '+p+' '+raw);
  if(st.down)return[500,{}];
  if(p==='/auth/v1/signup'){const b=J();if(st.users.some(x=>x.email===b.email))return[422,{error_code:'user_already_exists'}];const n={id:id(),email:b.email,password:b.password,data:b.data};st.users.push(n);return[200,grant(n)]}
  if(p==='/auth/v1/token'){const b=J();if(u.searchParams.get('grant_type')==='refresh_token'){const i=st.rt[b.refresh_token];delete st.rt[b.refresh_token];const n=st.users.find(x=>x.id===i);return n?[200,grant(n)]:[400,{error_code:'refresh_token_not_found'}]}const n=st.users.find(x=>x.email===b.email&&x.password===b.password);return n?[200,grant(n)]:[400,{error_code:'invalid_credentials'}]}
  if(p==='/auth/v1/user'){if(!U)return[401,{}];if(m==='PUT')U.password=J().password;return[200,{id:U.id,email:U.email}]}
  if(p==='/auth/v1/logout'){delete st.tok[tok];return[204,null]}
  if(p==='/auth/v1/recover')return[200,{}];
  if(p.startsWith('/auth/v1/admin/users/')){if(!svc)return[401,{}];const i=p.split('/').pop();st.users=st.users.filter(x=>x.id!==i);delete st.subs[i];delete st.slips[i];return[200,{}]}
  if(p.startsWith('/rest/v1/')){if(!svc)return[401,{}];const T=st[{subscriptions:'subs',slips:'slips'}[p.slice(9)]];if(m==='GET'){const r=T[u.searchParams.get('user_id').slice(3)];return[200,r?[r]:[]]}const b=J();if(!st.users.some(x=>x.id===b.user_id))return[409,{code:'23503'}];T[b.user_id]={...T[b.user_id],...b};return[201,null]}
  if(p.startsWith('/v1/')){if(tok!=='sk_test_x')return[401,{error:{code:'api_key'}}];const q=new URLSearchParams(raw);
    /* parametry, ktorych Stripe nie przyjmuje razem z Managed Payments */
    if(p==='/v1/checkout/sessions'&&q.get('managed_payments[enabled]')==='true'&&[...q.keys()].some(k=>/^(automatic_tax|tax_id_collection|customer_update|payment_method_types|invoice_creation|subscription_data\[(default_tax_rates|invoice_settings))/.test(k)))return[400,{error:{code:'parameter_unknown'}}];
    if(p==='/v1/checkout/sessions')return q.get('customer')==='cus_gone'?[400,{error:{code:'resource_missing'}}]:[200,{url:'https://checkout.stripe.com/test?u='+q.get('client_reference_id')}];
    if(p==='/v1/billing_portal/sessions')return[200,{url:'https://billing.stripe.com/test?c='+q.get('customer')}];
    if(p.startsWith('/v1/checkout/sessions/')){const c=st.sess[p.split('/').pop()];return c?[200,c]:[404,{error:{code:'resource_missing'}}]}
    const s=st.stripe[p.split('/').pop()];if(!s)return[404,{error:{code:'resource_missing'}}];if(m==='DELETE')s.status='canceled';return[200,s]}
  return[404,{}]}
const sign=(raw,t=Math.floor(Date.now()/1e3),k='whsec_x')=>`t=${t},v1=${crypto.createHmac('sha256',k).update(t+'.'+raw).digest('hex')}`;
module.exports={st,sub,handle,sign};
if(require.main===module)http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d);q.on('end',()=>{const c={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','content-type':'application/json'};if(q.method==='OPTIONS'){r.writeHead(204,c);return r.end()}
  if(q.url.startsWith('/_sess')){const p=new URL(q.url,'http://x').searchParams;const n=st.users.find(x=>x.email===p.get('email'));st.sess[p.get('id')]={status:'complete',client_reference_id:n.id,subscription:p.get('sub')};r.writeHead(200,c);return r.end('{}')}
  if(q.url.startsWith('/_sub')){const p=new URL(q.url,'http://x').searchParams,n=st.users.find(x=>x.email===p.get('email')),s=sub(n.id,p.get('status')||'active');r.writeHead(200,c);return r.end(JSON.stringify(s))}
  const[s,j]=handle(q.method,q.url,q.headers,b);r.writeHead(s,c);r.end(j==null?'':JSON.stringify(j))})}).listen(+process.argv[2]||8901,'127.0.0.1');
