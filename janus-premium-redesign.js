/* JANUS premium polish — no changes to forms, auth, voting or admin logic. */
(() => {
  'use strict';
  const boot = () => {
    if (document.querySelector('.jr-progress')) return;
    const progress = document.createElement('div');
    progress.className = 'jr-progress';
    progress.setAttribute('aria-hidden','true');
    progress.innerHTML = '<i></i>';
    document.body.appendChild(progress);
    const bar = progress.firstElementChild;
    let ticking = false;
    const paint = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1,Math.max(0,window.scrollY / max)) : 0;
      bar.style.transform = 'scaleX(' + ratio + ')';
      ticking = false;
    };
    window.addEventListener('scroll',() => {
      if (!ticking) { requestAnimationFrame(paint); ticking = true; }
    },{passive:true});
    window.addEventListener('resize',paint,{passive:true});
    paint();

    const sections = [...document.querySelectorAll('main section[id],body>section[id]')];
    const links = [...document.querySelectorAll('.main-nav a[href^="#"]')];
    if ('IntersectionObserver' in window && sections.length && links.length) {
      const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          links.forEach(link => {
            const active = link.getAttribute('href') === '#' + entry.target.id;
            link.classList.toggle('is-current',active);
            if (active) link.setAttribute('aria-current','location');
            else link.removeAttribute('aria-current');
          });
        });
      },{rootMargin:'-28% 0px -62% 0px',threshold:0});
      sections.forEach(section => observer.observe(section));
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();