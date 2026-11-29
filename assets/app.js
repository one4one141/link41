const $ = (s) => document.querySelector(s);
const cfg = window.LINK41_CONFIG || {};
const configured = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes('YOUR_') && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes('YOUR_');
const client = configured && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
let links=[], currentUser=null, authMode='signin', planInfo={plan:'free',activeLinks:0,linkLimit:25};
const base=location.origin+(cfg.BASE_PATH||'');
$('#year').textContent=new Date().getFullYear(); $('#slug-prefix').textContent=base+'/s/';
function shortUrl(slug){return base+'/s/'+encodeURIComponent(slug)}
function escapeHtml(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
function setMessage(el,msg,isError=false){el.textContent=msg;el.classList.toggle('error-message',isError)}
function render(){
 const total=links.reduce((n,l)=>n+Number(l.click_count||0),0);
 $('#stat-links').textContent=links.length;$('#stat-clicks').textContent=total;$('#stat-qr').textContent=links.length;
 const sorted=[...links].sort((a,b)=>Number(b.click_count||0)-Number(a.click_count||0));$('#top-link').textContent=sorted[0]?sorted[0].slug:'—';
 const timing=l=>{const now=Date.now();if(l.active_from&&new Date(l.active_from).getTime()>now)return 'Scheduled · starts '+new Date(l.active_from).toLocaleString();if(l.expires_at&&new Date(l.expires_at).getTime()<=now)return 'Expired · '+new Date(l.expires_at).toLocaleDateString();if(l.expires_at)return 'Expires '+new Date(l.expires_at).toLocaleString();return ''};
 const row=l=>`<div class="link-row"><div class="link-avatar">↗</div><div class="link-info"><a href="${escapeHtml(shortUrl(l.slug))}" target="_blank" rel="noopener">${escapeHtml(shortUrl(l.slug))}</a><span>${escapeHtml(l.destination_url)}</span>${timing(l)?`<small class="link-timing">${escapeHtml(timing(l))}</small>`:''}</div><div class="link-clicks"><b>${Number(l.click_count||0)}</b><small>clicks</small></div><div class="row-actions"><button data-copy="${escapeHtml(l.slug)}">Copy</button><button data-qr="${escapeHtml(l.slug)}">QR</button><button data-delete="${escapeHtml(l.id)}">Delete</button></div></div>`;
 const empty='<div class="empty-state">No links yet. Create your first one from Overview.</div>';
 const query=($('#link-search')?.value||'').trim().toLowerCase();
 const filtered=links.filter(l=>!query||String(l.slug||'').toLowerCase().includes(query)||String(l.destination_url||'').toLowerCase().includes(query));
 $('#recent-links').innerHTML=links.length?links.slice(0,4).map(row).join(''):empty;
 $('#all-links').innerHTML=filtered.length?filtered.map(row).join(''):(query?'<div class="empty-state">No links match that search. Try another word or URL.</div>':empty);
 const count=$('#link-results-count');if(count)count.textContent=query?`${filtered.length} matching ${filtered.length===1?'link':'links'}`:`${links.length} ${links.length===1?'saved link':'saved links'}`;
}
function updateAuthUI(){
 const signed=!!currentUser;document.querySelector('.shell').classList.toggle('signed-in',signed);$('#dashboard-welcome').classList.toggle('hidden',!signed);$('#account-label').textContent=signed?currentUser.email:'Not signed in';
 $('#auth-open').classList.toggle('hidden',signed);$('#signout-btn').classList.toggle('hidden',!signed);
 $('#signed-out-panel').classList.toggle('hidden',signed);$('#hero-register').classList.toggle('hidden',signed);
 $('#create-card').classList.toggle('hidden',!signed);$('#account-stats').classList.toggle('hidden',!signed);$('#recent-card').classList.toggle('hidden',!signed);$('#plan-strip').classList.toggle('hidden',!signed);
 if(!signed){links=[];planInfo={plan:'free',activeLinks:0,linkLimit:25};render();$('#all-links').innerHTML='<div class="empty-state">Sign in to see your links.</div>';}
}
function updatePlanUI(){
 const pro=planInfo.plan==='pro';$('#plan-pill').textContent=pro?'PRO PLAN':'FREE PLAN';
 $('#plan-usage').textContent=pro?planInfo.activeLinks+' active links · Unlimited':planInfo.activeLinks+' of 25 active links used';
 $('#plan-hint').textContent=pro?'Your Pro features are active.':'Create up to 25 links for free.';
 $('#plan-strip').classList.toggle('pro-plan-strip',pro);
 $('#upgrade-btn').textContent=pro?'Manage subscription':'Upgrade to Pro · £4.99/month';
 $('#upgrade-btn').disabled=false;
 $('#pro-scheduling-locked').classList.toggle('hidden',pro);$('#pro-scheduling-fields').classList.toggle('hidden',!pro);
}
function showView(view){
 const valid=['home','links','analytics','pricing'].includes(view)?view:'home';
 document.querySelectorAll('.view').forEach(v=>v.classList.add('hidden'));$('#view-'+valid).classList.remove('hidden');
 document.querySelectorAll('.nav-item').forEach(a=>a.classList.toggle('active',a.dataset.view===valid));
 $('#page-title').textContent=({home:'Overview',links:'My links',analytics:'Analytics',pricing:'Plans & pricing'})[valid];
 if(currentUser&&valid!=='home')loadLinks();if(currentUser&&valid==='analytics')loadAnalytics();
}
window.addEventListener('hashchange',()=>showView(location.hash.slice(1)||'home'));
document.querySelectorAll('.nav-item').forEach(a=>a.addEventListener('click',()=>showView(a.dataset.view)));
async function api(body){const {data,error}=await client.functions.invoke('link41-api',{body});if(error)throw new Error(data?.error||error.message||'Request failed');if(data?.error)throw new Error(data.error);return data}
async function loadPlan(){
 if(!client||!currentUser)return;
 try{planInfo=await api({action:'plan'});updatePlanUI()}catch(e){toast(e.message)}
}
async function loadLinks(){
 if(!client||!currentUser)return;
 try{const data=await api({action:'list'});links=Array.isArray(data.links)?data.links:[];render();await loadPlan()}
 catch(err){toast(err.message||'Could not load your links.')}
}
function openAuth(mode='signin'){
 authMode=mode;$('#auth-title').textContent=mode==='signup'?'Create your free account':'Sign in to Link41';
 $('#auth-description').textContent=mode==='signup'?'Join Link41 for free. Your links will be saved to your account.':'Access your links from any device.';
 $('#auth-submit').textContent=mode==='signup'?'Create free account':'Sign in';$('#auth-switch-copy').textContent=mode==='signup'?'Already have an account?':'New to Link41?';
 $('#auth-switch').textContent=mode==='signup'?'Sign in':'Create an account';$('#auth-password').autocomplete=mode==='signup'?'new-password':'current-password';
 setMessage($('#auth-message'),'');$('#auth-modal').classList.remove('hidden');
}
$('#auth-open').onclick=()=>openAuth('signin');$('#promo-register').onclick=()=>openAuth('signup');$('#hero-register').onclick=()=>openAuth('signup');$('#landing-register').onclick=()=>openAuth('signup');
$('#auth-close').onclick=()=>$('#auth-modal').classList.add('hidden');
$('#auth-modal').addEventListener('click',e=>{if(e.target.id==='auth-modal')$('#auth-modal').classList.add('hidden')});
$('#auth-switch').onclick=()=>openAuth(authMode==='signup'?'signin':'signup');
$('#auth-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!client){setMessage($('#auth-message'),'Supabase is not configured. Please check assets/config.js.',true);return}
 const email=$('#auth-email').value.trim(),password=$('#auth-password').value,btn=$('#auth-submit');btn.disabled=true;btn.textContent='Please wait…';
 try{
  if(authMode==='signup'){
   const redirectTo=location.origin+(cfg.BASE_PATH||'')+'/';
   const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:redirectTo}});if(error)throw error;
   if(data.session){currentUser=data.user;$('#auth-modal').classList.add('hidden');updateAuthUI();await loadLinks();toast('Your Link41 account is ready')}
   else{setMessage($('#auth-message'),'Account created. Check your email for the confirmation link, then sign in here.');authMode='signin';$('#auth-title').textContent='Check your email';$('#auth-submit').textContent='Sign in'}
  }else{
   const {data,error}=await client.auth.signInWithPassword({email,password});if(error)throw error;
   currentUser=data.user;$('#auth-modal').classList.add('hidden');updateAuthUI();await loadLinks();toast('Welcome back to Link41')
  }
 }catch(err){setMessage($('#auth-message'),err.message||'Authentication failed. Please try again.',true)}
 finally{btn.disabled=false;if(authMode==='signin')btn.textContent='Sign in';else btn.textContent='Create free account'}
});
$('#signout-btn').onclick=async()=>{if(client)await client.auth.signOut();currentUser=null;links=[];updateAuthUI();toast('You have signed out');location.hash='home'};
$('#create-form').addEventListener('submit',async e=>{
 e.preventDefault();const destination=$('#long-url').value.trim(),custom=$('#custom-slug').value.trim(),btn=$('#create-btn'),msg=$('#create-message');
 if(!/^https?:\/\//i.test(destination)){setMessage(msg,'Please enter a valid http or https URL.',true);return}
 if(custom&&!/^[A-Za-z0-9_-]{3,40}$/.test(custom)){setMessage(msg,'Custom endings must be 3–40 letters, numbers, dashes or underscores.',true);return}
 if(!currentUser){openAuth('signin');return}
 setMessage(msg,'');
 const startValue=planInfo.plan==='pro'?$('#link-active-from').value:'';const expiryValue=planInfo.plan==='pro'?$('#link-expires-at').value:'';
 if(startValue&&expiryValue&&new Date(startValue)>=new Date(expiryValue)){setMessage(msg,'The expiry date must be after the start date.',true);return}
 if(expiryValue&&new Date(expiryValue)<=new Date()){setMessage(msg,'The expiry date must be in the future.',true);return}
 btn.disabled=true;btn.textContent='Creating…';
 try{const data=await api({action:'create',url:destination,slug:custom||undefined,active_from:startValue?new Date(startValue).toISOString():null,expires_at:expiryValue?new Date(expiryValue).toISOString():null});if(!data.slug)throw new Error('Could not create this link.');
  $('#long-url').value='';$('#custom-slug').value='';$('#link-active-from').value='';$('#link-expires-at').value='';await loadLinks();
  msg.innerHTML=`Your short link is ready: <a href="${escapeHtml(shortUrl(data.slug))}" target="_blank" rel="noopener">${escapeHtml(shortUrl(data.slug))}</a>`;toast('Your Link41 link is ready')
 }catch(err){setMessage(msg,err.message||'Something went wrong.',true)}
 finally{btn.disabled=false;btn.innerHTML='Create short link <span>→</span>'}
});
document.addEventListener('click',async e=>{
 const copy=e.target.closest('[data-copy]');if(copy){try{await navigator.clipboard.writeText(shortUrl(copy.dataset.copy));toast('Short link copied')}catch{toast('Clipboard unavailable in this browser')}}
 const qr=e.target.closest('[data-qr]');if(qr)openQr(qr.dataset.qr);
 const del=e.target.closest('[data-delete]');if(del){if(!confirm('Disable and remove this link from your dashboard? Existing visitors will no longer be redirected.'))return;del.disabled=true;try{await api({action:'delete',id:del.dataset.delete});await loadLinks();toast('Link deleted')}catch(err){toast(err.message||'Could not delete link');del.disabled=false}}
});
let currentQrDataUrl='';
async function openQr(slug){
 const url=shortUrl(slug),image=$('#qr-image'),download=$('#download-qr'),status=$('#qr-message');
 currentQrDataUrl='';image.removeAttribute('src');image.classList.add('hidden');
 $('#qr-url-label').textContent=url;$('#qr-modal').classList.remove('hidden');
 status.textContent='Generating your QR code…';download.disabled=true;
 try{
  if(typeof window.QRCode!=='function')throw new Error('The built-in QR generator is unavailable. Please refresh the page.');
  const holder=document.createElement('div');
  new window.QRCode(holder,{text:url,width:320,height:320,colorDark:'#111827',colorLight:'#ffffff',correctLevel:window.QRCode.CorrectLevel.H});
  const canvas=holder.querySelector('canvas');
  if(!canvas)throw new Error('The QR generator did not create an image. Please try again.');
  const dataUrl=canvas.toDataURL('image/png');
  if(!dataUrl.startsWith('data:image/png'))throw new Error('The QR generator returned an invalid image.');
  currentQrDataUrl=dataUrl;
  image.onload=()=>{image.classList.remove('hidden');status.textContent='Your QR code is ready to download.';download.disabled=false};
  image.onerror=()=>{currentQrDataUrl='';status.textContent='The QR image could not be displayed. Please try again.';download.disabled=true};
  image.src=dataUrl;
 }catch(err){status.textContent=err.message||'QR code generation failed. Please try again.';toast('QR code could not be generated');}
}
$('#close-modal').onclick=()=>$('#qr-modal').classList.add('hidden');$('#qr-modal').addEventListener('click',e=>{if(e.target.id==='qr-modal')$('#qr-modal').classList.add('hidden')});
$('#download-qr').onclick=()=>{
 if(!currentQrDataUrl){toast('Generate a QR code first');return}
 const a=document.createElement('a');a.download='link41-qr.png';a.href=currentQrDataUrl;document.body.appendChild(a);a.click();a.remove();
};
function renderBreakdown(selector,items,locked=false){
 const el=$(selector);if(locked){el.innerHTML='<div class="locked-insight"><b>Pro insight</b><span>Upgrade to view this breakdown.</span><a href="#pricing">Explore Pro →</a></div>';return}
 if(!items?.length){el.innerHTML='<div class="breakdown-empty">No data collected in this period yet.</div>';return}
 const max=Math.max(...items.map(x=>x.count),1);el.innerHTML=items.slice(0,6).map(x=>`<div class="breakdown-row"><span title="${escapeHtml(x.name)}">${escapeHtml(x.name)}</span><div class="breakdown-track"><i style="width:${Math.max(3,x.count/max*100)}%"></i></div><b>${x.count}</b></div>`).join('')
}
function renderDaily(items){
 const el=$('#daily-chart');if(!items?.length){el.innerHTML='<div class="breakdown-empty">No clicks recorded in this period yet.</div>';return}
 const max=Math.max(...items.map(x=>x.count),1);const step=Math.max(1,Math.ceil(items.length/10));
 el.innerHTML='<div class="chart-bars">'+items.map((x,i)=>`<div class="chart-column" title="${x.date}: ${x.count} clicks"><i style="height:${Math.max(2,x.count/max*100)}%"></i>${i%step===0?'<small>'+new Date(x.date+'T00:00:00').toLocaleDateString(undefined,{day:'numeric',month:'short'})+'</small>':'<small></small>'}</div>`).join('')+'</div>'
}
async function loadAnalytics(){
 if(!client||!currentUser)return;
 try{
  const range=Number($('#analytics-range').value||30),data=await api({action:'analytics',range});
  $('#analytics-clicks').textContent=data.total||0;renderDaily(data.daily||[]);
  const pro=data.plan==='pro';renderBreakdown('#country-list',data.countries, !pro);renderBreakdown('#device-list',data.devices,!pro);renderBreakdown('#referrer-list',data.referrers,!pro);
  $('#analytics-note').textContent=pro?'Pro analytics includes country, device and referrer summaries.':'Free includes total click counts and daily trends. Upgrade to Link41 Pro for country, device and referrer breakdowns.';
 }catch(err){toast(err.message||'Could not load analytics')}
}
$('#analytics-range').addEventListener('change',loadAnalytics);
$('#link-search').addEventListener('input',render);
$('#free-plan-btn').onclick=()=>currentUser?toast('You are already on the Free plan.'):openAuth('signup');
$('#upgrade-btn').onclick=async()=>{
 if(!currentUser){openAuth('signin');return}
 const btn=$('#upgrade-btn'),wasPro=planInfo.plan==='pro';
 btn.disabled=true;btn.textContent=wasPro?'Opening billing…':'Opening secure checkout…';
 try{
  const data=await api({action:wasPro?'billing_portal':'checkout'});
  if(!data.url)throw new Error('Stripe did not return a payment link.');
  location.href=data.url;
 }catch(err){toast(err.message||'Could not open Stripe. Please try again.');updatePlanUI()}
 finally{btn.disabled=false}
};
render();showView(location.hash.slice(1)||'home');
if(new URLSearchParams(location.search).get('checkout')==='success'){history.replaceState(null,'',location.pathname+location.hash);setTimeout(()=>toast('Thanks! We are confirming your Pro subscription.'),400)}
async function init(){
 if(!client){toast('Link41 configuration is missing');return}
 const {data}=await client.auth.getSession();currentUser=data.session?.user||null;updateAuthUI();
 if(currentUser){await loadLinks();if(location.hash==='#analytics')await loadAnalytics()}
 client.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;updateAuthUI();if(currentUser)loadLinks()});
}
init();
