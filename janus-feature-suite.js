/* JANUS FEATURE SUITE v1 — frontend-only. Does not call or modify Apps Script/backend. */
(() => {
'use strict';
const KEY='janusFeatureSuite_v1';
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'{}')}catch(_){return {}}};
const save=o=>{try{localStorage.setItem(KEY,JSON.stringify(o))}catch(_){}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ready=fn=>document.readyState==='loading'?document.addEventListener('DOMContentLoaded',fn,{once:true}):fn();
ready(()=>{
 if(document.getElementById('janus-suite'))return;
 const state=read();
 const launcher=document.createElement('button');launcher.id='janus-suite-launcher';launcher.type='button';launcher.textContent='✦';launcher.setAttribute('aria-label','Open JANUS Member Hub');launcher.title='Member Hub';
 const panel=document.createElement('section');panel.id='janus-suite';panel.setAttribute('aria-label','JANUS member feature suite');
 panel.innerHTML=`
 <div class="js-wrap">
  <header class="js-top"><div><div class="js-sub">JANUS · THE DESIGN ARENA</div><h2>MEMBER CONTROL CENTER</h2><div class="js-sub">YOUR CREATIVE JOURNEY, IN ONE PLACE</div></div><button class="js-close" type="button" aria-label="Close member hub">CLOSE ✕</button></header>
  <nav class="js-tabs" aria-label="Feature sections">
   <button data-tab="overview" aria-pressed="true">OVERVIEW</button><button data-tab="profile">PORTFOLIO</button><button data-tab="progress">SUBMISSIONS</button><button data-tab="community">COMMUNITY</button><button data-tab="tools">TOOLS</button><button data-tab="admin">ADMIN & SECURITY</button>
  </nav>
  <div data-page="overview">
   <div class="js-grid">
    <article class="js-card"><h3>PERSONAL DASHBOARD</h3><div class="js-stat" id="js-member-name">JANUS MEMBER</div><p id="js-member-email">Your signed-in account</p><p class="js-muted">Quick access to your creative activity and member tools.</p><button class="js-action" data-jump="profile">BUILD PORTFOLIO</button></article>
    <article class="js-card"><h3>NOTIFICATION CENTER</h3><div class="js-stat" id="js-notice-count">0</div><p>Browser-local reminders and saved notices.</p><div id="js-notices" class="js-output">No personal reminders yet.</div><label for="js-notice-input">ADD A PERSONAL REMINDER</label><input id="js-notice-input" maxlength="140" placeholder="e.g. Check competition updates"><button class="js-action" id="js-add-notice">SAVE REMINDER</button></article>
    <article class="js-card"><h3>COMPETITION COUNTDOWN</h3><div class="js-stat" id="js-countdown">DATE NOT SET</div><p>Set a date to display your own countdown. This does not change the official competition schedule.</p><label for="js-date">YOUR TARGET DATE</label><input id="js-date" type="datetime-local"><button class="js-action" id="js-save-date">SET COUNTDOWN</button></article>
    <article class="js-card"><h3>QUICK LINKS</h3><p>Jump to existing JANUS areas.</p><div class="js-row"><button class="js-secondary" data-anchor="#apply">APPLY</button><button class="js-secondary" data-anchor="#showcase">GALLERY</button><button class="js-secondary" data-anchor="#voting">VOTING</button><button class="js-secondary" data-anchor="#winners">WINNERS</button></div></article>
   </div>
  </div>
  <div data-page="profile" hidden><div class="js-grid">
   <article class="js-card"><h3>DESIGNER PORTFOLIO BUILDER</h3><p>Create a shareable portfolio summary from information you enter here. It is saved only in this browser.</p><label>DISPLAY NAME</label><input id="js-portfolio-name" maxlength="80" placeholder="Your name"><label>DESIGN SPECIALTY</label><input id="js-portfolio-skill" maxlength="100" placeholder="e.g. Brand identity, 3D art"><label>ABOUT YOU</label><textarea id="js-portfolio-bio" maxlength="500" placeholder="A short introduction"></textarea><label>PORTFOLIO / SOCIAL LINK</label><input id="js-portfolio-link" type="url" maxlength="300" placeholder="https://..."><button class="js-action" id="js-save-portfolio">SAVE & PREVIEW</button><button class="js-secondary" id="js-copy-portfolio">COPY PORTFOLIO TEXT</button></article>
   <article class="js-card"><h3>PORTFOLIO PREVIEW</h3><div id="js-portfolio-preview" class="js-output">Your portfolio preview will appear here.</div><p class="js-note">This does not publish a public profile or upload data to JANUS servers.</p></article>
  </div></div>
  <div data-page="progress" hidden><div class="js-grid">
   <article class="js-card"><h3>SUBMISSION TRACKER</h3><p>Keep a private note of your submission reference and any status you have independently received.</p><label>SUBMISSION / APPLICATION REFERENCE</label><input id="js-track-id" maxlength="100" placeholder="Enter your reference ID"><label>STATUS NOTE</label><select id="js-track-status"><option>Submitted — awaiting official update</option><option>Pending review (as shown by official system)</option><option>Approved (confirmed officially)</option><option>Rejected (confirmed officially)</option><option>Need to contact JANUS team</option></select><label>PRIVATE NOTE</label><textarea id="js-track-note" maxlength="300" placeholder="Optional note"></textarea><button class="js-action" id="js-save-track">SAVE TRACKING NOTE</button></article>
   <article class="js-card"><h3>MY TRACKING NOTES</h3><div id="js-track-list" class="js-output">No tracking notes saved.</div><p class="js-note">This is a personal checklist, not a live lookup of Google Sheets or Drive. It cannot verify a submission's official status.</p></article>
  </div></div>
  <div data-page="community" hidden><div class="js-grid">
   <article class="js-card"><h3>LIVE LEADERBOARD</h3><div id="js-leaderboard" class="js-output">Loading visible competition entries…</div><p class="js-note">Displays only counts discoverable in the currently loaded public page. It is not an official ranked leaderboard unless JANUS publishes verified scores.</p><button class="js-action" id="js-refresh-board">REFRESH VISIBLE DATA</button></article>
   <article class="js-card"><h3>PROFESSIONAL JURY SCORECARD</h3><p>Private judging worksheet for practice or internal discussion.</p><label>ENTRY NAME / ID</label><input id="js-jury-entry" maxlength="100" placeholder="Entry name"><label>CREATIVITY (1–10)</label><input id="js-jury-creativity" type="number" min="1" max="10" value="8"><label>TECHNICAL QUALITY (1–10)</label><input id="js-jury-quality" type="number" min="1" max="10" value="8"><label>BRIEF MATCH (1–10)</label><input id="js-jury-brief" type="number" min="1" max="10" value="8"><label>ORIGINALITY (1–10)</label><input id="js-jury-originality" type="number" min="1" max="10" value="8"><button class="js-action" id="js-score-entry">CALCULATE & SAVE SCORE</button><div id="js-jury-result" class="js-output">No score calculated.</div></article>
  </div></div>
  <div data-page="tools" hidden><div class="js-grid">
   <article class="js-card"><h3>DIGITAL CERTIFICATE PREVIEW</h3><p>Generate a printable personal certificate preview. It is not an official award or verified JANUS certificate.</p><label>RECIPIENT NAME</label><input id="js-cert-name" maxlength="80" placeholder="Full name"><label>RECOGNITION TITLE</label><input id="js-cert-title" maxlength="100" placeholder="e.g. Creative Participation"><button class="js-action" id="js-cert-print">CREATE PRINT PREVIEW</button></article>
   <article class="js-card"><h3>ANALYTICS SNAPSHOT</h3><div class="js-stat" id="js-visit-count">0</div><p>Visits to this feature hub on this browser.</p><div id="js-analytics" class="js-output"></div><p class="js-note">Browser-only usage statistics. Not JANUS-wide analytics and not connected to Google Analytics or backend records.</p></article>
   <article class="js-card"><h3>HELP CENTER</h3><div id="js-help"><p><b>How do I apply?</b><br>Use the APPLY NOW section and follow the official form instructions.</p><p><b>Where can I see designs?</b><br>Open Gallery and use the available search/filter tools.</p><p><b>How do I vote?</b><br>Use the official Voting section when voting is available.</p><p><b>Is this dashboard synced across devices?</b><br>No. These extra tools store personal data in this browser only.</p><p><b>Who can confirm my application status?</b><br>Only the official JANUS application/admin system can confirm it.</p></div></article>
   <article class="js-card"><h3>INSTALL JANUS APP (PWA)</h3><p>Install JANUS to your device if your browser supports installation.</p><button class="js-action" id="js-install-pwa">INSTALL / ADD TO HOME SCREEN</button><div id="js-pwa-status" class="js-muted">Checking browser support…</div></article>
  </div></div>
  <div data-page="admin" hidden><div class="js-grid">
   <article class="js-card"><h3>SECURITY & AUDIT LOG</h3><div class="js-stat">LOCAL</div><p>Recent actions performed inside this feature suite on this browser.</p><div id="js-audit-log" class="js-output">No local events yet.</div><button class="js-secondary" id="js-clear-audit">CLEAR LOCAL LOG</button><p class="js-note">This is not a server security audit log. It cannot inspect sign-in events, admin actions, Google Apps Script, Drive or database access.</p></article>
   <article class="js-card"><h3>BACKEND PROTECTION</h3><p>Existing JANUS authentication and backend flows are preserved. This suite does not request passwords, OAuth tokens or Google Drive access.</p><ul class="js-list"><li>Existing Google Login remains unchanged</li><li>Existing Apps Script endpoints remain unchanged</li><li>Existing Sheets and Drive workflows remain unchanged</li><li>Personal suite data stays in this browser's local storage</li></ul></article>
  </div></div>
  <footer class="js-note">FEATURE SUITE · FRONTEND ONLY · NO BACKEND MIGRATION · PERSONAL DATA IS STORED LOCALLY ON THIS DEVICE</footer>
 </div>`;
 document.body.append(launcher,panel);
 const $=id=>panel.querySelector('#'+id);
 let isAdmin=false;
 const applyAccessMode=admin=>{
  isAdmin=admin===true;
  const active=panel.querySelector('[data-page]:not([hidden])')?.dataset.page;
  const nextPage=isAdmin?(active&&active!=='profile'?active:'overview'):'profile';
  panel.querySelectorAll('[data-tab]').forEach(tab=>{
   tab.hidden=!isAdmin&&tab.dataset.tab!=='profile';
   tab.setAttribute('aria-pressed',String(tab.dataset.tab===nextPage));
  });
  panel.querySelectorAll('[data-page]').forEach(page=>{page.hidden=page.dataset.page!==nextPage;});
  const heading=panel.querySelector('.js-top h2');
  if(heading)heading.textContent=isAdmin?'MEMBER CONTROL CENTER':'DESIGNER PORTFOLIO';
  const subtitles=panel.querySelectorAll('.js-top .js-sub');
  if(subtitles[1])subtitles[1].textContent=isAdmin?'YOUR CREATIVE JOURNEY, IN ONE PLACE':'CREATE AND PREVIEW YOUR DESIGNER PORTFOLIO';
  launcher.title=isAdmin?'Member Control Center':'Portfolio Builder';
  launcher.setAttribute('aria-label',isAdmin?'Open JANUS Member Hub':'Open Portfolio Builder');
  panel.setAttribute('aria-label',isAdmin?'JANUS administrator feature suite':'JANUS portfolio builder');
 };
 window.addEventListener('janus:google-verified',event=>applyAccessMode(event.detail?.isAdmin===true));
 window.addEventListener('janus:open-member-hub',()=>{if(isAdmin&&document.documentElement.classList.contains('janus-authenticated'))open();});
 const audit=(event)=>{const a=state.audit||[];a.unshift({event,at:new Date().toLocaleString()});state.audit=a.slice(0,20);save(state);renderAudit();};
 const open=()=>{
  if(!document.documentElement.classList.contains('janus-authenticated'))return;
  applyAccessMode(isAdmin);
  panel.classList.add('is-open');
  launcher.setAttribute('aria-expanded','true');
  state.visits=(state.visits||0)+1;save(state);renderStats();audit(isAdmin?'Opened Member Control Center':'Opened Portfolio Builder');
 };
 const close=()=>{panel.classList.remove('is-open');launcher.setAttribute('aria-expanded','false');launcher.focus();};
 launcher.addEventListener('click',open);panel.querySelector('.js-close').addEventListener('click',close);

 const dashboardHubButton=document.getElementById('janusOpenMemberHub');
 if(dashboardHubButton){
  const syncDashboardHubButton=admin=>{
   dashboardHubButton.hidden=admin!==true;
   if(admin!==true&&panel.classList.contains('is-open'))close();
  };
  window.addEventListener('janus:google-verified',event=>syncDashboardHubButton(event.detail?.isAdmin===true));
  dashboardHubButton.addEventListener('click',()=>{
   if(!isAdmin||!document.documentElement.classList.contains('janus-authenticated'))return;
   window.dispatchEvent(new CustomEvent('janus:open-member-hub'));
  });
  syncDashboardHubButton(false);
 }

 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel.classList.contains('is-open'))close()});
 panel.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{
  if(!isAdmin&&b.dataset.tab!=='profile')return;
  panel.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  panel.querySelectorAll('[data-page]').forEach(p=>p.hidden=p.dataset.page!==b.dataset.tab);
  audit('Opened '+b.textContent.trim());if(b.dataset.tab==='community')renderBoard();
 }));
 panel.querySelectorAll('[data-jump]').forEach(b=>b.addEventListener('click',()=>{
  if(!isAdmin&&b.dataset.jump!=='profile')return;
  panel.querySelector('[data-tab="'+b.dataset.jump+'"]')?.click();
 }));
 panel.querySelectorAll('[data-anchor]').forEach(b=>b.addEventListener('click',()=>{close();document.querySelector(b.dataset.anchor)?.scrollIntoView({behavior:'smooth'});}));
 const greeting=document.getElementById('janusAccountGreeting');
 const name=(greeting?.textContent||'JANUS MEMBER').trim();
 $('js-member-name').textContent=name.toUpperCase();
 $('js-member-email').textContent='Signed-in JANUS member · personal workspace';
 // Reminders
 const renderNotices=()=>{const arr=state.notices||[];$('js-notice-count').textContent=arr.length;$('js-notices').innerHTML=arr.length?arr.map((n,i)=>'<div>• '+esc(n)+' <button class="js-secondary" data-del-notice="'+i+'">REMOVE</button></div>').join(''):'No personal reminders yet.';};
 $('js-add-notice').addEventListener('click',()=>{const v=$('js-notice-input').value.trim();if(!v)return;state.notices=state.notices||[];state.notices.unshift(v);state.notices=state.notices.slice(0,30);$('js-notice-input').value='';save(state);renderNotices();audit('Added a personal reminder');});
 $('js-notices').addEventListener('click',e=>{const b=e.target.closest('[data-del-notice]');if(!b)return;state.notices.splice(Number(b.dataset.delNotice),1);save(state);renderNotices();});
 // Countdown is explicitly user-defined, not official
 $('js-date').value=state.targetDate||'';
 const renderCountdown=()=>{if(!state.targetDate){$('js-countdown').textContent='DATE NOT SET';return;}const diff=new Date(state.targetDate).getTime()-Date.now();if(!Number.isFinite(diff)){$('js-countdown').textContent='INVALID DATE';return;}const days=Math.ceil(Math.abs(diff)/86400000);$('js-countdown').textContent=diff>=0?days+' DAYS LEFT':days+' DAYS PASSED';};
 $('js-save-date').addEventListener('click',()=>{state.targetDate=$('js-date').value;save(state);renderCountdown();audit('Updated personal countdown target');});
 // Portfolio
 const portfolio=state.portfolio||{};['name','skill','bio','link'].forEach(k=>$('js-portfolio-'+k).value=portfolio[k]||'');
 const portfolioText=()=>{const p=state.portfolio||{};return [p.name||'Designer',p.skill||'Creative Designer',p.bio||'',p.link||''].filter(Boolean).join('\n\n');};
 const renderPortfolio=()=>{$('js-portfolio-preview').textContent=portfolioText();};
 $('js-save-portfolio').addEventListener('click',()=>{state.portfolio={name:$('js-portfolio-name').value.trim(),skill:$('js-portfolio-skill').value.trim(),bio:$('js-portfolio-bio').value.trim(),link:$('js-portfolio-link').value.trim()};save(state);renderPortfolio();audit('Saved local portfolio profile');});
 $('js-copy-portfolio').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(portfolioText());$('js-copy-portfolio').textContent='COPIED';}catch(_){$('js-portfolio-preview').textContent=portfolioText()+'\n\nSelect and copy this text.';}});
 renderPortfolio();
 // Personal submission notes, never imply remote verification
 const renderTrack=()=>{const a=state.tracks||[];$('js-track-list').innerHTML=a.length?a.map(t=>'<div><b>'+esc(t.id)+'</b><br>'+esc(t.status)+'<br><small>'+esc(t.note||'')+'</small></div><hr>'):'No tracking notes saved.';};
 $('js-save-track').addEventListener('click',()=>{const id=$('js-track-id').value.trim();if(!id){$('js-track-id').focus();return;}state.tracks=state.tracks||[];state.tracks.unshift({id,status:$('js-track-status').value,note:$('js-track-note').value.trim(),at:Date.now()});state.tracks=state.tracks.slice(0,20);save(state);renderTrack();audit('Saved a private submission tracking note');});
 // Leaderboard counts only visible cards; no fabricated scores
 function renderBoard(){const cards=[...document.querySelectorAll('#janusGallery .janus-gallery-card, #janusVotingEntries .janus-voting-card')];const unique=[...new Set(cards)];$('js-leaderboard').textContent=unique.length?unique.map((c,i)=>{const title=c.querySelector('h3,h4,.janus-gallery-title,.janus-voting-title')?.textContent?.trim()||c.textContent.trim().slice(0,70)||'Competition entry';return (i+1)+'. '+title.replace(/\s+/g,' ');}).join('\n'):'No public entries are currently loaded on this page.';}
 $('js-refresh-board').addEventListener('click',renderBoard);
 // Jury local scorecard
 $('js-score-entry').addEventListener('click',()=>{const vals=['creativity','quality','brief','originality'].map(k=>Math.max(1,Math.min(10,Number($('js-jury-'+k).value)||1)));const avg=vals.reduce((a,b)=>a+b,0)/4;const record={entry:$('js-jury-entry').value.trim()||'Untitled entry',score:avg.toFixed(2),at:new Date().toLocaleString()};state.jury=state.jury||[];state.jury.unshift(record);state.jury=state.jury.slice(0,20);save(state);$('js-jury-result').textContent=record.entry+'\nAverage: '+record.score+'/10\nSaved locally: '+record.at;audit('Saved a private jury practice score');});
 // Print certificate preview (not an official credential)
 $('js-cert-print').addEventListener('click',()=>{const n=$('js-cert-name').value.trim(),t=$('js-cert-title').value.trim();if(!n||!t){$('js-cert-name').focus();return;}let old=document.getElementById('janus-certificate-print');old?.remove();const cert=document.createElement('div');cert.id='janus-certificate-print';cert.style.cssText='display:none;position:fixed;inset:0;background:#fff;color:#19140a;padding:10vw;text-align:center;font-family:Georgia,serif;border:14px double #b58a36;z-index:2147483647';cert.innerHTML='<div style="font-size:18px;letter-spacing:8px;color:#9b7429">JANUS · THE DESIGN ARENA</div><h1 style="font-size:48px;margin:55px 0 20px">CERTIFICATE PREVIEW</h1><p style="font-size:18px">This preview recognizes</p><h2 style="font-size:42px">'+esc(n)+'</h2><p style="font-size:20px">For</p><h3 style="font-size:28px">'+esc(t)+'</h3><p style="margin-top:65px">UNOFFICIAL PERSONAL PREVIEW · NOT AN AWARD OR VERIFIED JANUS CERTIFICATE</p>';document.body.append(cert);cert.style.display='block';audit('Generated an unofficial certificate preview');window.print();setTimeout(()=>cert.remove(),1000);});
 // Local-only analytics
 function renderStats(){$('js-visit-count').textContent=state.visits||0;$('js-analytics').textContent='Member Hub visits on this browser: '+(state.visits||0)+'\nSaved reminders: '+(state.notices||[]).length+'\nPortfolio saved: '+(state.portfolio?.name?'Yes':'No')+'\nPrivate tracking notes: '+(state.tracks||[]).length+'\nPractice scores: '+(state.jury||[]).length;}
 function renderAudit(){$('js-audit-log').textContent=(state.audit||[]).map(x=>x.at+' — '+x.event).join('\n')||'No local events yet.';}
 $('js-clear-audit').addEventListener('click',()=>{state.audit=[];save(state);renderAudit();});
 // PWA install support; actual install depends on browser/platform
 let installPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('js-pwa-status').textContent='This browser supports installation.';});
 $('js-install-pwa').addEventListener('click',async()=>{if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;}else $('js-pwa-status').textContent='If supported, use your browser menu → Add to Home Screen / Install App.';});
 if('serviceWorker' in navigator && location.protocol.startsWith('http'))navigator.serviceWorker.register('janus-sw.js').then(()=>$('js-pwa-status').textContent='Offline app shell registered.').catch(()=>$('js-pwa-status').textContent='Offline installation is unavailable in this browser.');
 applyAccessMode(false);
 renderNotices();renderCountdown();renderTrack();renderStats();renderAudit();renderBoard();
 setInterval(renderCountdown,60000);
});
})();