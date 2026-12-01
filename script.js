
const preloader = document.getElementById('preloader');

window.addEventListener('load', () => {
  setTimeout(() => preloader?.classList.add('done'), 450);
});

// Mobile navigation
const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');

menuToggle?.addEventListener('click', () => {
  const open = mainNav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
});

mainNav?.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => {
    mainNav.classList.remove('open');
    menuToggle?.setAttribute('aria-expanded', 'false');
  });
});

// JANUS backend URL
// Replace this after deploying the Google Apps Script Web App.
const JANUS_BACKEND_URL = 'PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE';

const form = document.getElementById('entryForm');
const fileInput = document.getElementById('designFile');
const fileName = document.getElementById('fileName');
const feedback = document.getElementById('formFeedback');

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const allowedTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf'
];

// File validation
fileInput?.addEventListener('change', () => {
  const file = fileInput.files?.[0];

  if (!file) {
    if (fileName) fileName.textContent = 'NO FILE SELECTED';
    return;
  }

  if (!allowedTypes.includes(file.type) || file.size > MAX_FILE_SIZE) {
    fileInput.value = '';

    if (fileName) {
      fileName.textContent =
        'INVALID FILE — USE JPG, PNG, WEBP OR PDF UNDER 5 MB';
    }

    return;
  }

  if (fileName) fileName.textContent = file.name;
});

// Convert selected file to Base64
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.split(',')[1] || '');
    };

    reader.onerror = () => reject(
      new Error('Unable to read the selected design file.')
    );

    reader.readAsDataURL(file);
  });
}

// Create hidden iframe for Apps Script response
let janusFrame = document.getElementById('janusBackendFrame');

if (!janusFrame) {
  janusFrame = document.createElement('iframe');
  janusFrame.id = 'janusBackendFrame';
  janusFrame.name = 'janusBackendFrame';
  janusFrame.hidden = true;
  document.body.appendChild(janusFrame);
}

// Receive backend response
let submissionPending = false;

window.addEventListener('message', event => {
  if (
    event.source !== janusFrame.contentWindow ||
    event.data?.type !== 'JANUS_RESPONSE'
  ) {
    return;
  }

  const result = event.data.data;

  if (!submissionPending) return;

  submissionPending = false;

  const submitButton = form?.querySelector('[type="submit"]');

  if (submitButton) submitButton.disabled = false;

  if (result?.success) {
    feedback.textContent =
      `APPLICATION RECEIVED! Your Registration ID is ${result.registrationId}.`;

    form.reset();

    if (fileName) fileName.textContent = 'NO FILE SELECTED';
  } else {
    feedback.textContent =
      result?.message || 'Submission failed. Please try again.';
  }

  feedback?.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest'
  });
});

// Application submission
form?.addEventListener('submit', async event => {
  event.preventDefault();

  if (!form.reportValidity()) return;

  if (
    !JANUS_BACKEND_URL.startsWith('https://script.google.com/macros/s/') ||
    JANUS_BACKEND_URL.includes('PASTE_YOUR')
  ) {
    feedback.textContent =
      'Backend is not connected yet. Complete the Google Apps Script deployment first.';
    return;
  }

  const file = fileInput?.files?.[0];

  if (!file) {
    feedback.textContent = 'Please select your design file.';
    return;
  }

  if (!allowedTypes.includes(file.type) || file.size > MAX_FILE_SIZE) {
    feedback.textContent =
      'Please select a JPG, PNG, WEBP or PDF file under 5 MB.';
    return;
  }

  const submitButton = form.querySelector('[type="submit"]');

  try {
    if (submitButton) submitButton.disabled = true;

    feedback.textContent = 'Preparing your application...';

    const fileData = await readFileAsBase64(file);
    const formData = new FormData(form);

    const payload = {
      fullName: formData.get('fullName') || '',
      email: formData.get('email') || '',
      country: formData.get('country') || '',
      ageRange: formData.get('ageRange') || '',
      designerName: formData.get('designerName') || '',
      category: formData.get('category') || '',
      designTitle: formData.get('designTitle') || '',
      description: formData.get('description') || '',
      portfolioLink: formData.get('portfolioLink') || '',
      socialMediaLink: formData.get('socialMediaLink') || '',
      fileName: file.name,
      mimeType: file.type,
      fileData: fileData
    };

    const backendForm = document.createElement('form');

    backendForm.method = 'POST';
    backendForm.action = JANUS_BACKEND_URL;
    backendForm.target = 'janusBackendFrame';
    backendForm.style.display = 'none';

    const payloadInput = document.createElement('input');

    payloadInput.type = 'hidden';
    payloadInput.name = 'payload';
    payloadInput.value = JSON.stringify(payload);

    backendForm.appendChild(payloadInput);
    document.body.appendChild(backendForm);

    submissionPending = true;
    feedback.textContent = 'Submitting your application...';

    backendForm.submit();

    setTimeout(() => backendForm.remove(), 30000);

    // Keep the button disabled until the backend responds.
    // A timeout prevents an indefinitely locked form.
    setTimeout(() => {
      if (!submissionPending) return;

      submissionPending = false;

      if (submitButton) submitButton.disabled = false;

      feedback.textContent =
        'No response received. Please check your connection and try again.';
    }, 60000);

  } catch (error) {
    submissionPending = false;

    if (submitButton) submitButton.disabled = false;

    feedback.textContent =
      error.message || 'Something went wrong. Please try again.';
  }
});
