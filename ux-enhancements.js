/* JANUS UX ENHANCEMENTS — navigation, keyboard support and form guidance */
(() => {
  'use strict';
  const ready = callback => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', callback, {once:true});
    else callback();
  };
  ready(() => {
    // Soft gold light that follows a real mouse cursor; disabled on touch and reduced-motion devices.
    const cursorMedia = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    if (cursorMedia.matches && !document.querySelector('.janus-cursor-glow')) {
      const cursorGlow = document.createElement('div');
      cursorGlow.className = 'janus-cursor-glow';
      cursorGlow.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cursorGlow);
      let cursorFrame = 0;
      let pointerX = -1000;
      let pointerY = -1000;
      document.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        pointerX = event.clientX;
        pointerY = event.clientY;
        if (cursorFrame) return;
        cursorFrame = window.requestAnimationFrame(() => {
          cursorGlow.style.left = pointerX + 'px';
          cursorGlow.style.top = pointerY + 'px';
          cursorGlow.classList.add('is-visible');
          cursorFrame = 0;
        });
      }, {passive:true});
      document.addEventListener('pointerover', event => {
        if (event.pointerType !== 'mouse') return;
        const target = event.target && event.target.closest
          ? event.target.closest('a,button,[role="button"],input,select,textarea,label')
          : null;
        cursorGlow.classList.toggle('is-hovering', Boolean(target));
      }, {passive:true});
      document.addEventListener('pointerleave', () => cursorGlow.classList.remove('is-visible'));
      document.addEventListener('pointerenter', () => cursorGlow.classList.add('is-visible'));
    }

    const header = document.querySelector('.site-header');
    const nav = document.getElementById('mainNav');
    const toggle = document.getElementById('menuToggle');

    // Give keyboard and screen-reader users a direct route past repeated navigation.
    if (header && !document.querySelector('.skip-link')) {
      const skip = document.createElement('a');
      skip.className = 'skip-link';
      skip.href = '#home';
      skip.textContent = 'Skip to main content';
      document.body.prepend(skip);
    }
    if (nav) nav.setAttribute('aria-label', 'Main navigation');
    if (toggle && nav) {
      toggle.setAttribute('aria-controls', 'mainNav');
      const closeMenu = () => {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      };
      nav.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', closeMenu));
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && nav.classList.contains('open')) {
          closeMenu();
          toggle.focus();
        }
      });
      document.addEventListener('click', event => {
        if (nav.classList.contains('open') && !nav.contains(event.target) && !toggle.contains(event.target)) closeMenu();
      });
    }

    // Highlight the section currently being viewed.
    if (nav && 'IntersectionObserver' in window) {
      const links = [...nav.querySelectorAll('a[href^="#"]')];
      const sections = links.map(link => document.querySelector(link.getAttribute('href'))).filter(Boolean);
      const observer = new IntersectionObserver(entries => {
        const visible = entries.filter(entry => entry.isIntersecting).sort((a,b) => b.intersectionRatio-a.intersectionRatio)[0];
        if (!visible) return;
        links.forEach(link => {
          if (link.getAttribute('href') === '#' + visible.target.id) link.setAttribute('aria-current','location');
          else link.removeAttribute('aria-current');
        });
      }, {rootMargin:'-18% 0px -62% 0px',threshold:[0,.15,.35,.6]});
      sections.forEach(section => observer.observe(section));
    }

    // A small, unobtrusive return-to-top control appears after scrolling.
    const back = document.createElement('button');
    back.type = 'button';
    back.id = 'janusBackToTop';
    back.setAttribute('aria-label','Back to top');
    back.title = 'Back to top';
    back.textContent = '↑';
    document.body.appendChild(back);
    const updateBack = () => back.classList.toggle('is-visible', window.scrollY > 600);
    window.addEventListener('scroll', updateBack, {passive:true});
    updateBack();
    back.addEventListener('click', () => window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));

    // Make long-form writing easier by showing a live character count.
    const description = document.querySelector('#entryForm textarea[name="description"]');
    if (description && !description.nextElementSibling?.classList.contains('janus-char-counter')) {
      const counter = document.createElement('small');
      counter.className = 'janus-char-counter';
      counter.setAttribute('aria-live','polite');
      const updateCounter = () => {
        const max = Number(description.maxLength) || 2000;
        counter.textContent = description.value.length + ' / ' + max + ' characters';
        counter.classList.toggle('near-limit', description.value.length >= max * .9);
      };
      description.insertAdjacentElement('afterend', counter);
      description.addEventListener('input', updateCounter);
      updateCounter();
    }

    // Support drag-and-drop as well as the existing native file picker.
    const fileInput = document.getElementById('designFile');
    const dropZone = fileInput?.closest('.upload-box');
    if (fileInput && dropZone) {
      ['dragenter','dragover'].forEach(type => dropZone.addEventListener(type, event => {
        event.preventDefault();
        dropZone.classList.add('is-dragover');
      }));
      ['dragleave','drop'].forEach(type => dropZone.addEventListener(type, event => {
        event.preventDefault();
        dropZone.classList.remove('is-dragover');
      }));
      dropZone.addEventListener('drop', event => {
        const files = event.dataTransfer?.files;
        if (!files?.length) return;
        try {
          const transfer = new DataTransfer();
          [...files].slice(0,1).forEach(file => transfer.items.add(file));
          fileInput.files = transfer.files;
          fileInput.dispatchEvent(new Event('change',{bubbles:true}));
        } catch (error) {
          const status = document.getElementById('formFeedback');
          if (status) status.textContent = 'Please use Browse to select your design file on this device.';
        }
      });
    }

    // Expose required state to assistive technology without changing validation logic.
    document.querySelectorAll('#entryForm [required]').forEach(field => field.setAttribute('aria-required','true'));
  });
})();


