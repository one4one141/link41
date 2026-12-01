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
 const linkStatus=l=>{const now=Date.now();if(l.active_from&&new Date(l.active_from).getTime()>now)return {key:'scheduled',label:'Scheduled'};if(l.expires_at&&new Date(l.expires_at).getTime()<=now)return {key:'expired',label:'Expired'};return {key:'active',label:'Active'}};
 const timing=l=>{const now=Date.now();if(l.active_from&&new Date(l.active_from).getTime()>now)return 'Starts '+new Date(l.active_from).toLocaleString();if(l.expires_at&&new Date(l.expires_at).getTime()<=now)return 'Expired '+new Date(l.expires_at).toLocaleDateString();if(l.expires_at)return 'Expires '+new Date(l.expires_at).toLocaleDateString();return 'Created '+(l.created_at?new Date(l.created_at).toLocaleDateString():'Link41 link')};
 const row=l=>{const status=linkStatus(l);return `<article class="link-row"><div class="link-avatar">↗</div><div class="link-info"><div class="link-primary"><a href="${escapeHtml(shortUrl(l.slug))}" target="_blank" rel="noopener">${escapeHtml(shortUrl(l.slug))}</a><span class="link-status status-${status.key}">${status.label}</span></div><span class="link-destination" title="${escapeHtml(l.destination_url)}">${escapeHtml(l.destination_url)}</span><div class="link-meta"><span>/s/${escapeHtml(l.slug)}</span><span>·</span><span>${escapeHtml(timing(l))}</span></div></div><div class="link-clicks"><b>${Number(l.click_count||0).toLocaleString()}</b><small>Total clicks</small></div><div class="row-actions"><button data-copy="${escapeHtml(l.slug)}" title="Copy short link">Copy</button><button data-qr="${escapeHtml(l.slug)}" title="Open QR code">QR code</button><button data-edit="${escapeHtml(l.id)}" title="Edit link">Edit</button><button data-delete="${escapeHtml(l.id)}" title="Delete link">Delete</button></div></article>`};
 const empty='<div class="empty-state">No links yet. Create your first one from Overview.</div>';
 const query=($('#link-search')?.value||'').trim().toLowerCase();
 const statusFilter=$('#link-status-filter')?.value||'all';
 const filtered=links.filter(l=>{const matchesQuery=!query||String(l.slug||'').toLowerCase().includes(query)||String(l.destination_url||'').toLowerCase().includes(query)||shortUrl(l.slug).toLowerCase().includes(query);const matchesStatus=statusFilter==='all'||linkStatus(l).key===statusFilter;return matchesQuery&&matchesStatus});
 $('#recent-links').innerHTML=links.length?links.slice(0,4).map(row).join(''):empty;
 $('#all-links').innerHTML=filtered.length?filtered.map(row).join(''):(query?'<div class="empty-state">No links match that search. Try another word or URL.</div>':empty);
 const count=$('#link-results-count');if(count)count.textContent=query?`${filtered.length} matching ${filtered.length===1?'link':'links'}`:`${links.length} ${links.length===1?'saved link':'saved links'}`;
}
function updateAuthUI(){
 const signed=!!currentUser;document.querySelector('.shell').classList.toggle('signed-in',signed);$('#dashboard-welcome').classList.toggle('hidden',!signed);$('#account-label').textContent=signed?currentUser.email:'Not signed in';
 $('#auth-open').classList.toggle('hidden',signed);$('#signout-btn').classList.toggle('hidden',!signed);
 $('#signed-out-panel').classList.toggle('hidden',signed);$('#hero-register').classList.toggle('hidden',signed);
 $('#create-card').classList.toggle('hidden',!signed);$('#account-stats').classList.toggle('hidden',!signed);$('#recent-card').classList.toggle('hidden',!signed);$('#plan-strip').classList.toggle('hidden',!signed);
 if(!signed){links=[];planInfo={plan:'free',activeLinks:0,linkLimit:25};updatePlanUI();render();$('#all-links').innerHTML='<div class="empty-state">Sign in to see your links.</div>';}
}
function updatePlanUI(){
 const pro=planInfo.plan==='pro';$('#plan-pill').textContent=pro?'PRO PLAN':'FREE PLAN';
 $('#plan-usage').textContent=pro?planInfo.activeLinks+' active links · Unlimited':planInfo.activeLinks+' of 25 active links used';
 $('#plan-hint').textContent=pro?'Your Pro features are active.':'Create up to 25 links for free.';
 $('#plan-strip').classList.toggle('pro-plan-strip',pro);
 $('#upgrade-btn').textContent=pro?'Manage subscription':'Upgrade to Pro · £4.99/month';
 $('#upgrade-btn').disabled=false;
 $('#pro-scheduling-locked').classList.toggle('hidden',pro);$('#pro-scheduling-fields').classList.toggle('hidden',!pro);
 $('#bulk-import-locked').classList.toggle('hidden',pro);$('#bulk-import-controls').classList.toggle('hidden',!pro);
 $('#qr-pro-controls').classList.toggle('hidden',!pro);if($('#pages-locked')){$('#pages-locked').classList.toggle('hidden',pro);$('#pages-workspace').classList.toggle('hidden',!pro);}$('#qr-free-note').classList.toggle('hidden',pro);$('#download-qr-svg').classList.toggle('hidden',!pro);$('#download-qr-pdf').classList.toggle('hidden',!pro);
}
function showView(view){
 const valid=['home','links','qrcodes','analytics','pages','pricing'].includes(view)?view:'home';
 document.querySelectorAll('.view').forEach(v=>v.classList.add('hidden'));$('#view-'+valid).classList.remove('hidden');
 document.querySelectorAll('.nav-item').forEach(a=>a.classList.toggle('active',a.dataset.view===valid));
 $('#page-title').textContent=({home:'Overview',links:'My links',qrcodes:'QR codes',analytics:'Analytics',pages:'Link41 Pages',pricing:'Plans & pricing'})[valid];
 if(currentUser&&valid!=='home')loadLinks();if(currentUser&&valid==='analytics')loadAnalytics();if(valid==='qrcodes')renderQrSavedLinks();if(currentUser&&valid==='pages')loadPages();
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
 try{const data=await api({action:'list'});links=Array.isArray(data.links)?data.links:[];render();if(typeof renderQrSavedLinks==='function')renderQrSavedLinks();await loadPlan()}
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
let editingLinkId=null;
function toLocalDateTime(value){
 if(!value)return '';
 const date=new Date(value);if(Number.isNaN(date.getTime()))return '';
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function openEditLink(id){
 const link=links.find(item=>item.id===id);if(!link){toast('That link could not be found.');return}
 editingLinkId=id;
 $('#edit-link-prefix').textContent=base+'/s/';
 $('#edit-link-url').value=link.destination_url||'';
 $('#edit-link-alias').value=link.slug||'';
 $('#edit-link-start').value=toLocalDateTime(link.active_from);
 $('#edit-link-expiry').value=toLocalDateTime(link.expires_at);
 const pro=planInfo.plan==='pro';
 $('#edit-link-scheduling-locked').classList.toggle('hidden',pro);
 $('#edit-link-scheduling-fields').classList.toggle('hidden',!pro);
 setMessage($('#edit-link-message'),'');
 $('#edit-link-modal').classList.remove('hidden');
}
function closeEditLink(){
 $('#edit-link-modal').classList.add('hidden');editingLinkId=null;
}
$('#edit-link-close').onclick=closeEditLink;
$('#edit-link-cancel').onclick=closeEditLink;
$('#edit-link-modal').addEventListener('click',e=>{if(e.target.id==='edit-link-modal')closeEditLink()});
$('#edit-link-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!editingLinkId)return;
 const url=$('#edit-link-url').value.trim(),slug=$('#edit-link-alias').value.trim();
 const message=$('#edit-link-message'),btn=$('#edit-link-save');
 if(!/^https?:/i.test(url)){setMessage(message,'Please enter a valid http or https destination URL.',true);return}
 if(url.length>2048){setMessage(message,'The destination URL is too long.',true);return}
 if(!/^[A-Za-z0-9_-]{3,40}$/.test(slug)){setMessage(message,'Aliases must be 3–40 letters, numbers, dashes or underscores.',true);return}
 const payload={action:'update',id:editingLinkId,url,slug};
 if(planInfo.plan==='pro'){
  const start=$('#edit-link-start').value,expiry=$('#edit-link-expiry').value;
  if(start&&expiry&&new Date(start)>=new Date(expiry)){setMessage(message,'The expiry date must be after the start date.',true);return}
  if(expiry&&new Date(expiry)<=new Date()){setMessage(message,'The expiry date must be in the future.',true);return}
  payload.active_from=start?new Date(start).toISOString():null;
  payload.expires_at=expiry?new Date(expiry).toISOString():null;
 }
 btn.disabled=true;btn.textContent='Saving…';setMessage(message,'');
 try{
  await api(payload);await loadLinks();closeEditLink();toast('Link updated successfully');
 }catch(err){setMessage(message,err.message||'Could not update this link.',true)}
 finally{btn.disabled=false;btn.textContent='Save changes'}
});

document.addEventListener('click',async e=>{
 const edit=e.target.closest('[data-edit]');if(edit){openEditLink(edit.dataset.edit);return}
 const copy=e.target.closest('[data-copy]');if(copy){try{await navigator.clipboard.writeText(shortUrl(copy.dataset.copy));toast('Short link copied')}catch{toast('Clipboard unavailable in this browser')}}
 const qr=e.target.closest('[data-qr]');if(qr)openQr(qr.dataset.qr);
 const del=e.target.closest('[data-delete]');if(del){if(!confirm('Disable and remove this link from your dashboard? Existing visitors will no longer be redirected.'))return;del.disabled=true;try{await api({action:'delete',id:del.dataset.delete});await loadLinks();toast('Link deleted')}catch(err){toast(err.message||'Could not delete link');del.disabled=false}}
});
let currentQrDataUrl='',currentQrSvg='',currentQrSlug='',currentQrLogo='',currentQrContent='';
function downloadBlob(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function qrMatrix(url){
 const holder=document.createElement('div');
 const qr=new window.QRCode(holder,{text:url,width:1,height:1,correctLevel:window.QRCode.CorrectLevel.H});
 const model=qr._oQRCode;
 if(!model||typeof model.getModuleCount!=='function'||typeof model.isDark!=='function')throw new Error('The QR matrix could not be prepared. Please refresh and try again.');
 const count=model.getModuleCount(),quiet=4,total=count+quiet*2,size=1024,unit=size/total;
 const fg=$('#qr-foreground').value,bg=$('#qr-background').value,style=$('#qr-style').value;
 const cornerStyle=$('#qr-corner-style').value,cornerColor=$('#qr-corner-color').value;
 const logoPercent=currentQrLogo?Number($('#qr-logo-size').value||20):0;
 const clearPercent=currentQrLogo?Math.min(38,logoPercent+8):0;
 const frameStyle=window.qrFrameStyle||'none';
 const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
 const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,size,size);ctx.fillStyle=fg;
 let svgModules='',svgFinders='';
 const finderOrigins=[[0,0],[count-7,0],[0,count-7]];
 const inFinder=(r,c)=>finderOrigins.some(([fr,fc])=>r>=fr&&r<fr+7&&c>=fc&&c<fc+7);
  // Matching finder geometry for PNG canvas and SVG exports; no Canvas roundRect dependency.
  const drawFinderShape=(x,y,w,color,shape)=>{
   ctx.fillStyle=color;ctx.beginPath();
   if(shape==='circle'){ctx.arc(x+w/2,y+w/2,w/2,0,Math.PI*2);ctx.fill();return}
   if(shape==='diamond'){ctx.moveTo(x+w/2,y);ctx.lineTo(x+w,y+w/2);ctx.lineTo(x+w/2,y+w);ctx.lineTo(x,y+w/2)}
   else if(shape==='hexagon'){ctx.moveTo(x+w*.25,y);ctx.lineTo(x+w*.75,y);ctx.lineTo(x+w,y+w*.5);ctx.lineTo(x+w*.75,y+w);ctx.lineTo(x+w*.25,y+w);ctx.lineTo(x,y+w*.5)}
   else if(shape==='squircle'){
    ctx.moveTo(x+w*.28,y);ctx.lineTo(x+w*.72,y);
    ctx.bezierCurveTo(x+w*.88,y,x+w,y+w*.12,x+w,y+w*.28);
    ctx.lineTo(x+w,y+w*.72);ctx.bezierCurveTo(x+w,y+w*.88,x+w*.88,y+w,x+w*.72,y+w);
    ctx.lineTo(x+w*.28,y+w);ctx.bezierCurveTo(x+w*.12,y+w,x,y+w*.88,x,y+w*.72);
    ctx.lineTo(x,y+w*.28);ctx.bezierCurveTo(x,y+w*.12,x+w*.12,y,x+w*.28,y);
   }else if(shape==='rounded'){
    const r=w*.18;ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
    ctx.lineTo(x+w,y+w-r);ctx.quadraticCurveTo(x+w,y+w,x+w-r,y+w);ctx.lineTo(x+r,y+w);
    ctx.quadraticCurveTo(x,y+w,x,y+w-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);
   }else{ctx.rect(x,y,w,w)}
   ctx.closePath();ctx.fill();
  };
  const finderSvgPath=(x,y,w,shape)=>{
   if(shape==='hexagon')return 'M'+(x+w*.25)+' '+y+'L'+(x+w*.75)+' '+y+'L'+(x+w)+' '+(y+w*.5)+'L'+(x+w*.75)+' '+(y+w)+'L'+(x+w*.25)+' '+(y+w)+'L'+x+' '+(y+w*.5)+'Z';
   if(shape==='diamond')return 'M'+(x+w*.5)+' '+y+'L'+(x+w)+' '+(y+w*.5)+'L'+(x+w*.5)+' '+(y+w)+'L'+x+' '+(y+w*.5)+'Z';
   if(shape==='squircle')return 'M'+(x+w*.28)+' '+y+'L'+(x+w*.72)+' '+y+'C'+(x+w*.88)+' '+y+' '+(x+w)+' '+(y+w*.12)+' '+(x+w)+' '+(y+w*.28)+'L'+(x+w)+' '+(y+w*.72)+'C'+(x+w)+' '+(y+w*.88)+' '+(x+w*.88)+' '+(y+w)+' '+(x+w*.72)+' '+(y+w)+'L'+(x+w*.28)+' '+(y+w)+'C'+(x+w*.12)+' '+(y+w)+' '+x+' '+(y+w*.88)+' '+x+' '+(y+w*.72)+'L'+x+' '+(y+w*.28)+'C'+x+' '+(y+w*.12)+' '+(x+w*.12)+' '+y+' '+(x+w*.28)+' '+y+'Z';
   if(shape==='rounded'){const r=w*.18;return 'M'+(x+r)+' '+y+'H'+(x+w-r)+'Q'+(x+w)+' '+y+' '+(x+w)+' '+(y+r)+'V'+(y+w-r)+'Q'+(x+w)+' '+(y+w)+' '+(x+w-r)+' '+(y+w)+'H'+(x+r)+'Q'+x+' '+(y+w)+' '+x+' '+(y+w-r)+'V'+(y+r)+'Q'+x+' '+y+' '+(x+r)+' '+y+'Z'}
   return 'M'+x+' '+y+'H'+(x+w)+'V'+(y+w)+'H'+x+'Z';
  };
  const drawFinder=(fr,fc)=>{
   const x=(fc+quiet)*unit,y=(fr+quiet)*unit,u=unit;
   drawFinderShape(x,y,7*u,cornerColor,cornerStyle);
   drawFinderShape(x+u,y+u,5*u,bg,cornerStyle);
   drawFinderShape(x+2*u,y+2*u,3*u,cornerColor,cornerStyle);
   const sx=fc+quiet,sy=fr+quiet;
   const svgShape=(xx,yy,ww,color)=>cornerStyle==='circle'
    ? '<circle cx="'+(xx+ww/2)+'" cy="'+(yy+ww/2)+'" r="'+(ww/2)+'" fill="'+color+'"/>'
    : '<path d="'+finderSvgPath(xx,yy,ww,cornerStyle)+'" fill="'+color+'"/>';
   svgFinders+=svgShape(sx,sy,7,cornerColor)+svgShape(sx+1,sy+1,5,bg)+svgShape(sx+2,sy+2,3,cornerColor);
  };
 const inLogoClearance=(r,c)=>{
  if(!currentQrLogo)return false;
  const cx=(c+quiet+.5)/total*100,cy=(r+quiet+.5)/total*100;
  return Math.abs(cx-50)<clearPercent/2&&Math.abs(cy-50)<clearPercent/2;
 };
 const drawModule=(x,y,w,h,r,c)=>{
  const finder=inFinder(r,c);
  if(style==='dots'&&!finder){ctx.beginPath();ctx.arc(x+w/2,y+h/2,Math.min(w,h)*.39,0,Math.PI*2);ctx.fill();return}
  if(style==='mini'&&!finder){ctx.beginPath();ctx.arc(x+w/2,y+h/2,Math.min(w,h)*.25,0,Math.PI*2);ctx.fill();return}
  if(style==='bars'&&!finder){ctx.fillRect(x+w*.08,y+h*.27,w*.84,h*.46);return}
  if(style==='rounded'&&!finder){const radius=Math.min(w,h)*.28;ctx.beginPath();ctx.moveTo(x+radius,y);ctx.lineTo(x+w-radius,y);ctx.quadraticCurveTo(x+w,y,x+w,y+radius);ctx.lineTo(x+w,y+h-radius);ctx.quadraticCurveTo(x+w,y+h,x+w-radius,y+h);ctx.lineTo(x+radius,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-radius);ctx.lineTo(x,y+radius);ctx.quadraticCurveTo(x,y,x+radius,y);ctx.fill();return}
  if(style==='diamond'&&!finder){ctx.beginPath();ctx.moveTo(x+w/2,y);ctx.lineTo(x+w,y+h/2);ctx.lineTo(x+w/2,y+h);ctx.lineTo(x,y+h/2);ctx.closePath();ctx.fill();return}
  ctx.fillRect(x,y,w,h);
 };
 for(let row=0;row<count;row++)for(let col=0;col<count;col++)if(model.isDark(row,col)&&!inLogoClearance(row,col)&&!inFinder(row,col)){
  const x=(col+quiet)*unit,y=(row+quiet)*unit;
  drawModule(x,y,unit+.15,unit+.15,row,col);
  const sx=col+quiet,sy=row+quiet;
  if(style==='dots')svgModules+='<circle cx="'+(sx+.5)+'" cy="'+(sy+.5)+'" r=".39"/>';
  else if(style==='mini')svgModules+='<circle cx="'+(sx+.5)+'" cy="'+(sy+.5)+'" r=".25"/>';
  else if(style==='bars')svgModules+='<rect x="'+(sx+.08)+'" y="'+(sy+.27)+'" width=".84" height=".46"/>';
  else if(style==='rounded')svgModules+='<rect x="'+sx+'" y="'+sy+'" width="1" height="1" rx=".28"/>';
  else if(style==='diamond')svgModules+='<path d="M'+(sx+.5)+' '+sy+'L'+(sx+1)+' '+(sy+.5)+'L'+(sx+.5)+' '+(sy+1)+'L'+sx+' '+(sy+.5)+'Z"/>';
  else svgModules+='<rect x="'+sx+'" y="'+sy+'" width="1" height="1"/>';
 }
 finderOrigins.forEach(([fr,fc])=>drawFinder(fr,fc));
 const finishExport=()=>{
  if(frameStyle!=='none'){
  ctx.save();ctx.strokeStyle=fg;ctx.lineWidth=frameStyle==='double'?9:6;
  if(frameStyle==='rounded'){ctx.beginPath();ctx.roundRect(10,10,size-20,size-20,44);ctx.stroke()}
  else{ctx.strokeRect(10,10,size-20,size-20);if(frameStyle==='double')ctx.strokeRect(25,25,size-50,size-50)}
  ctx.restore();
 }
 currentQrDataUrl=canvas.toDataURL('image/png');
 if($('#studio-qr-preview')){$('#studio-qr-preview').src=currentQrDataUrl;$('#studio-qr-preview').classList.remove('hidden');$('#studio-qr-placeholder').classList.add('hidden');$('#studio-qr-message').textContent='Your QR design is ready.';$('#studio-download-png').disabled=false;$('#studio-download-svg').disabled=false;$('#studio-download-pdf').disabled=false;$('#studio-save-link').disabled=false;}
 
  let logoSvg='';
  if(currentQrLogo){
   const box=total*clearPercent/100,logoBox=total*logoPercent/100,x=(total-box)/2,logoX=(total-logoBox)/2;
   logoSvg='<rect x="'+x.toFixed(2)+'" y="'+x.toFixed(2)+'" width="'+box.toFixed(2)+'" height="'+box.toFixed(2)+'" rx="'+(box*.12).toFixed(2)+'" fill="'+bg+'"/><image href="'+currentQrLogo+'" x="'+logoX.toFixed(2)+'" y="'+logoX.toFixed(2)+'" width="'+logoBox.toFixed(2)+'" height="'+logoBox.toFixed(2)+'" preserveAspectRatio="xMidYMid meet"/>';
  }
  let svgFrame='';if(frameStyle!=='none'){svgFrame='<rect x=".1" y=".1" width="'+(total-.2)+'" height="'+(total-.2)+'" fill="none" stroke="'+fg+'" stroke-width="'+(frameStyle==='thin'?'.05':'.08')+'"'+(frameStyle==='rounded'?' rx="1.5"':'')+'/>'+(frameStyle==='double'?'<rect x=".3" y=".3" width="'+(total-.6)+'" height="'+(total-.6)+'" fill="none" stroke="'+fg+'" stroke-width=".05"/>':'')};
  currentQrSvg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 '+total+' '+total+'" role="img" aria-label="Link41 QR code"><rect width="'+total+'" height="'+total+'" fill="'+bg+'"/><g fill="'+fg+'">'+svgModules+'</g>'+svgFinders+logoSvg+svgFrame+'</svg>';
  $('#qr-image').src=currentQrDataUrl;$('#qr-image').classList.remove('hidden');$('#qr-message').textContent='Your customised QR code is ready.';$('#download-qr').disabled=false;$('#download-qr-svg').disabled=false;$('#download-qr-pdf').disabled=false;
 };
 if(currentQrLogo){
  const logo=new Image();logo.onload=()=>{
   const box=size*clearPercent/100,logoBox=size*logoPercent/100,x=(size-box)/2,logoX=(size-logoBox)/2;
   const scale=Math.min(logoBox/logo.width,logoBox/logo.height),w=logo.width*scale,h=logo.height*scale;
   ctx.fillStyle=bg;ctx.beginPath();ctx.moveTo(x+box*.12,x);ctx.lineTo(x+box-box*.12,x);ctx.quadraticCurveTo(x+box,x,x+box,x+box*.12);ctx.lineTo(x+box,x+box-box*.12);ctx.quadraticCurveTo(x+box,x+box,x+box-box*.12,x+box);ctx.lineTo(x+box*.12,x+box);ctx.quadraticCurveTo(x,x+box,x,x+box-box*.12);ctx.lineTo(x,x+box*.12);ctx.quadraticCurveTo(x,x,x+box*.12,x);ctx.fill();
   ctx.drawImage(logo,logoX+(logoBox-w)/2,logoX+(logoBox-h)/2,w,h);finishExport();
  };
  logo.onerror=()=>{$('#qr-message').textContent='The selected logo could not be loaded. Please choose another image.';$('#download-qr').disabled=true;$('#download-qr-svg').disabled=true;$('#download-qr-pdf').disabled=true};logo.src=currentQrLogo;
 }else finishExport();
}
function openQr(slug){
 currentQrSlug=slug;currentQrContent=shortUrl(slug);currentQrDataUrl='';currentQrSvg='';
 const image=$('#qr-image');image.removeAttribute('src');image.classList.add('hidden');
 $('#qr-url-label').textContent=shortUrl(slug);$('#qr-modal').classList.remove('hidden');
 $('#qr-message').textContent='Generating your QR code…';$('#download-qr').disabled=true;$('#download-qr-svg').disabled=true;$('#download-qr-pdf').disabled=true;
 try{if(typeof window.QRCode!=='function')throw new Error('The built-in QR generator is unavailable. Please refresh the page.');qrMatrix(currentQrContent)}
 catch(err){$('#qr-message').textContent=err.message||'QR code generation failed. Please try again.';toast('QR code could not be generated')}
}
function refreshQr(){if(currentQrContent){$('#qr-message').textContent='Updating your QR code…';$('#download-qr').disabled=true;$('#download-qr-svg').disabled=true;$('#download-qr-pdf').disabled=true;try{qrMatrix(currentQrContent)}catch(err){$('#qr-message').textContent=err.message||'Could not update QR code.'}}}

function renderQrSavedLinks(){
 const host=$('#qr-saved-links');if(!host)return;
 if(!currentUser){host.innerHTML='<div class="empty-state">Sign in to create QR codes from your saved short links.</div>';return}
 if(!links.length){host.innerHTML='<div class="empty-state">You have no saved links yet. Create a short link first, or use the form above for a standalone QR code.</div>';return}
 host.innerHTML=links.slice(0,12).map(l=>'<article class="qr-saved-link"><div class="qr-saved-icon">↗</div><div><b>'+escapeHtml(l.slug)+'</b><span>'+escapeHtml(l.destination_url)+'</span></div><button type="button" data-qr="'+escapeHtml(l.slug)+'">Design QR →</button></article>').join('');
}
const qrSavedLinks=$('#qr-saved-links');if(qrSavedLinks)qrSavedLinks.addEventListener('click',e=>{const btn=e.target.closest('[data-qr]');if(btn)openQr(btn.dataset.qr)});
function openStandaloneQr(url,name){
 currentQrSlug=(name||'custom-qr').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'custom-qr';
 currentQrContent=url;currentQrDataUrl='';currentQrSvg='';currentQrLogo='';
 $('#qr-logo').value='';$('#qr-remove-logo').classList.add('hidden');$('#qr-logo-size-control').classList.add('hidden');
 const image=$('#qr-image');image.removeAttribute('src');image.classList.add('hidden');
 $('#qr-url-label').textContent=url;$('#qr-modal').classList.remove('hidden');
 $('#qr-message').textContent='Generating your QR code…';$('#download-qr').disabled=true;$('#download-qr-svg').disabled=true;$('#download-qr-pdf').disabled=true;
 try{if(typeof window.QRCode!=='function')throw new Error('The built-in QR generator is unavailable. Please refresh the page.');qrMatrix(currentQrContent)}
 catch(err){$('#qr-message').textContent=err.message||'QR code generation failed.'}
}

function updateStudioQr(){
 const url=$('#standalone-qr-url').value.trim();
 if(!url){$('#studio-qr-preview').classList.add('hidden');$('#studio-qr-placeholder').classList.remove('hidden');$('#studio-save-link').disabled=true;return}
 try{const parsed=new URL(url);if(!['http:','https:'].includes(parsed.protocol))throw new Error('Enter a valid http or https URL.');
 currentQrSlug=($('#standalone-qr-name').value.trim()||'custom-qr').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,40)||'custom-qr';
 currentQrContent=parsed.href;$('#qr-style').value=$('#studio-patterns .active')?.dataset.style||'square';$('#qr-corner-style').value=$('#studio-corners .active')?.dataset.corner||'square';$('#qr-foreground').value=$('#studio-foreground').value;$('#qr-background').value=$('#studio-background').value;$('#qr-corner-color').value=$('#studio-corner-color').value;$('#qr-logo-size').value=$('#studio-logo-size').value;window.qrFrameStyle=$('#studio-frames .active')?.dataset.frame||'none';$('#studio-qr-message').textContent='Updating preview…';qrMatrix(currentQrContent);
 }catch(err){$('#studio-qr-message').textContent=err.message||'Enter a valid URL.';$('#studio-save-link').disabled=true}
}
$('#standalone-qr-form').addEventListener('submit',e=>{e.preventDefault();updateStudioQr()});
$('#standalone-qr-url').addEventListener('change',updateStudioQr);
$('#standalone-qr-url').addEventListener('input',()=>{if(/^https?:\/\//i.test($('#standalone-qr-url').value.trim()))updateStudioQr()});
$('#standalone-qr-name').addEventListener('change',updateStudioQr);
function syncStudioControls(){
 $('#qr-style').value=$('#studio-patterns .active')?.dataset.style||'square';
 $('#qr-corner-style').value=$('#studio-corners .active')?.dataset.corner||'square';
 $('#qr-foreground').value=$('#studio-foreground').value;$('#qr-background').value=$('#studio-background').value;$('#qr-corner-color').value=$('#studio-corner-color').value;
 $('#qr-logo-size').value=$('#studio-logo-size').value;$('#qr-logo-size-value').textContent=$('#studio-logo-size').value+'%';
 refreshQr();
}
$('#studio-patterns').addEventListener('click',e=>{const b=e.target.closest('[data-style]');if(!b)return;$('#studio-patterns').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));syncStudioControls()});
$('#studio-corners').addEventListener('click',e=>{const b=e.target.closest('[data-corner]');if(!b)return;$('#studio-corners').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));syncStudioControls()});
$('#studio-frames').addEventListener('click',e=>{const b=e.target.closest('[data-frame]');if(!b)return;$('#studio-frames').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));window.qrFrameStyle=b.dataset.frame;refreshQr()});
const qrPalettes={midnight:['#18243b','#ffffff','#18243b'],ocean:['#075985','#e0f2fe','#0369a1'],forest:['#14532d','#f0fdf4','#166534'],sunset:['#9a3412','#fff7ed','#c2410c'],berry:['#7e22ce','#faf5ff','#9333ea'],mono:['#111111','#ffffff','#111111']};
$('#studio-presets').addEventListener('click',e=>{const b=e.target.closest('[data-preset]');if(!b)return;$('#studio-presets').querySelectorAll('button').forEach(x=>x.classList.toggle('active',x===b));const p=qrPalettes[b.dataset.preset];$('#studio-foreground').value=p[0];$('#studio-background').value=p[1];$('#studio-corner-color').value=p[2];syncStudioControls()});
['studio-foreground','studio-background','studio-corner-color','studio-logo-size'].forEach(id=>$('#'+id).addEventListener('input',syncStudioControls));
const socialLogoSvg={
 instagram:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="8" y="8" width="84" height="84" rx="25" fill="#d62976"/><rect x="25" y="25" width="50" height="50" rx="15" fill="none" stroke="white" stroke-width="7"/><circle cx="50" cy="50" r="13" fill="none" stroke="white" stroke-width="7"/><circle cx="70" cy="30" r="5" fill="white"/></svg>',
 facebook:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="#1877f2"/><path fill="white" d="M56 88V56h11l2-13H56v-8c0-4 1-7 7-7h7V16c-3 0-7-1-12-1-12 0-20 7-20 21v7H27v13h11v32z"/></svg>',
 whatsapp:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="48" r="42" fill="#25d366"/><path d="M29 75l4-13a27 27 0 1 1 10 9z" fill="none" stroke="white" stroke-width="6"/><path d="M40 35q-5 7 8 20t18 7l5-6-10-7-5 5q-7-2-11-10l4-5-6-8z" fill="white"/></svg>',
 linkedin:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="12" fill="#0a66c2"/><g fill="white"><circle cx="29" cy="31" r="7"/><path d="M22 43h14v36H22zM44 43h13v5q5-7 13-6 15 0 15 18v19H71V62q0-8-6-8t-7 8v17H44z"/></g></svg>',
 youtube:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="5" y="19" width="90" height="62" rx="18" fill="#f00"/><path d="M43 35v30l25-15z" fill="white"/></svg>',
 tiktok:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="5" y="5" width="90" height="90" rx="20" fill="#111"/><path d="M58 19v42a16 16 0 1 1-14-16v14a5 5 0 1 0 4 5V19h14q2 15 18 17v14q-13-1-22-10" fill="#25f4ee"/><path d="M63 15v42a16 16 0 1 1-14-16v14a5 5 0 1 0 4 5V15h14q2 15 18 17v14q-13-1-22-10" fill="#fe2c55"/></svg>',
 x:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="5" y="5" width="90" height="90" rx="18" fill="#111"/><path d="M23 22h18l36 56H59zM73 22L31 78h-5l42-56z" fill="white"/></svg>'
};
function setStudioSocialLogo(value){
 if(!value){currentQrLogo='';$('#studio-remove-logo').classList.add('hidden')}
 else{currentQrLogo='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(socialLogoSvg[value]);$('#studio-remove-logo').classList.remove('hidden')}
 $('#qr-logo-size-control').classList.toggle('hidden',!currentQrLogo);syncStudioControls();
}
$('#studio-social-logo').addEventListener('change',()=>setStudioSocialLogo($('#studio-social-logo').value));
$('#studio-logo-file').addEventListener('change',()=>{
 const file=$('#studio-logo-file').files&&$('#studio-logo-file').files[0];if(!file)return;
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>2*1024*1024){toast('Choose a PNG, JPG or WebP logo under 2 MB.');$('#studio-logo-file').value='';return}
 const reader=new FileReader();reader.onload=()=>{currentQrLogo=reader.result;$('#studio-social-logo').value='';$('#qr-logo-size-control').classList.remove('hidden');$('#studio-remove-logo').classList.remove('hidden');syncStudioControls()};reader.readAsDataURL(file)
});
$('#studio-remove-logo').addEventListener('click',()=>{currentQrLogo='';$('#studio-social-logo').value='';$('#studio-logo-file').value='';$('#studio-remove-logo').classList.add('hidden');$('#qr-logo-size-control').classList.add('hidden');syncStudioControls()});
$('#studio-download-png').addEventListener('click',()=>$('#download-qr').click());
$('#studio-download-svg').addEventListener('click',()=>$('#download-qr-svg').click());
$('#studio-download-pdf').addEventListener('click',()=>$('#download-qr-pdf').click());
$('#studio-save-link').addEventListener('click',async()=>{
 const btn=$('#studio-save-link'),url=$('#standalone-qr-url').value.trim(),name=$('#standalone-qr-name').value.trim();
 if(!currentUser){openAuth('signin');return}
 if(!currentQrDataUrl||!/^https?:\/\//i.test(url))return;
 btn.disabled=true;btn.textContent='Creating your short link…';
 try{const data=await api({action:'create',url,slug:undefined,active_from:null,expires_at:null});if(!data.slug)throw new Error('Could not create your short link.');await loadLinks();currentQrSlug=data.slug;currentQrContent=shortUrl(data.slug);$('#standalone-qr-url').value=currentQrContent;$('#standalone-qr-name').value=name||data.slug;updateStudioQr();toast('Saved to My Links — your QR is ready there too.')}
 catch(err){toast(err.message||'Could not save this QR design')}
 finally{btn.disabled=false;btn.textContent='Create short link & save to My Links →'}
});

['qr-foreground','qr-background','qr-style','qr-corner-style','qr-corner-color','qr-logo-size'].forEach(id=>$('#'+id).addEventListener('input',refreshQr));
$('#qr-logo').addEventListener('change',()=>{
 const file=$('#qr-logo').files&&$('#qr-logo').files[0];if(!file)return;
 if(['image/png','image/jpeg','image/webp'].indexOf(file.type)<0){toast('Please choose a PNG, JPG or WebP logo.');$('#qr-logo').value='';return}
 if(file.size>2*1024*1024){toast('Your logo must be smaller than 2 MB.');$('#qr-logo').value='';return}
 const reader=new FileReader();reader.onload=()=>{currentQrLogo=String(reader.result||'');$('#qr-remove-logo').classList.remove('hidden');$('#qr-logo-size-control').classList.remove('hidden');refreshQr()};reader.onerror=()=>toast('Could not read that logo. Please try again.');reader.readAsDataURL(file);
});
$('#qr-remove-logo').onclick=()=>{currentQrLogo='';$('#qr-logo').value='';$('#qr-remove-logo').classList.add('hidden');$('#qr-logo-size-control').classList.add('hidden');refreshQr()};
$('#close-modal').onclick=()=>$('#qr-modal').classList.add('hidden');$('#qr-modal').addEventListener('click',e=>{if(e.target.id==='qr-modal')$('#qr-modal').classList.add('hidden')});
$('#download-qr').onclick=()=>{if(!currentQrDataUrl){toast('Generate a QR code first');return}const a=document.createElement('a');a.download='link41-'+currentQrSlug+'.png';a.href=currentQrDataUrl;document.body.appendChild(a);a.click();a.remove()};
$('#download-qr-svg').onclick=()=>{if(!currentQrSvg){toast('Generate a QR code first');return}downloadBlob(new Blob([currentQrSvg],{type:'image/svg+xml;charset=utf-8'}),'link41-'+currentQrSlug+'.svg')};
$('#download-qr-pdf').onclick=()=>{
 if(!currentQrDataUrl){toast('Generate a QR code first');return}
 try{
  const source=document.createElement('canvas');source.width=1024;source.height=1024;const ctx=source.getContext('2d'),img=new Image();
  img.onload=()=>{
   ctx.fillStyle='#ffffff';ctx.fillRect(0,0,1024,1024);ctx.drawImage(img,0,0,1024,1024);
   const jpg=atob(source.toDataURL('image/jpeg',.96).split(',')[1]),jpgBytes=new Uint8Array(jpg.length);for(let i=0;i<jpg.length;i++)jpgBytes[i]=jpg.charCodeAt(i);
   const enc=new TextEncoder(),chunks=[],offsets=[0];let length=0;
   const add=part=>{const bytes=typeof part==='string'?enc.encode(part):part;chunks.push(bytes);length+=bytes.length};
   add('%PDF-1.4\n');
   const object=(n,body)=>{offsets[n]=length;add(n+' 0 obj\n'+body+'\nendobj\n')};
   object(1,'<< /Type /Catalog /Pages 2 0 R >>');
   object(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
   object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>');
   const stream='q\n420 0 0 420 87.5 211 cm\n/Im0 Do\nQ\n';object(4,'<< /Length '+enc.encode(stream).length+' >>\nstream\n'+stream+'endstream');
   offsets[5]=length;add('5 0 obj\n<< /Type /XObject /Subtype /Image /Width 1024 /Height 1024 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpgBytes.length+' >>\nstream\n');add(jpgBytes);add('\nendstream\nendobj\n');
   const xref=length;add('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF');
   downloadBlob(new Blob(chunks,{type:'application/pdf'}),'link41-'+currentQrSlug+'.pdf');
  };
  img.onerror=()=>toast('Could not prepare the PDF. Please try again.');img.src=currentQrDataUrl;
 }catch(err){toast('Could not create the PDF. Please try again.')}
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

let bulkRows=[];
function parseCsv(text){
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){const ch=text[i],next=text[i+1];
  if(quoted){if(ch==='"'&&next==='"'){cell+='"';i++}else if(ch==='"')quoted=false;else cell+=ch}
  else if(ch==='"')quoted=true;else if(ch===','){row.push(cell);cell=''}else if(ch==='\n'){row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell=''}else if(ch!=='\r')cell+=ch;
 }
 row.push(cell);if(row.some(v=>v.trim()))rows.push(row);
 if(quoted)throw new Error('The CSV has an unfinished quoted field.');
 if(!rows.length)return [];
 const headers=rows.shift().map(v=>v.trim().toLowerCase().replace(/^\uFEFF/,''));
 const urlIndex=headers.findIndex(v=>['url','destination_url','destination url','long_url'].includes(v));
 const aliasIndex=headers.findIndex(v=>['alias','custom_alias','custom alias','slug'].includes(v));
 if(urlIndex<0)throw new Error('Your CSV needs a url or destination_url column.');
 return rows.map((r,i)=>({row:i+2,url:String(r[urlIndex]||'').trim(),slug:aliasIndex>=0?String(r[aliasIndex]||'').trim():'',error:''})).filter(x=>x.url||x.slug);
}
function renderBulkPreview(){
 const el=$('#bulk-preview'),valid=bulkRows.filter(r=>!r.error&&/^https?:\/\//i.test(r.url));
 const errors=bulkRows.filter(r=>r.error||!/^https?:\/\//i.test(r.url));
 el.classList.remove('hidden');
 el.innerHTML='<div class="bulk-preview-summary"><b>'+bulkRows.length+' rows found</b><span>'+valid.length+' ready · '+errors.length+' need attention</span></div><div class="bulk-preview-table"><table><thead><tr><th>Row</th><th>Destination URL</th><th>Custom alias</th><th>Status</th></tr></thead><tbody>'+bulkRows.slice(0,10).map(r=>{const error=r.error||(!/^https?:\/\//i.test(r.url)?'Enter an http or https URL.':'');return '<tr><td>'+r.row+'</td><td>'+escapeHtml(r.url)+'</td><td>'+escapeHtml(r.slug||'Auto')+'</td><td class="'+(error?'bulk-error':'bulk-ready')+'">'+escapeHtml(error||'Ready')+'</td></tr>'}).join('')+'</tbody></table></div>'+(bulkRows.length>10?'<small>Showing first 10 rows. All '+bulkRows.length+' rows will be checked during import.</small>':'');
 $('#bulk-import-count').textContent=valid.length+' links ready to import';
 $('#bulk-import-btn').disabled=!valid.length||valid.length>200;
 if(valid.length>200)$('#bulk-import-count').textContent='Maximum 200 links per CSV. Please split this file.';
}
$('#bulk-csv-file').addEventListener('change',async e=>{
 const file=e.target.files?.[0];bulkRows=[];$('#bulk-preview').classList.add('hidden');$('#bulk-import-btn').disabled=true;setMessage($('#bulk-import-message'),'');
 if(!file)return;
 if(file.size>1024*1024){setMessage($('#bulk-import-message'),'CSV files must be smaller than 1 MB.',true);return}
 try{bulkRows=parseCsv(await file.text());if(!bulkRows.length)throw new Error('No link rows were found in this CSV.');
  bulkRows.forEach(r=>{if(!/^https?:\/\//i.test(r.url))r.error='Enter an http or https URL.';else if(r.url.length>2048)r.error='URL is longer than 2,048 characters.';else if(r.slug&&!/^[A-Za-z0-9_-]{3,40}$/.test(r.slug))r.error='Alias must be 3–40 letters, numbers, dashes or underscores.'});
  renderBulkPreview();
 }catch(err){setMessage($('#bulk-import-message'),err.message||'Could not read this CSV.',true)}
});
$('#bulk-sample-btn').onclick=()=>{const csv='url,alias\nhttps://example.com/summer-sale,summer-sale\nhttps://example.com/contact,contact-us\n';const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='link41-bulk-import-sample.csv';a.click();URL.revokeObjectURL(a.href)};
$('#bulk-import-btn').onclick=async()=>{
 const rows=bulkRows.filter(r=>!r.error&&/^https?:\/\//i.test(r.url));const skipped=bulkRows.length-rows.length;if(!rows.length||rows.length>200)return;
 const btn=$('#bulk-import-btn');btn.disabled=true;btn.textContent='Importing…';setMessage($('#bulk-import-message'),'Creating your short links…');
 try{
  const result=await api({action:'bulk_create',links:rows.map(r=>({row:r.row,url:r.url,slug:r.slug||undefined}))});
  const ok=result.results.filter(r=>r.success),failed=result.results.filter(r=>!r.success);
  await loadLinks();
  const report=ok.map(r=>shortUrl(r.slug)).join('\n');
  setMessage($('#bulk-import-message'),ok.length+' links created successfully. '+(failed.length+skipped)+' rows skipped or failed.');
  if(failed.length){$('#bulk-import-message').textContent+=' Failed rows: '+failed.map(r=>'#'+r.row+' '+r.error).join(' · ')}
  if(ok.length){const download=document.createElement('button');download.type='button';download.className='secondary-download bulk-results-download';download.textContent='Download created links CSV';download.onclick=()=>{const csv='row,short_url,destination_url\n'+ok.map(r=>[r.row,shortUrl(r.slug),r.url].map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='link41-created-links.csv';a.click();URL.revokeObjectURL(a.href)};$('#bulk-import-message').appendChild(download)}
  bulkRows=[];$('#bulk-csv-file').value='';$('#bulk-preview').classList.add('hidden');$('#bulk-import-count').textContent='Import complete.';
 }catch(err){setMessage($('#bulk-import-message'),err.message||'Bulk import failed. Please try again.',true)}
 finally{btn.disabled=false;btn.innerHTML='Import links <span>→</span>'}
};

$('#link-search').addEventListener('input',render);
$('#link-status-filter').addEventListener('change',render);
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


// Link41 Pages — Pro landing-page builder.
let pageRecords=[], editingPage=null;
function pageUrl(slug){return location.origin+(cfg.BASE_PATH||'')+'/?page='+encodeURIComponent(slug)}
function addPageBlock(title='',url=''){
 const row=document.createElement('div');row.className='page-block-row';
 row.innerHTML='<div class="page-block-fields"><label>Button text<input class="page-block-title" maxlength="50" placeholder="My website" value="'+escapeHtml(title)+'"></label><label>Destination URL<input class="page-block-url" type="url" maxlength="500" placeholder="https://example.com" value="'+escapeHtml(url)+'"></label></div><button type="button" class="page-block-remove" aria-label="Remove link">×</button>';
 row.querySelector('.page-block-remove').onclick=()=>row.remove();$('#page-blocks').appendChild(row);
}
function resetPageEditor(){
 editingPage=null;$('#page-id').value='';$('#page-title-input').value='';$('#page-slug-input').value='';$('#page-bio-input').value='';$('#page-avatar-input').value='';$('#page-theme-input').value='midnight';$('#page-blocks').innerHTML='';$('#page-editor-title').textContent='Create your page';$('#page-publish-btn').textContent='Publish page →';setMessage($('#page-editor-message'),'');addPageBlock();
}
function editPage(page){
 editingPage=page;$('#page-id').value=page.id;$('#page-title-input').value=page.title||'';$('#page-slug-input').value=page.slug||'';$('#page-bio-input').value=page.bio||'';$('#page-avatar-input').value=page.avatar_url||'';$('#page-theme-input').value=page.theme||'midnight';$('#page-blocks').innerHTML='';(page.blocks||[]).forEach(b=>addPageBlock(b.title,b.url));if(!(page.blocks||[]).length)addPageBlock();$('#page-editor-title').textContent='Edit your page';$('#page-publish-btn').textContent=page.published?'Save & publish changes':'Publish page →';setMessage($('#page-editor-message'),'');$('#page-editor-panel')?.scrollIntoView({behavior:'smooth',block:'start'});
}
async function loadPages(){
 if(!currentUser)return;
 if(planInfo.plan!=='pro'){updatePlanUI();return}
 try{const data=await api({action:'page_list'});pageRecords=data.pages||[];renderPages()}catch(e){setMessage($('#page-editor-message'),e.message,true)}
}
function renderPages(){
 const el=$('#pages-list');if(!pageRecords.length){el.innerHTML='<div class="empty-state">No pages yet. Create your first page.</div>';return}
 el.innerHTML=pageRecords.map(p=>'<article class="page-list-item"><div><b>'+escapeHtml(p.title)+'</b><small>'+escapeHtml(pageUrl(p.slug))+'</small><span class="page-status '+(p.published?'published':'draft')+'">'+(p.published?'Published':'Draft')+'</span></div><div class="page-list-actions">'+(p.published?'<a href="'+escapeHtml(pageUrl(p.slug))+'" target="_blank" rel="noopener">View</a>':'')+'<button type="button" data-page-edit="'+escapeHtml(p.id)+'">Edit</button><button type="button" data-page-delete="'+escapeHtml(p.id)+'">Delete</button></div></article>').join('');
 el.querySelectorAll('[data-page-edit]').forEach(b=>b.onclick=()=>editPage(pageRecords.find(p=>p.id===b.dataset.pageEdit)));
 el.querySelectorAll('[data-page-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this Link41 Page?'))return;try{await api({action:'page_delete',id:b.dataset.pageDelete});pageRecords=pageRecords.filter(p=>p.id!==b.dataset.pageDelete);renderPages();if(editingPage?.id===b.dataset.pageDelete)resetPageEditor();toast('Page deleted')}catch(e){toast(e.message)}});
}
function collectPage(){
 const blocks=[...$('#page-blocks').querySelectorAll('.page-block-row')].map(r=>({title:r.querySelector('.page-block-title').value.trim(),url:r.querySelector('.page-block-url').value.trim()})).filter(b=>b.title||b.url);
 return {id:$('#page-id').value||undefined,title:$('#page-title-input').value.trim(),slug:$('#page-slug-input').value.trim(),bio:$('#page-bio-input').value.trim(),avatar_url:$('#page-avatar-input').value.trim(),theme:$('#page-theme-input').value,blocks};
}
async function savePage(publish){
 const data=collectPage(),msg=$('#page-editor-message'),btn=publish?$('#page-publish-btn'):$('#page-save-draft');
 if(!data.title){setMessage(msg,'Enter a page title.',true);return}
 if(!/^[A-Za-z0-9_-]{3,35}$/.test(data.slug)){setMessage(msg,'Page address must be 3–35 letters, numbers, dashes or underscores.',true);return}
 if(data.blocks.length>30){setMessage(msg,'A page can contain up to 30 links.',true);return}
 if(!data.blocks.length){setMessage(msg,'Add at least one link before saving.',true);return}
 for(const b of data.blocks){if(!b.title||!/^https?:\/\//i.test(b.url)){setMessage(msg,'Each link needs button text and a valid http or https URL.',true);return}}
 if(data.avatar_url&&!/^https?:\/\//i.test(data.avatar_url)){setMessage(msg,'Profile image must be an http or https URL.',true);return}
 btn.disabled=true;const old=btn.textContent;btn.textContent='Saving…';
 try{const result=await api({action:'page_save',...data,published:publish});editingPage=result.page;$('#page-id').value=result.page.id;await loadPages();setMessage(msg,publish?'Your page is published.':'Draft saved.');toast(publish?'Your Link41 Page is live':'Draft saved');if(publish)window.open(pageUrl(result.page.slug),'_blank','noopener')}catch(e){setMessage(msg,e.message||'Could not save your page.',true)}
 finally{btn.disabled=false;btn.textContent=old}
}
$('#page-new-btn').onclick=()=>{resetPageEditor();$('#page-editor-title').scrollIntoView({behavior:'smooth',block:'start'})};
$('#page-add-link').onclick=()=>addPageBlock();
$('#page-save-draft').onclick=()=>savePage(false);
$('#page-editor-form').addEventListener('submit',e=>{e.preventDefault();savePage(true)});
$('#page-preview-btn').onclick=()=>{const p=collectPage();if(!p.title||!p.blocks.length){setMessage($('#page-editor-message'),'Add a title and at least one link to preview.',true);return}document.querySelector('.shell').classList.add('hidden');$('#public-page').classList.remove('hidden');renderPublicPage({...p,published:true},true);};
async function renderPublicPage(page,preview=false){
 const root=$('#public-page');const theme=page.theme||'midnight';root.className='public-page theme-'+theme;root.innerHTML='<main class="public-page-card">'+(page.avatar_url?'<img class="public-avatar" src="'+escapeHtml(page.avatar_url)+'" alt="" referrerpolicy="no-referrer">':'<div class="public-avatar public-avatar-fallback">41</div>')+'<h1>'+escapeHtml(page.title)+'</h1>'+(page.bio?'<p class="public-bio">'+escapeHtml(page.bio)+'</p>':'')+'<div class="public-page-links">'+(page.blocks||[]).map((b,i)=>'<a class="public-page-link" href="'+escapeHtml(b.url)+'" target="_blank" rel="noopener" data-page-click="'+i+'">'+escapeHtml(b.title)+' <span>↗</span></a>').join('')+'</div><small class="public-page-brand">Made with <b>Link41</b></small></main>';
 root.querySelectorAll('[data-page-click]').forEach(a=>a.addEventListener('click',()=>{if(!preview&&page.slug)api({action:'page_click',slug:page.slug,index:Number(a.dataset.pageClick)}).catch(()=>{})}));if(preview){const back=document.createElement('button');back.className='public-preview-back';back.textContent='← Back to editor';back.onclick=()=>{root.classList.add('hidden');document.querySelector('.shell').classList.remove('hidden')};root.querySelector('.public-page-card').appendChild(back);}
}
async function loadPublicPage(){
 const slug=new URLSearchParams(location.search).get('page');if(!slug)return false;
 document.querySelector('.shell').classList.add('hidden');$('#public-page').classList.remove('hidden');$('#public-page').innerHTML='<div class="public-loading">Loading page…</div>';
 try{const data=await api({action:'page_public_get',slug});await renderPublicPage(data.page)}catch(e){$('#public-page').innerHTML='<div class="public-not-found"><span>41</span><h1>Page not found</h1><p>This Link41 Page may have been unpublished or the address may be incorrect.</p><a href="'+(location.origin+(cfg.BASE_PATH||'')+'/')+'">Go to Link41</a></div>'}
 return true;
}

loadPublicPage();

/* Collapsible mobile workspace navigation */
const mobileMenuToggle=$('#mobile-menu-toggle');
if(mobileMenuToggle){
 mobileMenuToggle.addEventListener('click',()=>{
  const expanded=document.querySelector('.sidebar').classList.toggle('mobile-menu-expanded');
  mobileMenuToggle.setAttribute('aria-expanded',String(expanded));
  mobileMenuToggle.querySelector('.mobile-menu-label').textContent=expanded?'Close':'Menu';
  mobileMenuToggle.querySelector('.mobile-menu-chevron').textContent=expanded?'⌄':'⌃';
 });
 document.querySelectorAll('.nav-item').forEach(a=>a.addEventListener('click',()=>{
  if(window.matchMedia('(max-width: 1024px)').matches || window.matchMedia('(max-device-width: 760px)').matches){
   document.querySelector('.sidebar').classList.remove('mobile-menu-expanded');
   mobileMenuToggle.setAttribute('aria-expanded','false');
   mobileMenuToggle.querySelector('.mobile-menu-label').textContent='Menu';
   mobileMenuToggle.querySelector('.mobile-menu-chevron').textContent='⌃';
  }
 }));
}

/* Global top-bar menu controller */
(()=>{
 const drawer=document.getElementById('workspace-drawer');
 const backdrop=document.getElementById('navigation-backdrop');
 const opener=document.getElementById('top-menu-button');
 const closer=document.getElementById('drawer-close');
 if(!drawer||!backdrop||!opener)return;
 const close=()=>{
  drawer.classList.remove('is-open');backdrop.classList.remove('is-visible');
  document.body.classList.remove('navigation-open');
  opener.setAttribute('aria-expanded','false');
  opener.setAttribute('aria-label','Open navigation menu');
 };
 const open=()=>{
  drawer.classList.add('is-open');backdrop.classList.add('is-visible');
  document.body.classList.add('navigation-open');
  opener.setAttribute('aria-expanded','true');
  opener.setAttribute('aria-label','Close navigation menu');
 };
 opener.addEventListener('click',()=>drawer.classList.contains('is-open')?close():open());
 closer?.addEventListener('click',close);
 backdrop.addEventListener('click',close);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 drawer.querySelectorAll('.nav-item,.drawer-create').forEach(a=>a.addEventListener('click',close));
})();
