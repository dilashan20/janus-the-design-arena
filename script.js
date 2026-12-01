const preloader = document.getElementById('preloader');
window.addEventListener('load', () => setTimeout(() => preloader?.classList.add('done'), 450));

const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');
menuToggle?.addEventListener('click', () => {
  const open = mainNav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
});
mainNav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  mainNav.classList.remove('open');
  menuToggle?.setAttribute('aria-expanded', 'false');
}));

const fileInput = document.getElementById('designFile');
const fileName = document.getElementById('fileName');
fileInput?.addEventListener('change', () => {
  const file = fileInput.files?.[0];
  if (!file) { fileName.textContent = 'NO FILE SELECTED'; return; }
  const allowed = ['image/jpeg','image/png','image/webp','application/pdf'];
  if (!allowed.includes(file.type) || file.size > 10 * 1024 * 1024) {
    fileInput.value = '';
    fileName.textContent = 'INVALID FILE — USE JPG, PNG, WEBP OR PDF UNDER 10 MB';
    return;
  }
  fileName.textContent = file.name;
});

document.getElementById('entryForm')?.addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const feedback = document.getElementById('formFeedback');
  feedback.textContent = 'Preview complete. Your information has NOT been sent or stored. Secure registration and file upload will be activated after the Supabase backend is configured.';
  feedback.scrollIntoView({behavior:'smooth',block:'nearest'});
});