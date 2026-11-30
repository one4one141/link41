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
 $('#bulk-import-locked').classList.toggle('hidden',pro);$('#bulk-import-controls').classList.toggle('hidden',!pro);
 $('#qr-pro-controls').classList.toggle('hidden',!pro);$('#qr-free-note').classList.toggle('hidden',pro);$('#download-qr-svg').classList.toggle('hidden',!pro);$('#download-qr-pdf').classList.toggle('hidden',!pro);
}
function showView(view){
 const valid=['home','links','qrcodes','analytics','pricing'].includes(view)?view:'home';
 document.querySelectorAll('.view').forEach(v=>v.classList.add('hidden'));$('#view-'+valid).classList.remove('hidden');
 document.querySelectorAll('.nav-item').forEach(a=>a.classList.toggle('active',a.dataset.view===valid));
 $('#page-title').textContent=({home:'Overview',links:'My links',qrcodes:'QR codes',analytics:'Analytics',pricing:'Plans & pricing'})[valid];
 if(currentUser&&valid!=='home')loadLinks();if(currentUser&&valid==='analytics')loadAnalytics();if(valid==='qrcodes')renderQrSavedLinks();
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
 const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
 const ctx=canvas.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,size,size);ctx.fillStyle=fg;
 let svgModules='',svgFinders='';
 const finderOrigins=[[0,0],[count-7,0],[0,count-7]];
 const inFinder=(r,c)=>finderOrigins.some(([fr,fc])=>r>=fr&&r<fr+7&&c>=fc&&c<fc+7);
 const drawFinderShape=(x,y,w,color,shape)=>{
  ctx.fillStyle=color;
  if(shape==='circle'){ctx.beginPath();ctx.arc(x+w/2,y+w/2,w/2,0,Math.PI*2);ctx.fill();return}
  if(shape==='diamond'){ctx.beginPath();ctx.moveTo(x+w/2,y);ctx.lineTo(x+w,y+w/2);ctx.lineTo(x+w/2,y+w);ctx.lineTo(x,y+w/2);ctx.closePath();ctx.fill();return}
  if(shape==='rounded'){const radius=w*.18;ctx.beginPath();ctx.moveTo(x+radius,y);ctx.lineTo(x+w-radius,y);ctx.quadraticCurveTo(x+w,y,x+w,y+radius);ctx.lineTo(x+w,y+w-radius);ctx.quadraticCurveTo(x+w,y+w,x+w-radius,y+w);ctx.lineTo(x+radius,y+w);ctx.quadraticCurveTo(x,y+w,x,y+w-radius);ctx.lineTo(x,y+radius);ctx.quadraticCurveTo(x,y,x+radius,y);ctx.fill();return}
  ctx.fillRect(x,y,w,w);
 };
 const drawFinder=(fr,fc)=>{
  const x=(fc+quiet)*unit,y=(fr+quiet)*unit,u=unit;
  drawFinderShape(x,y,7*u,cornerColor,cornerStyle);
  drawFinderShape(x+u,y+u,5*u,bg,cornerStyle);
  drawFinderShape(x+2*u,y+2*u,3*u,cornerColor,cornerStyle);
  const sx=fc+quiet,sy=fr+quiet;
  const svgShape=(xx,yy,ww,color)=>{
   if(cornerStyle==='circle')return '<circle cx="'+(xx+ww/2)+'" cy="'+(yy+ww/2)+'" r="'+(ww/2)+'" fill="'+color+'"/>';
   if(cornerStyle==='diamond')return '<path d="M'+(xx+ww/2)+' '+yy+'L'+(xx+ww)+' '+(yy+ww/2)+'L'+(xx+ww/2)+' '+(yy+ww)+'L'+xx+' '+(yy+ww/2)+'Z" fill="'+color+'"/>';
   return '<rect x="'+xx+'" y="'+yy+'" width="'+ww+'" height="'+ww+'"'+(cornerStyle==='rounded'?' rx="'+(ww*.18)+'"':'')+' fill="'+color+'"/>';
  };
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
  if(style==='rounded'&&!finder){const radius=Math.min(w,h)*.28;ctx.beginPath();ctx.moveTo(x+radius,y);ctx.lineTo(x+w-radius,y);ctx.quadraticCurveTo(x+w,y,x+w,y+radius);ctx.lineTo(x+w,y+h-radius);ctx.quadraticCurveTo(x+w,y+h,x+w-radius,y+h);ctx.lineTo(x+radius,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-radius);ctx.lineTo(x,y+radius);ctx.quadraticCurveTo(x,y,x+radius,y);ctx.fill();return}
  if(style==='diamond'&&!finder){ctx.beginPath();ctx.moveTo(x+w/2,y);ctx.lineTo(x+w,y+h/2);ctx.lineTo(x+w/2,y+h);ctx.lineTo(x,y+h/2);ctx.closePath();ctx.fill();return}
  ctx.fillRect(x,y,w,h);
 };
 for(let row=0;row<count;row++)for(let col=0;col<count;col++)if(model.isDark(row,col)&&!inLogoClearance(row,col)&&!inFinder(row,col)){
  const x=(col+quiet)*unit,y=(row+quiet)*unit;
  drawModule(x,y,unit+.15,unit+.15,row,col);
  const sx=col+quiet,sy=row+quiet;
  if(style==='dots')svgModules+='<circle cx="'+(sx+.5)+'" cy="'+(sy+.5)+'" r=".39"/>';
  else if(style==='rounded')svgModules+='<rect x="'+sx+'" y="'+sy+'" width="1" height="1" rx=".28"/>';
  else if(style==='diamond')svgModules+='<path d="M'+(sx+.5)+' '+sy+'L'+(sx+1)+' '+(sy+.5)+'L'+(sx+.5)+' '+(sy+1)+'L'+sx+' '+(sy+.5)+'Z"/>';
  else svgModules+='<rect x="'+sx+'" y="'+sy+'" width="1" height="1"/>';
 }
 finderOrigins.forEach(([fr,fc])=>drawFinder(fr,fc));
 const finishExport=()=>{
  currentQrDataUrl=canvas.toDataURL('image/png');
  let logoSvg='';
  if(currentQrLogo){
   const box=total*clearPercent/100,logoBox=total*logoPercent/100,x=(total-box)/2,logoX=(total-logoBox)/2;
   logoSvg='<rect x="'+x.toFixed(2)+'" y="'+x.toFixed(2)+'" width="'+box.toFixed(2)+'" height="'+box.toFixed(2)+'" rx="'+(box*.12).toFixed(2)+'" fill="'+bg+'"/><image href="'+currentQrLogo+'" x="'+logoX.toFixed(2)+'" y="'+logoX.toFixed(2)+'" width="'+logoBox.toFixed(2)+'" height="'+logoBox.toFixed(2)+'" preserveAspectRatio="xMidYMid meet"/>';
  }
  currentQrSvg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 '+total+' '+total+'" role="img" aria-label="Link41 QR code"><rect width="'+total+'" height="'+total+'" fill="'+bg+'"/><g fill="'+fg+'">'+svgModules+'</g>'+svgFinders+logoSvg+'</svg>';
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
$('#qr-saved-links').addEventListener('click',e=>{const btn=e.target.closest('[data-qr]');if(btn)openQr(btn.dataset.qr)});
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
$('#standalone-qr-form').addEventListener('submit',e=>{
 e.preventDefault();const url=$('#standalone-qr-url').value.trim(),name=$('#standalone-qr-name').value.trim();
 try{const parsed=new URL(url);if(!['http:','https:'].includes(parsed.protocol))throw new Error('Enter a valid web address starting with https:// or http://');openStandaloneQr(parsed.href,name)}
 catch(err){$('#standalone-qr-message').textContent=err.message||'Please enter a valid URL.'}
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
