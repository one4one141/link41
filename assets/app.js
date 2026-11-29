const $ = (s) => document.querySelector(s);
const cfg = window.LINK41_CONFIG || {};
const configured = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes('YOUR_') && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes('YOUR_');
const client = configured && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
let links = [];
let currentUser = null;
let authMode = 'signin';
const base = location.origin + (cfg.BASE_PATH || '');
$('#year').textContent = new Date().getFullYear();
$('#slug-prefix').textContent = base + '/s/';
function shortUrl(slug) { return base + '/s/' + encodeURIComponent(slug); }
function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function toast(msg) { const t=$('#toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2600); }
function setMessage(el, msg, isError=false) { el.textContent=msg; el.classList.toggle('error-message',isError); }
function render() {
  const total=links.reduce((n,l)=>n+Number(l.click_count||0),0);
  $('#stat-links').textContent=links.length; $('#stat-clicks').textContent=total; $('#stat-qr').textContent=links.length; $('#analytics-clicks').textContent=total;
  const sorted=[...links].sort((a,b)=>Number(b.click_count||0)-Number(a.click_count||0));
  $('#top-link').textContent=sorted[0]?sorted[0].slug:'—';
  const row=l=>`<div class="link-row"><div class="link-avatar">↗</div><div class="link-info"><a href="${escapeHtml(shortUrl(l.slug))}" target="_blank" rel="noopener">${escapeHtml(shortUrl(l.slug))}</a><span>${escapeHtml(l.destination_url)}</span></div><div class="link-clicks"><b>${Number(l.click_count||0)}</b><small>clicks</small></div><div class="row-actions"><button data-copy="${escapeHtml(l.slug)}" title="Copy link">Copy</button><button data-qr="${escapeHtml(l.slug)}" title="QR code">QR</button><button data-delete="${escapeHtml(l.id)}" title="Delete link">Delete</button></div></div>`;
  const empty='<div class="empty-state">No links yet. Create your first one from Overview.</div>';
  $('#recent-links').innerHTML=links.length?[...links].slice(0,4).map(row).join(''):empty;
  $('#all-links').innerHTML=links.length?links.map(row).join(''):empty;
  $('#analytics-list').innerHTML=links.length?sorted.map(l=>`<div class="performance-row"><div><b>${escapeHtml(l.slug)}</b><small>${escapeHtml(l.destination_url)}</small></div><div class="bar-wrap"><div class="bar" style="width:${Math.min(100,Math.max(3,(Number(l.click_count||0)/(Math.max(1,total)))*100))}%"></div></div><strong>${Number(l.click_count||0)}</strong></div>`).join(''):empty;
}
function updateAuthUI() {
  const signedIn=!!currentUser;
  $('#account-label').textContent=signedIn?currentUser.email:'Not signed in';
  $('#auth-open').classList.toggle('hidden',signedIn); $('#signout-btn').classList.toggle('hidden',!signedIn);
  $('#signed-out-panel').classList.toggle('hidden',signedIn); $('#create-card').classList.toggle('hidden',!signedIn);
  $('#account-stats').classList.toggle('hidden',!signedIn); $('#recent-card').classList.toggle('hidden',!signedIn);
  if(!signedIn){links=[];render();$('#all-links').innerHTML='<div class="empty-state">Sign in to see your links.</div>';$('#analytics-list').innerHTML='<div class="empty-state">Sign in and create a link to see performance.</div>';}
}
function showView(view) {
  document.querySelectorAll('.view').forEach(v=>v.classList.add('hidden'));
  $('#view-'+view)?.classList.remove('hidden');
  document.querySelectorAll('.nav-item').forEach(a=>a.classList.toggle('active',a.dataset.view===view));
  $('#page-title').textContent=({home:'Overview',links:'My links',analytics:'Analytics'})[view]||'Overview';
  if(currentUser && view!=='home') loadLinks();
}
window.addEventListener('hashchange',()=>showView(location.hash.slice(1)||'home'));
document.querySelectorAll('.nav-item').forEach(a=>a.addEventListener('click',()=>showView(a.dataset.view)));
async function loadLinks() {
  if(!client||!currentUser)return;
  try {
    const {data,error}=await client.functions.invoke('link41-api',{body:{action:'list'}});
    if(error) throw error;
    links=Array.isArray(data?.links)?data.links:[]; render();
  } catch(err) { toast(err.message||'Could not load your links.'); }
}
function openAuth(mode='signin') {
  authMode=mode; $('#auth-title').textContent=mode==='signup'?'Create your free account':'Sign in to Link41';
  $('#auth-description').textContent=mode==='signup'?'Join Link41 for free. Your links will be saved to your account.':'Access your links from any device.';
  $('#auth-submit').textContent=mode==='signup'?'Create free account':'Sign in';
  $('#auth-switch-copy').textContent=mode==='signup'?'Already have an account?':'New to Link41?';
  $('#auth-switch').textContent=mode==='signup'?'Sign in':'Create an account';
  $('#auth-password').autocomplete=mode==='signup'?'new-password':'current-password';
  setMessage($('#auth-message'),''); $('#auth-modal').classList.remove('hidden');
}
$('#auth-open').onclick=()=>openAuth('signin'); $('#promo-register').onclick=()=>openAuth('signup');
$('#auth-close').onclick=()=>$('#auth-modal').classList.add('hidden');
$('#auth-modal').addEventListener('click',e=>{if(e.target.id==='auth-modal')$('#auth-modal').classList.add('hidden')});
$('#auth-switch').onclick=()=>openAuth(authMode==='signup'?'signin':'signup');
$('#auth-form').addEventListener('submit',async e=>{
  e.preventDefault(); if(!client){setMessage($('#auth-message'),'Supabase is not configured. Please check assets/config.js.',true);return;}
  const email=$('#auth-email').value.trim(); const password=$('#auth-password').value; const btn=$('#auth-submit'); btn.disabled=true; btn.textContent='Please wait…';
  try {
    if(authMode==='signup') {
      const redirectTo = location.origin + (cfg.BASE_PATH || '') + '/';

const {data,error}=await client.auth.signUp({
  email,
  password,
  options: {
    emailRedirectTo: redirectTo
  }
}); if(error)throw error;
      if(data.session){currentUser=data.user;$('#auth-modal').classList.add('hidden');updateAuthUI();await loadLinks();toast('Your Link41 account is ready');}
      else {setMessage($('#auth-message'),'Account created. Check your email for the confirmation link, then sign in here.');authMode='signin';$('#auth-title').textContent='Check your email';$('#auth-submit').textContent='Sign in';}
    } else {
      const {data,error}=await client.auth.signInWithPassword({email,password}); if(error)throw error;
      currentUser=data.user; $('#auth-modal').classList.add('hidden'); updateAuthUI(); await loadLinks(); toast('Welcome back to Link41');
    }
  } catch(err) {setMessage($('#auth-message'),err.message||'Authentication failed. Please try again.',true);}
  finally {btn.disabled=false;if(authMode==='signin')btn.textContent='Sign in';else btn.textContent='Create free account';}
});
$('#signout-btn').onclick=async()=>{if(client)await client.auth.signOut();currentUser=null;links=[];updateAuthUI();toast('You have signed out');location.hash='home';};
$('#create-form').addEventListener('submit',async e=>{
  e.preventDefault(); const destination=$('#long-url').value.trim(); const custom=$('#custom-slug').value.trim(); const btn=$('#create-btn'); const msg=$('#create-message');
  if(!/^https?:\/\//i.test(destination)){setMessage(msg,'Please enter a valid http or https URL.',true);return;}
  if(custom&&!/^[A-Za-z0-9_-]{3,40}$/.test(custom)){setMessage(msg,'Custom endings must be 3–40 letters, numbers, dashes or underscores.',true);return;}
  if(!currentUser){openAuth('signin');return;}
  btn.disabled=true;btn.textContent='Creating…';setMessage(msg,'');
  try {
    const {data,error}=await client.functions.invoke('link41-api',{body:{action:'create',url:destination,slug:custom||undefined}});
    if(error||!data?.slug)throw new Error(data?.error||error?.message||'Could not create this link.');
    $('#long-url').value='';$('#custom-slug').value='';await loadLinks();
    msg.innerHTML=`Your short link is ready: <a href="${escapeHtml(shortUrl(data.slug))}" target="_blank" rel="noopener">${escapeHtml(shortUrl(data.slug))}</a>`;toast('Your Link41 link is ready');
  } catch(err) {setMessage(msg,err.message||'Something went wrong.',true);}
  finally {btn.disabled=false;btn.innerHTML='Create short link <span>→</span>';}
});
document.addEventListener('click',async e=>{
  const copy=e.target.closest('[data-copy]'); if(copy){try{await navigator.clipboard.writeText(shortUrl(copy.dataset.copy));toast('Short link copied');}catch{toast('Clipboard unavailable in this browser');}}
  const qr=e.target.closest('[data-qr]'); if(qr)openQr(qr.dataset.qr);
  const del=e.target.closest('[data-delete]'); if(del){if(!confirm('Disable and remove this link from your dashboard? Existing visitors will no longer be redirected.'))return;del.disabled=true;try{const {error}=await client.functions.invoke('link41-api',{body:{action:'delete',id:del.dataset.delete}});if(error)throw error;await loadLinks();toast('Link deleted');}catch(err){toast(err.message||'Could not delete link');del.disabled=false;}}
});
function openQr(slug){const url=shortUrl(slug);$('#qr-url-label').textContent=url;$('#qr-modal').classList.remove('hidden');if(window.QRCode)QRCode.toCanvas($('#qr-canvas'),url,{width:240,margin:2,color:{dark:'#111827',light:'#ffffff'}});}
$('#close-modal').onclick=()=>$('#qr-modal').classList.add('hidden');$('#qr-modal').addEventListener('click',e=>{if(e.target.id==='qr-modal')$('#qr-modal').classList.add('hidden')});
$('#download-qr').onclick=()=>{const a=document.createElement('a');a.download='link41-qr.png';a.href=$('#qr-canvas').toDataURL('image/png');a.click()};
async function init(){
  if(!client){toast('Link41 configuration is missing');return;}
  const {data}=await client.auth.getSession(); currentUser=data.session?.user||null; updateAuthUI();
  if(currentUser)await loadLinks();
  client.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;updateAuthUI();if(currentUser)loadLinks();});
}
render();showView(location.hash.slice(1)||'home');init();
