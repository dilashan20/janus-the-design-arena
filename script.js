
/* =====================================================
   JANUS — THE DESIGN ARENA
   FRONTEND JAVASCRIPT — VERSION 3.0
   ===================================================== */

const JANUS_BACKEND_URL =
  'https://script.google.com/macros/s/AKfycbzx5smDAE3g9o72FCa42xCDed73omazcSrH_1DJlw9D0-mOGmmsruOcC5kwo5CpcFrlvA/exec';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_FILE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf'
];

const JANUS_TIMEOUT = 90000;


/* =====================================================
   STEP 01 — PRELOADER
   ===================================================== */

const preloader = document.getElementById('preloader');

window.addEventListener('load', () => {
  setTimeout(() => {
    preloader?.classList.add('done');
  }, 450);
});


/* =====================================================
   STEP 02 — MOBILE NAVIGATION
   ===================================================== */

const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');

menuToggle?.addEventListener('click', () => {

  if (!mainNav) return;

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


/* =====================================================
   STEP 03 — FORM ELEMENTS
   ===================================================== */

const entryForm = document.getElementById('entryForm');
const fileInput = document.getElementById('designFile');
const fileName = document.getElementById('fileName');
const formFeedback = document.getElementById('formFeedback');

let submissionPending = false;
let submissionTimeout = null;
let currentRequestId = null;
let temporaryBackendForm = null;


/* =====================================================
   STEP 04 — SUCCESS POPUP DESIGN
   ===================================================== */

function installJanusPopupStyles() {

  if (document.getElementById('janusPopupStyles')) {
    return;
  }

  const style = document.createElement('style');

  style.id = 'janusPopupStyles';

  style.textContent = `
    #janusSuccessOverlay {
      position: fixed;
      inset: 0;
      z-index: 999999;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(0, 0, 0, 0.88);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
    }

    #janusSuccessOverlay.active {
      display: flex;
      animation: janusFadeIn .3s ease forwards;
    }

    .janus-success-card {
      position: relative;
      width: 100%;
      max-width: 460px;
      padding: 38px 28px;
      text-align: center;
      background:
        radial-gradient(
          circle at top,
          rgba(190, 151, 65, .15),
          transparent 55%
        ),
        #101014;
      border: 1px solid #9D7B35;
      border-radius: 18px;
      box-shadow: 0 25px 90px rgba(0,0,0,.7);
      animation: janusPopupIn .45s ease forwards;
    }

    .janus-success-icon {
      width: 76px;
      height: 76px;
      margin: 0 auto 22px;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #D5B15B;
      border-radius: 50%;
      color: #E6C879;
      font-size: 38px;
      box-shadow: 0 0 30px rgba(213,177,91,.2);
    }

    .janus-success-title {
      margin: 0 0 12px;
      color: #E5C778;
      font-family: inherit;
      font-size: clamp(22px, 5vw, 30px);
      font-weight: 800;
      letter-spacing: 1.5px;
    }

    .janus-success-description {
      margin: 0 0 28px;
      color: #C6C2B8;
      font-size: 14px;
      line-height: 1.7;
    }

    .janus-id-label {
      margin-bottom: 10px;
      color: #C7A75A;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 2px;
    }

    .janus-id-box {
      padding: 17px 12px;
      margin-bottom: 16px;
      overflow-wrap: anywhere;
      color: #F2D58C;
      background: #24221D;
      border: 1px solid rgba(213,177,91,.35);
      border-radius: 9px;
      font-size: 17px;
      font-weight: 800;
      letter-spacing: 1px;
    }

    .janus-copy-button {
      width: 100%;
      padding: 16px;
      border: 0;
      border-radius: 8px;
      background: linear-gradient(135deg, #E4C16B, #A77D2F);
      color: #17130B;
      font-size: 13px;
      font-weight: 900;
      letter-spacing: 1px;
      cursor: pointer;
      transition: .2s ease;
    }

    .janus-copy-button:hover {
      filter: brightness(1.12);
      transform: translateY(-2px);
    }

    .janus-copy-button:disabled {
      opacity: .7;
      cursor: default;
    }

    .janus-save-note {
      margin-top: 18px;
      color: #AAA59A;
      font-size: 11px;
      line-height: 1.6;
    }

    .janus-close-button {
      position: absolute;
      top: 12px;
      right: 15px;
      width: 36px;
      height: 36px;
      border: 0;
      background: transparent;
      color: #B9B2A2;
      font-size: 26px;
      cursor: pointer;
    }

    .janus-close-button:hover {
      color: #E5C778;
    }

    @keyframes janusFadeIn {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    @keyframes janusPopupIn {
      from {
        opacity: 0;
        transform: translateY(25px) scale(.96);
      }
      to {
        opacity: 1;
        transform: translateY(0) scale(1);
      }
    }

    @media(max-width:480px) {
      .janus-success-card {
        padding: 34px 20px;
      }

      .janus-id-box {
        font-size: 14px;
      }
    }
  `;

  document.head.appendChild(style);

}


/* =====================================================
   STEP 05 — CREATE SUCCESS POPUP
   ===================================================== */

function createJanusSuccessPopup() {

  if (document.getElementById('janusSuccessOverlay')) {
    return;
  }

  installJanusPopupStyles();

  const overlay = document.createElement('div');

  overlay.id = 'janusSuccessOverlay';

  overlay.innerHTML = `
    <div
      class="janus-success-card"
      role="dialog"
      aria-modal="true"
      aria-labelledby="janusSuccessTitle"
    >

      <button
        type="button"
        class="janus-close-button"
        id="janusClosePopup"
        aria-label="Close"
      >&times;</button>

      <div class="janus-success-icon">✓</div>

      <h2
        class="janus-success-title"
        id="janusSuccessTitle"
      >
        APPLICATION RECEIVED!
      </h2>

      <p class="janus-success-description">
        Welcome to JANUS — THE DESIGN ARENA.
        Your application has been successfully submitted.
      </p>

      <div class="janus-id-label">
        YOUR REGISTRATION ID
      </div>

      <div
        class="janus-id-box"
        id="janusRegistrationId"
      ></div>

      <button
        type="button"
        class="janus-copy-button"
        id="janusCopyId"
      >
        COPY REGISTRATION ID
      </button>

      <p
        class="janus-save-note"
        id="janusCopyNote"
      >
        Please save your Registration ID for future reference.
      </p>

    </div>
  `;

  document.body.appendChild(overlay);

  document.getElementById('janusClosePopup')
    ?.addEventListener('click', closeJanusSuccessPopup);

  document.getElementById('janusCopyId')
    ?.addEventListener('click', copyJanusRegistrationId);

  overlay.addEventListener('click', event => {

    if (event.target === overlay) {
      closeJanusSuccessPopup();
    }

  });

}


/* =====================================================
   STEP 06 — SHOW SUCCESS POPUP
   ===================================================== */

function showJanusSuccessPopup(registrationId) {

  if (!registrationId) {
    showJanusError(
      'The server did not return a Registration ID. Please contact JANUS support.'
    );
    return;
  }

  createJanusSuccessPopup();

  const overlay = document.getElementById(
    'janusSuccessOverlay'
  );

  const idElement = document.getElementById(
    'janusRegistrationId'
  );

  const copyNote = document.getElementById(
    'janusCopyNote'
  );

  if (idElement) {
    idElement.textContent = registrationId;
  }

  if (copyNote) {
    copyNote.textContent =
      'Please save your Registration ID for future reference.';
  }

  overlay?.classList.add('active');

  document.body.style.overflow = 'hidden';

}


function closeJanusSuccessPopup() {

  const overlay = document.getElementById(
    'janusSuccessOverlay'
  );

  overlay?.classList.remove('active');

  document.body.style.overflow = '';

}


/* =====================================================
   STEP 07 — COPY REGISTRATION ID
   ===================================================== */

async function copyJanusRegistrationId() {

  const idElement = document.getElementById(
    'janusRegistrationId'
  );

  const copyButton = document.getElementById(
    'janusCopyId'
  );

  const copyNote = document.getElementById(
    'janusCopyNote'
  );

  const registrationId =
    idElement?.textContent?.trim();

  if (!registrationId) return;

  try {

    if (navigator.clipboard && window.isSecureContext) {

      await navigator.clipboard.writeText(
        registrationId
      );

    } else {

      const temporaryInput =
        document.createElement('textarea');

      temporaryInput.value = registrationId;

      temporaryInput.style.position = 'fixed';
      temporaryInput.style.opacity = '0';

      document.body.appendChild(temporaryInput);

      temporaryInput.select();

      const copied = document.execCommand('copy');

      temporaryInput.remove();

      if (!copied) {
        throw new Error('Copy failed.');
      }

    }

    if (copyButton) {
      copyButton.textContent = 'COPIED SUCCESSFULLY ✓';
      copyButton.disabled = true;
    }

    if (copyNote) {
      copyNote.textContent =
        'Your Registration ID has been copied successfully.';
    }

  } catch (error) {

    if (copyNote) {
      copyNote.textContent =
        'Copy failed. Please select and copy your Registration ID manually.';
    }

  }

}


/* =====================================================
   STEP 08 — ERROR MESSAGE
   ===================================================== */

function showJanusError(message) {

  if (formFeedback) {
    formFeedback.textContent = message;
  }

  formFeedback?.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest'
  });

}


