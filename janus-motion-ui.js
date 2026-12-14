/* JANUS MOTION INTERACTIONS — progressive enhancement only; no backend or form hooks. */
(() => {
  'use strict';
  const ready = fn => document.readyState === 'loading'
    ? document.addEventListener('DOMContentLoaded',fn,{once:true}) : fn();
  ready(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const header = document.querySelector('.site-header');

    // Subtle header depth on scroll.
    const updateHeader = () => header?.classList.toggle('janus-scrolled',window.scrollY > 24);
    updateHeader();
    window.addEventListener('scroll',updateHeader,{passive:true});

    // Reveal only presentation content; forms, account panels and admin tools stay immediately usable.
    const revealTargets = document.querySelectorAll(
      '.about-layout,.principles article,.arena-heading,.award-card,.showcase-top,.gallery-placeholder,'+
      '.winners-section .winner-art,.winner-copy,.apply-copy,.entry-form,.team-card'
    );
    if (!reduce && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries,obs) => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in-view');
          obs.unobserve(entry.target);
        });
      },{threshold:.12,rootMargin:'0px 0px -36px 0px'});
      revealTargets.forEach((el,index) => {
        el.classList.add('janus-reveal');
        el.style.setProperty('--janus-reveal-delay',(index%3)*85+'ms');
        observer.observe(el);
      });
    }


    // Hidden JANUS Easter egg: hold the pointer over the hero title for two seconds.
    const heroTitle=document.querySelector('.hero-copy h1');
    if(heroTitle && finePointer && !reduce){
      heroTitle.classList.add('janus-secret-trigger');
      heroTitle.setAttribute('tabindex','0');
      heroTitle.setAttribute('aria-label','JANUS — discover a hidden detail');
      let secretTimer=0,secretCooldown=false;
      const revealSecret=()=>{
        if(secretCooldown || heroTitle.classList.contains('janus-secret-found')) return;
        heroTitle.classList.add('janus-secret-found');
        secretCooldown=true;
        window.setTimeout(()=>heroTitle.classList.remove('janus-secret-found'),4200);
        window.setTimeout(()=>{secretCooldown=false;},12000);
      };
      const startSecret=()=>{
        if(secretCooldown || heroTitle.classList.contains('janus-secret-found')) return;
        window.clearTimeout(secretTimer);
        secretTimer=window.setTimeout(revealSecret,2000);
      };
      const cancelSecret=()=>{
        window.clearTimeout(secretTimer);
      };
      heroTitle.addEventListener('pointerenter',startSecret);
      heroTitle.addEventListener('pointerleave',cancelSecret);
      heroTitle.addEventListener('focus',startSecret);
      heroTitle.addEventListener('blur',cancelSecret);
    }

    // Gentle cursor aura and card tilt are desktop-only and never intercept input.
    if (finePointer && !reduce) {
      const aura=document.createElement('div');
      aura.className='janus-cursor-aura';
      aura.setAttribute('aria-hidden','true');
      document.body.appendChild(aura);
      let frame=0,x=-500,y=-500;
      document.addEventListener('pointermove',event=>{
        if(event.pointerType!=='mouse') return;
        x=event.clientX;y=event.clientY;
        if(frame) return;
        frame=requestAnimationFrame(()=>{
          aura.style.left=x+'px';aura.style.top=y+'px';
          aura.classList.add('is-visible');frame=0;
        });
      },{passive:true});
      document.addEventListener('pointerleave',()=>aura.classList.remove('is-visible'));

      const cards=document.querySelectorAll('.award-card,.team-card,.janus-gallery-card,.janus-voting-card');
      cards.forEach(card=>{
        card.addEventListener('pointermove',event=>{
          if(event.pointerType!=='mouse') return;
          const rect=card.getBoundingClientRect();
          const px=(event.clientX-rect.left)/rect.width;
          const py=(event.clientY-rect.top)/rect.height;
          const rx=(.5-py)*3.2,ry=(px-.5)*3.2;
          card.style.transform='perspective(900px) rotateX('+rx.toFixed(2)+'deg) rotateY('+ry.toFixed(2)+'deg) translateY(-3px)';
        },{passive:true});
        card.addEventListener('pointerleave',()=>{card.style.transform='';});
      });
    }
  });
})();
