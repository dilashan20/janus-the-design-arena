/* JANUS UX ENHANCEMENTS — navigation, keyboard support and form guidance */
(() => {
  'use strict';
  const ready = callback => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', callback, {once:true});
    else callback();
  };
  ready(() => {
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
      toggle.addEventListener('click', () => {
        const expanded = toggle.getAttribute('aria-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(!expanded));
      });
      nav.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', closeMenu));
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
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
