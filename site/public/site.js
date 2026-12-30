{const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),Q=new URLSearchParams(location.search),acc=document.body.dataset.page==='account';
const api=async(m,p,b)=>{const r=await fetch('/api/'+p,{method:m,headers:b?{'content-type':'application/json'}:{},body:b?JSON.stringify(b):undefined}),j=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(new Error(j.error||'Something went wrong. Please try again.'),{status:r.status});return j};
const note=t=>{$('note').textContent=t;$('note').hidden=!t};
const when=t=>new Date(t).toLocaleString('en-GB',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
let C=null;const conf=async()=>C||(C=await api('GET','config').then(c=>{for(const e of document.querySelectorAll('[data-price]'))if(c.price)e.textContent=c.price;return c}));
/* hasla ida prosto do Supabase */
const auth=async(p,b,tok,m='POST')=>{const c=await conf(),r=await fetch(c.url+'/auth/v1/'+p,{method:m,headers:{apikey:c.key,'content-type':'application/json',...(tok?{authorization:'Bearer '+tok}:{})},body:JSON.stringify(b)}),j=await r.json().catch(()=>({}));
 if(!r.ok){const k=j.error_code||j.code;throw new Error({invalid_credentials:'Wrong email or password.',email_not_confirmed:'Confirm your email first. Check your inbox.',weak_password:'Choose a stronger password.',over_email_send_rate_limit:'Too many emails sent. Try again in a few minutes.',user_already_exists:'This email already has an account. Log in instead.'}[k]||(r.status===429?'Too many attempts. Try again in a few minutes.':'Could not complete this. Please try again.'))}return j};
const busy=async(btn,out,f)=>{btn.disabled=true;out.textContent='';out.className='msg';try{await f()}catch(e){out.textContent=e.message;out.className='msg down'}finally{btn.disabled=false}};
const buy=async b=>{b.disabled=true;try{location.href=(await api('POST','checkout',{})).url}catch(e){b.disabled=false;if(e.status===401)location.href='/account?new=1&buy=1';else{note(e.message);scrollTo({top:0,behavior:'smooth'})}}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-buy]');if(b)buy(b)});
if(!acc){conf().catch(()=>{});if(Q.has('upgrade'))note('Full access needs an active subscription.');if(Q.has('blocked'))note('Full access isn’t available in your country.');
 api('GET','me').then(m=>{if(m.user){$('in').textContent=m.pro?'Open predictions':'Account';if(m.pro){$('in').href='/app/';for(const b of document.querySelectorAll('[data-buy]')){const a=document.createElement('a');a.className='b';a.href='/app/';a.textContent='Open predictions';b.replaceWith(a)}}}}).catch(()=>{});
 api('GET','free').then(d=>{const P=d.picks.filter(p=>p);$('picks').innerHTML=P.map(p=>`<article class="pick"><div class="art" style="background-image:url(/app/art/${esc(p.sport)}.svg)"><span>${esc(p.league)}</span><span>${new Date(p.tip)>Date.now()?esc(when(p.tip)):'Started'}</span></div><div><div class="pct">${+p.p}<i>%</i></div><h3>${esc(p.home)} – ${esc(p.away)}</h3><div class="lab up">${esc(p.label)}</div><p>Fair odds ${(+p.fair).toFixed(2)}. ${esc(p.why||'')}</p></div></article>`).join('')||'<p class="dim">No picks today. Check back tomorrow.</p>';
  $('cov').textContent=d.covered+' upcoming matches';const r=d.record;if(r.n>=20){$('rec').innerHTML=Math.round(r.hit/r.n*100)+'<small>%</small>';$('recs').textContent=`${r.hit} of ${r.n} live picks correct so far, including player picks.`}else $('recs').textContent='Results appear here once enough picks have been settled.';
  $('last').tBodies[0].innerHTML=r.last.map(x=>`<tr><td>${esc(x.name)}<br><span class="dim">${esc(x.label)}, ${+x.p}%</span></td><td class="${x.hit?'up':'down'}">${x.hit?'Won':'Lost'}</td></tr>`).join('')}).catch(()=>{$('picks').innerHTML='<p class="dim">Picks could not be loaded. Please refresh the page.</p>'})}
else{let mode='in',tok=null;const F=$('f');
 const set=m=>{mode=m;$('t').textContent={in:'Log in',up:'Create account',fg:'Reset password'}[m];$('go').textContent={in:'Log in',up:'Create account',fg:'Send reset link'}[m];$('su').hidden=m!=='up';$('pwl').hidden=m==='fg';F.password.required=m!=='fg';F.age.required=F.terms.required=m==='up';F.password.autocomplete=m==='up'?'new-password':'current-password';$('sw').textContent=m==='in'?'New here? Create an account':'Already have an account? Log in';$('fg').hidden=m!=='in';$('msg').textContent=''};
 const me=async(left=0)=>{const m=await api('GET','me');if(!m.user){F.hidden=false;$('me').hidden=true;set(Q.has('new')?'up':'in');return m}
  F.hidden=$('np').hidden=true;$('me').hidden=false;$('t').textContent='Account';$('who').textContent=m.user.email;const s=m.sub,late=s?.status==='past_due'||s?.status==='unpaid';$('plan').textContent=m.pro?'Full access':late?'Payment failed':'Free plan';
  $('pinfo').textContent=m.pro?(s.until?(s.ending?'Ends on ':'Renews on ')+new Date(s.until).toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})+'.':'Active.'):late?'Update your payment method to restore full access.':left?'Payment received. Activating your access…':'Three free picks every day on the home page.';
  $('open').hidden=!m.pro;$('buy').hidden=m.pro||late||left>0;$('portal').hidden=!s;if(left&&!m.pro)setTimeout(()=>me(left-1).catch(()=>{}),2000);return m};
 const enter=async t=>{await api('POST','session',{access_token:t.access_token,refresh_token:t.refresh_token,expires_in:t.expires_in});const m=await me();if(m.pro)location.href='/app/';else if(Q.has('buy'))buy($('buy'))};
 $('sw').onclick=()=>set(mode==='in'?'up':'in');$('fg').onclick=()=>set('fg');
 F.onsubmit=e=>{e.preventDefault();const email=F.email.value.trim(),password=F.password.value,back=encodeURIComponent(location.origin+'/account'+(Q.has('buy')?'?buy=1':''));busy($('go'),$('msg'),async()=>{
  if(mode==='fg'){await auth('recover?redirect_to='+back,{email});$('msg').textContent='If this email has an account, a reset link is on its way.';return}
  if(mode==='up'){const r=await auth('signup?redirect_to='+back,{email,password,data:{adult:true,terms:new Date().toISOString()}});if(!r.access_token){$('msg').textContent='Check your inbox and confirm your email to finish.';return}await enter(r);return}
  await enter(await auth('token?grant_type=password',{email,password}))})};
 $('np').onsubmit=e=>{e.preventDefault();busy(e.submitter,$('nmsg'),async()=>{await auth('user',{password:$('np').password.value},tok.access_token,'PUT');await enter(tok)})};
 $('out').onclick=e=>busy(e.target,$('mmsg'),async()=>{await api('POST','logout',{});localStorage.removeItem('moje-typy');location.href='/'});
 $('portal').onclick=e=>busy(e.target,$('mmsg'),async()=>{location.href=(await api('POST','portal',{})).url});
 $('del').onclick=()=>$('dd').showModal();$('dc').onclick=()=>$('dd').close();
 $('df').onsubmit=e=>{e.preventDefault();busy(e.submitter,$('dmsg'),async()=>{await api('POST','delete',{confirm:$('df').confirm.value.trim()});localStorage.removeItem('moje-typy');location.href='/'})};
 /* powrot z maila: tokeny sa po # i od razu znikaja z adresu */
 const h=new URLSearchParams(location.hash.slice(1));if(location.hash)history.replaceState(null,'',location.pathname+location.search);
 conf().catch(()=>{});(async()=>{if(h.get('error_description')){await me();note('This link has expired or was already used. Request a new one.');return}
  if(h.get('access_token')){tok={access_token:h.get('access_token'),refresh_token:h.get('refresh_token'),expires_in:h.get('expires_in')};if(h.get('type')==='recovery'){$('t').textContent='New password';$('np').hidden=false;return}await enter(tok);return}
  await me(Q.has('paid')?15:0)})().catch(e=>note(e.message))}
}