/* =====================================================
   STEP 09 — FILE VALIDATION
   ===================================================== */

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

    showJanusError(
      'Please select JPG, PNG, WEBP or PDF under 5 MB.'
    );

    return;
  }

  if (fileName) {
    fileName.textContent = file.name;
  }

});


/* =====================================================
   STEP 10 — FILE TO BASE64
   ===================================================== */

function readFileAsBase64(file) {

  return new Promise((resolve, reject) => {

    const reader = new FileReader();

    reader.onload = () => {

      const result = String(reader.result || '');

      const base64 = result.split(',')[1];

      if (!base64) {
        reject(
          new Error('Unable to process design file.')
        );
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


/* =====================================================
   STEP 11 — HIDDEN BACKEND IFRAME
   ===================================================== */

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


/* =====================================================
   STEP 12 — BACKEND RESPONSE HANDLER
   ===================================================== */

window.addEventListener('message', event => {

  const message = event.data;

  if (
    !message ||
    message.type !== 'JANUS_RESPONSE'
  ) {
    return;
  }

  // Match the unique ID of the active submission.
  if (
    !submissionPending ||
    !currentRequestId ||
    message.requestId !== currentRequestId
  ) {
    return;
  }

  const result = message.data;

  submissionPending = false;

  currentRequestId = null;

  if (submissionTimeout) {
    clearTimeout(submissionTimeout);
    submissionTimeout = null;
  }

  if (temporaryBackendForm) {
    temporaryBackendForm.remove();
    temporaryBackendForm = null;
  }

  const submitButton = entryForm?.querySelector(
    '[type="submit"]'
  );

  if (submitButton) {
    submitButton.disabled = false;
  }

  if (result?.success) {

    entryForm?.reset();

    if (fileName) {
      fileName.textContent = 'NO FILE SELECTED';
    }

    if (formFeedback) {
      formFeedback.textContent =
        'Application successfully received.';
    }

    showJanusSuccessPopup(
      result.registrationId
    );

  } else {

    showJanusError(
      result?.message ||
      'Application submission failed. Please try again.'
    );

  }

});


/* =====================================================
   STEP 13 — APPLICATION SUBMISSION
   ===================================================== */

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

    showJanusError(
      'Please select your design file.'
    );

    return;
  }

  if (
    !ALLOWED_FILE_TYPES.includes(file.type) ||
    file.size > MAX_FILE_SIZE
  ) {

    showJanusError(
      'Please upload JPG, PNG, WEBP or PDF under 5 MB.'
    );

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

    const fileData = await readFileAsBase64(file);

    const formData = new FormData(entryForm);

    // Unique ID to match the backend response.
    currentRequestId =
      'JANUS-REQUEST-' +
      Date.now() +
      '-' +
      Math.random().toString(36).slice(2, 12);

    const payload = {

      requestId: currentRequestId,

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

    temporaryBackendForm = backendForm;

    submissionPending = true;

    if (formFeedback) {
      formFeedback.textContent =
        'Submitting your application. Please wait...';
    }

    // Start timeout BEFORE sending.
    submissionTimeout = setTimeout(() => {

      if (!submissionPending) return;

      submissionPending = false;

      currentRequestId = null;

      if (submitButton) {
        submitButton.disabled = false;
      }

      showJanusError(
        'The server response was not received. Your submission status is unknown. Check Google Sheets before trying again.'
      );

    }, JANUS_TIMEOUT);

    backendForm.submit();

  } catch (error) {

    submissionPending = false;

    currentRequestId = null;

    if (submissionTimeout) {
      clearTimeout(submissionTimeout);
      submissionTimeout = null;
    }

    if (temporaryBackendForm) {
      temporaryBackendForm.remove();
      temporaryBackendForm = null;
    }

    const submitButton = entryForm.querySelector(
      '[type="submit"]'
    );

    if (submitButton) {
      submitButton.disabled = false;
    }

    showJanusError(
      error.message ||
      'Something went wrong. Please try again.'
    );

  }

});


/* =====================================================
   JANUS FRONTEND INITIALIZED
   ===================================================== */

console.log(
  'JANUS — THE DESIGN ARENA V3.0 initialized.'
);
