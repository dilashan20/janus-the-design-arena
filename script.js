
/* ==========================================
   JANUS — THE DESIGN ARENA
   FRONTEND JAVASCRIPT
   ========================================== */

// GOOGLE APPS SCRIPT BACKEND
const JANUS_BACKEND_URL =
  'https://script.google.com/macros/s/AKfycbzx5smDAE3g9o72FCa42xCDed73omazcSrH_1DJlw9D0-mOGmmsruOcC5kwo5CpcFrlvA/exec';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_FILE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf'
];


/* ==========================================
   STEP 01 — PRELOADER
   ========================================== */

const preloader = document.getElementById('preloader');

window.addEventListener('load', () => {
  setTimeout(() => {
    preloader?.classList.add('done');
  }, 450);
});


/* ==========================================
   STEP 02 — MOBILE NAVIGATION
   ========================================== */

const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');

menuToggle?.addEventListener('click', () => {
  const open = mainNav.classList.toggle('open');

  menuToggle.setAttribute(
    'aria-expanded',
    String(open)
  );
});

mainNav?.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => {
    mainNav.classList.remove('open');

    menuToggle?.setAttribute(
      'aria-expanded',
      'false'
    );
  });
});


/* ==========================================
   STEP 03 — APPLICATION FORM ELEMENTS
   ========================================== */

const entryForm = document.getElementById('entryForm');
const fileInput = document.getElementById('designFile');
const fileName = document.getElementById('fileName');
const formFeedback = document.getElementById('formFeedback');

let submissionPending = false;
let submissionTimeout = null;


/* ==========================================
   STEP 04 — FILE VALIDATION
   ========================================== */

fileInput?.addEventListener('change', () => {

  const file = fileInput.files?.[0];

  if (!file) {

    if (fileName) {
      fileName.textContent = 'NO FILE SELECTED';
    }

    return;
  }

  if (
    !ALLOWED_FILE_TYPES.includes(file.type) ||
    file.size > MAX_FILE_SIZE
  ) {

    fileInput.value = '';

    if (fileName) {
      fileName.textContent =
        'INVALID FILE — USE JPG, PNG, WEBP OR PDF UNDER 5 MB';
    }

    return;
  }

  if (fileName) {
    fileName.textContent = file.name;
  }

});


/* ==========================================
   STEP 05 — FILE TO BASE64
   ========================================== */

function readFileAsBase64(file) {

  return new Promise((resolve, reject) => {

    const reader = new FileReader();

    reader.onload = () => {

      const result = String(reader.result || '');

      const base64 = result.split(',')[1];

      if (!base64) {
        reject(new Error('Unable to process design file.'));
        return;
      }

      resolve(base64);

    };

    reader.onerror = () => {

      reject(
        new Error('Unable to read the selected design file.')
      );

    };

    reader.readAsDataURL(file);

  });

}


/* ==========================================
   STEP 06 — HIDDEN BACKEND IFRAME
   ========================================== */

let janusFrame = document.getElementById(
  'janusBackendFrame'
);

if (!janusFrame) {

  janusFrame = document.createElement('iframe');

  janusFrame.id = 'janusBackendFrame';
  janusFrame.name = 'janusBackendFrame';
  janusFrame.hidden = true;

  document.body.appendChild(janusFrame);

}


/* ==========================================
   STEP 07 — BACKEND RESPONSE HANDLER
   ========================================== */

window.addEventListener('message', event => {

  // Accept messages only from our backend iframe.
  if (
    event.source !== janusFrame.contentWindow ||
    event.data?.type !== 'JANUS_RESPONSE'
  ) {
    return;
  }

  if (!submissionPending) {
    return;
  }

  const result = event.data.data;

  submissionPending = false;

  if (submissionTimeout) {
    clearTimeout(submissionTimeout);
    submissionTimeout = null;
  }

  const submitButton = entryForm?.querySelector(
    '[type="submit"]'
  );

  if (submitButton) {
    submitButton.disabled = false;
  }

  if (result?.success) {

    if (formFeedback) {
      formFeedback.textContent =
        'APPLICATION RECEIVED! Registration ID: ' +
        result.registrationId;
    }

    entryForm?.reset();

    if (fileName) {
      fileName.textContent = 'NO FILE SELECTED';
    }

  } else {

    if (formFeedback) {
      formFeedback.textContent =
        result?.message ||
        'Application submission failed. Please try again.';
    }

  }

  formFeedback?.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest'
  });

});


/* ==========================================
   STEP 08 — APPLICATION SUBMISSION
   ========================================== */

entryForm?.addEventListener('submit', async event => {

  event.preventDefault();

  if (!entryForm.reportValidity()) {
    return;
  }

  if (submissionPending) {
    return;
  }

  const submitButton = entryForm.querySelector(
    '[type="submit"]'
  );

  const file = fileInput?.files?.[0];

  if (!file) {

    if (formFeedback) {
      formFeedback.textContent =
        'Please select your design file.';
    }

    return;
  }

  if (
    !ALLOWED_FILE_TYPES.includes(file.type) ||
    file.size > MAX_FILE_SIZE
  ) {

    if (formFeedback) {
      formFeedback.textContent =
        'Please upload JPG, PNG, WEBP or PDF under 5 MB.';
    }

    return;
  }

  try {

    if (submitButton) {
      submitButton.disabled = true;
    }

    if (formFeedback) {
      formFeedback.textContent =
        'Preparing your application...';
    }

    // Read selected design file.
    const fileData = await readFileAsBase64(file);

    // Read form fields.
    const formData = new FormData(entryForm);

    // Prepare backend payload.
    const payload = {

      fullName: formData.get('fullName') || '',

      email: formData.get('email') || '',

      country: formData.get('country') || '',

      ageRange: formData.get('ageRange') || '',

      designerName: formData.get('designerName') || '',

      portfolioLink: formData.get('portfolioLink') || '',

      socialMediaLink: formData.get('socialMediaLink') || '',

      category: formData.get('category') || '',

      designTitle: formData.get('designTitle') || '',

      description: formData.get('description') || '',

      fileName: file.name,

      mimeType: file.type,

      fileData: fileData

    };


    /* ======================================
       STEP 09 — SEND DATA TO GOOGLE APPS SCRIPT
       ====================================== */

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

    if (formFeedback) {
      formFeedback.textContent =
        'Submitting your application. Please wait...';
    }

    backendForm.submit();


    // Remove temporary form after submission.
    setTimeout(() => {
      backendForm.remove();
    }, 30000);


    /* ======================================
       STEP 10 — RESPONSE TIMEOUT
       ====================================== */

    submissionTimeout = setTimeout(() => {

      if (!submissionPending) {
        return;
      }

      submissionPending = false;

      if (submitButton) {
        submitButton.disabled = false;
      }

      if (formFeedback) {
        formFeedback.textContent =
          'No response received. Check your connection before trying again. Your submission status is unknown.';
      }

    }, 60000);


  } catch (error) {

    submissionPending = false;

    if (submissionTimeout) {
      clearTimeout(submissionTimeout);
      submissionTimeout = null;
    }

    if (submitButton) {
      submitButton.disabled = false;
    }

    if (formFeedback) {
      formFeedback.textContent =
        error.message ||
        'Something went wrong. Please try again.';
    }

  }

});


/* ==========================================
   JANUS FRONTEND INITIALIZED
   ========================================== */

console.log('JANUS — THE DESIGN ARENA initialized.');