/* PHASE 2 — non-invasive interface enhancements.
   This file only enhances rendered UI. It does not submit requests or change backend rules. */
(() => {
  'use strict';
  const ready = fn => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded',fn,{once:true}) : fn();
  ready(() => {
    const make = (tag,attrs={},text='') => { const el=document.createElement(tag); Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v)); if(text) el.textContent=text; return el; };

    // Accessible image preview for public gallery entries.
    const lightbox=make('div',{class:'janus-lightbox',hidden:'',role:'dialog','aria-modal':'true','aria-label':'Design image preview'});
    const lightboxImage=make('img',{alt:'Expanded JANUS design'});
    const lightboxClose=make('button',{type:'button',class:'janus-lightbox-close','aria-label':'Close image preview'},'×');
    lightbox.append(lightboxImage,lightboxClose); document.body.append(lightbox);
    let previousFocus=null;
    const closeLightbox=()=>{lightbox.hidden=true;lightboxImage.removeAttribute('src');previousFocus?.focus?.();};
    lightboxClose.addEventListener('click',closeLightbox);
    lightbox.addEventListener('click',e=>{if(e.target===lightbox)closeLightbox();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!lightbox.hidden)closeLightbox();});
    const gallery=document.getElementById('janusGallery');
    const bindGalleryImages=()=>gallery?.querySelectorAll('.janus-gallery-card>img').forEach(img=>{
      if(img.dataset.previewBound)return; img.dataset.previewBound='1'; img.tabIndex=0; img.setAttribute('role','button'); img.setAttribute('aria-label','Preview '+(img.alt||'design'));
      const open=()=>{previousFocus=img;lightboxImage.src=img.currentSrc||img.src;lightboxImage.alt=img.alt;lightbox.hidden=false;lightboxClose.focus();};
      img.addEventListener('click',open);img.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
    });

    // Gallery search and category filters are built from the already-rendered approved entries.
    if(gallery){
      const tools=make('div',{class:'janus-gallery-tools','aria-label':'Filter gallery'});
      const search=make('input',{type:'search',placeholder:'Search designs or creators…','aria-label':'Search gallery'});
      const category=make('select',{'aria-label':'Filter by category'});
      category.append(make('option',{value:''},'ALL CATEGORIES'));
      tools.append(search,category);gallery.before(tools);
      const updateOptions=()=>{
        tools.hidden=!gallery.querySelector('.janus-gallery-card');
        const current=category.value;const values=[...new Set([...gallery.querySelectorAll('.janus-gallery-meta')].map(x=>x.textContent.trim()).filter(Boolean))].sort();
        category.replaceChildren(make('option',{value:''},'ALL CATEGORIES'));
        values.forEach(v=>category.append(make('option',{value:v},v)));
        if(values.includes(current))category.value=current;
      };
      const filter=()=>{
        const q=search.value.trim().toLowerCase(),cat=category.value;let shown=0;
        gallery.querySelectorAll('.janus-gallery-card').forEach(card=>{
          const text=card.textContent.toLowerCase(),cardCat=card.querySelector('.janus-gallery-meta')?.textContent.trim()||'';
          const visible=(!q||text.includes(q))&&(!cat||cardCat===cat);card.hidden=!visible;if(visible)shown++;
        });
        if(gallery.querySelector('.janus-gallery-card')&&shown===0&&!gallery.querySelector('.janus-empty-filter'))gallery.append(make('p',{class:'janus-empty-filter'},'No designs match your search. Try another keyword or category.'));
        if(shown>0)gallery.querySelector('.janus-empty-filter')?.remove();
      };
      search.addEventListener('input',filter);category.addEventListener('change',filter);
      const observer=new MutationObserver(()=>{updateOptions();filter();bindGalleryImages();});
      observer.observe(gallery,{childList:true,subtree:true});updateOptions();bindGalleryImages();
    }

    // Live visual upload progress mirrors the existing frontend status text; it does not alter upload logic.
    const feedback=document.getElementById('formFeedback');
    const form=document.getElementById('entryForm');
    if(feedback&&form){
      const progressWrap=make('div',{class:'janus-upload-progress','aria-hidden':'true'});
      const progressBar=make('span');progressWrap.append(progressBar);
      const progressLabel=make('small',{class:'janus-upload-progress-label','aria-live':'polite'});
      feedback.after(progressWrap,progressLabel);progressWrap.hidden=true;progressLabel.hidden=true;
      const sync=()=>{
        const match=feedback.textContent.match(/uploading your design\.\.\.\s*(\d+)%/i);
        const active=/upload|preparing|reconnect|checking upload/i.test(feedback.textContent);
        progressWrap.hidden=!active;progressLabel.hidden=!active;
        if(match){const n=Math.min(100,Math.max(0,Number(match[1])));progressBar.style.width=n+'%';progressLabel.textContent='UPLOAD PROGRESS · '+n+'%';}
        else if(active){progressBar.style.width='4%';progressLabel.textContent='PREPARING SECURE UPLOAD…';}
        else {progressBar.style.width='0%';progressLabel.textContent='';}
      };
      new MutationObserver(sync).observe(feedback,{childList:true,subtree:true,characterData:true});sync();
    }

    // Profile modal: close with Escape/backdrop and return focus to its trigger.
    const profile=document.getElementById('janusProfileModal');
    const profileTrigger=document.getElementById('janusOpenProfile');
    const profileClose=document.getElementById('janusProfileClose');
    const closeProfile=()=>{if(profile&&!profile.hidden){profile.hidden=true;profileTrigger?.focus();}};
    profileClose?.addEventListener('click',closeProfile);
    profile?.addEventListener('click',e=>{if(e.target===profile)closeProfile();});
    profileTrigger?.addEventListener('click',()=>{if(profile&&!profile.hidden)profileClose?.focus();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&profile&&!profile.hidden)closeProfile();});
    profile?.querySelector('[role="dialog"]')?.addEventListener('keydown',e=>{
      if(e.key!=='Tab')return;
      const items=[...profile.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(x=>!x.hidden);
      if(!items.length)return;const first=items[0],last=items[items.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    });

    // Admin application search and status filtering; all actions remain handled by the existing app.
    const adminList=document.getElementById('janusApplicationsList');
    if(adminList){
      const bar=make('div',{class:'janus-admin-tools','aria-label':'Filter applications'});
      const search=make('input',{type:'search',placeholder:'Search applicant, title, email or ID…','aria-label':'Search applications'});
      const status=make('select',{'aria-label':'Filter by application status'});
      ['ALL STATUSES','PENDING REVIEW','APPROVED','REJECTED'].forEach((v,i)=>status.append(make('option',{value:i?v:''},v)));
      bar.append(search,status);adminList.before(bar);
      const apply=()=>{
        bar.hidden=!adminList.querySelector('.janus-admin-card');
        const q=search.value.trim().toLowerCase(),s=status.value;let count=0;
        adminList.querySelectorAll('.janus-admin-card').forEach(card=>{
          const text=card.textContent.toLowerCase();const visible=(!q||text.includes(q))&&(!s||text.includes(s.toLowerCase()));card.hidden=!visible;if(visible)count++;
        });
        if(adminList.querySelector('.janus-admin-card')&&count===0&&!adminList.querySelector('.janus-empty-filter'))adminList.append(make('p',{class:'janus-empty-filter'},'No applications match these filters.'));
        if(count>0)adminList.querySelector('.janus-empty-filter')?.remove();
      };
      search.addEventListener('input',apply);status.addEventListener('change',apply);
      new MutationObserver(apply).observe(adminList,{childList:true,subtree:true});
    }

    // Give voting cards predictable image alt text and keyboard affordance without touching vote handlers.
    const voting=document.getElementById('janusVotingEntries');
    if(voting)new MutationObserver(()=>voting.querySelectorAll('.janus-voting-card>img').forEach(img=>{if(!img.hasAttribute('alt')||!img.alt)img.alt='JANUS competition entry';})).observe(voting,{childList:true,subtree:true});
  });
})();


/* JANUS cinematic text reveal — frontend only */
(() => {
  const initJanusTextReveal = () => {
    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const targets = document.querySelectorAll(
      'main h2, .team-heading h2, .about-layout h2'
    );
    if (!targets.length) return;
    if (reduceMotion || !('IntersectionObserver' in window)) {
      targets.forEach(el => el.classList.add('janus-text-visible'));
      return;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('janus-text-visible');
        observer.unobserve(entry.target);
      });
    }, {threshold:0.18, rootMargin:'0px 0px -35px 0px'});
    targets.forEach(el => {
      el.classList.add('janus-text-reveal');
      observer.observe(el);
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initJanusTextReveal, {once:true});
  } else {
    initJanusTextReveal();
  }
})();
