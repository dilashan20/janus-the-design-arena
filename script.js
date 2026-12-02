/* =========================================================
   JANUS — THE DESIGN ARENA
   FRONTEND V4.0 — RESUMABLE FILE UPLOAD
   ========================================================= */

const JANUS_BACKEND_URL =
  'https://script.google.com/macros/s/AKfycbzx5smDAE3g9o72FCa42xCDed73omazcSrH_1DJlw9D0-mOGmmsruOcC5kwo5CpcFrlvA/exec';

const MAX_FILE_SIZE = 50 * 1024 * 1024;
const CHUNK_SIZE = 1024 * 1024;
const REQUEST_TIMEOUT = 120000;

const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'psd', 'ai'];

const MIME_TYPES = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
  psd: 'image/vnd.adobe.photoshop',
  ai: 'application/postscript'
};

/* PRELOADER */
const preloader = document.getElementById('preloader');
window.addEventListener('load', () => {
  setTimeout(() => preloader?.classList.add('done'), 450);
});

/* MOBILE NAVIGATION */
const menuToggle = document.getElementById('menuToggle');
const mainNav = document.getElementById('mainNav');

menuToggle?.addEventListener('click', () => {
  if (!mainNav) return;
  const open = mainNav.classList.toggle('open');
  menuToggle.setAttribute('aria-expanded', String(open));
});

mainNav?.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => {
    mainNav.classList.remove('open');
    menuToggle?.setAttribute('aria-expanded', 'false');
  });
});

/* FORM ELEMENTS */
const entryForm = document.getElementById('entryForm');
const fileInput = document.getElementById('designFile');
const fileName = document.getElementById('fileName');
const formFeedback = document.getElementById('formFeedback');
let submissionPending = false;

function showJanusMessage(message) {
  if (!formFeedback) return;
  formFeedback.textContent = message;
  if (message) {
    formFeedback.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

function getFileExtension(file) {
  return file.name.split('.').pop().toLowerCase();
}

function validateDesignFile(file) {
  if (!file) throw new Error('Please select your design file.');

  const extension = getFileExtension(file);
  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    throw new Error('Supported formats: JPG, PNG, WEBP, PDF, PSD and AI.');
  }

  if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
    throw new Error('Your design file must be 50 MB or smaller.');
  }

  return extension;
}

function getFileMimeType(file) {
  const extension = getFileExtension(file);
  return MIME_TYPES[extension] || file.type || 'application/octet-stream';
}

/* FILE SELECTION VALIDATION */
fileInput?.addEventListener('change', () => {
  const file = fileInput.files?.[0];

  if (!file) {
    if (fileName) fileName.textContent = 'NO FILE SELECTED';
    return;
  }

  try {
    validateDesignFile(file);
    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
    if (fileName) fileName.textContent = file.name + ' — ' + sizeMB + ' MB';
    showJanusMessage('');
  } catch (error) {
    fileInput.value = '';
    if (fileName) fileName.textContent = 'INVALID FILE';
    showJanusMessage(error.message);
  }
});

/* HIDDEN BACKEND IFRAME */
let janusFrame = document.getElementById('janusBackendFrame');
if (!janusFrame) {
  janusFrame = document.createElement('iframe');
  janusFrame.id = 'janusBackendFrame';
  janusFrame.name = 'janusBackendFrame';
  janusFrame.hidden = true;
  document.body.appendChild(janusFrame);
}

/* SEND ONE REQUEST TO APPS SCRIPT */
function sendJanusRequest(payload) {
  return new Promise((resolve, reject) => {
    const requestId =
      'JANUS-' + Date.now() + '-' + Math.random().toString(36).slice(2, 12);

    payload.requestId = requestId;

    let finished = false;
    const backendForm = document.createElement('form');

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      clearTimeout(timeout);
      backendForm.remove();
    };

    const finish = (callback, value) => {
      if (finished) return;
      finished = true;
      cleanup();
      callback(value);
    };

    const onMessage = event => {
      const message = event.data;
      if (
        !message ||
        message.type !== 'JANUS_RESPONSE' ||
        message.requestId !== requestId
      ) return;

      const result = message.data || {};
      if (result.success) finish(resolve, result);
      else finish(reject, new Error(result.message || 'Backend request failed.'));
    };

    const timeout = setTimeout(() => {
      finish(reject, new Error('The server response timed out. Please retry after checking your application status.')); 
    }, REQUEST_TIMEOUT);

    window.addEventListener('message', onMessage);

    backendForm.method = 'POST';
    backendForm.action = JANUS_BACKEND_URL;
    backendForm.target = 'janusBackendFrame';
    backendForm.style.display = 'none';

    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'payload';
    input.value = JSON.stringify(payload);

    backendForm.appendChild(input);
    document.body.appendChild(backendForm);

    try {
      backendForm.submit();
    } catch (error) {
      finish(reject, error);
    }
  });
}

/* CONVERT ONE SMALL CHUNK TO BASE64 */
async function chunkToBase64(blob) {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const blockSize = 0x8000;

  for (let i = 0; i < bytes.length; i += blockSize) {
    const block = bytes.subarray(i, Math.min(i + blockSize, bytes.length));
    binary += String.fromCharCode(...block);
  }

  return btoa(binary);
}

/* COLLECT APPLICATION DETAILS */
function collectApplication(file) {
  const formData = new FormData(entryForm);

  return {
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
    mimeType: getFileMimeType(file),
    fileSize: file.size
  };
}

/* RESUMABLE UPLOAD */
async function uploadDesignFile(file, application) {
  const uploadId =
    'UPLOAD_' + Date.now() + '_' + Math.random().toString(36).slice(2, 12);

  showJanusMessage('Preparing your application and upload session...');

  const started = await sendJanusRequest({
    action: 'start',
    uploadId,
    application
  });

  const chunkSize = Number(started.chunkSize) || CHUNK_SIZE;
  let offset = 0;
  let recoveryAttempts = 0;

  while (offset < file.size) {
    const end = Math.min(offset + chunkSize, file.size);
    const chunk = file.slice(offset, end);
    const chunkData = await chunkToBase64(chunk);

    const progress = Math.min(99, Math.round((offset / file.size) * 100));
    showJanusMessage('Uploading your design... ' + progress + '%');

    try {
      const result = await sendJanusRequest({
        action: 'chunk',
        uploadId,
        start: offset,
        end,
        chunkData
      });

      recoveryAttempts = 0;

      if (result.complete) return result;
      offset = Number(result.nextOffset);

      if (!Number.isFinite(offset) || offset < end || offset > file.size) {
        throw new Error('The server returned an invalid upload position.');
      }
    } catch (uploadError) {
      recoveryAttempts++;

      if (recoveryAttempts > 4) {
        throw new Error(
          'Upload connection failed repeatedly. Please check your internet connection and try again.'
        );
      }

      showJanusMessage('Checking upload progress and reconnecting...');

      const status = await sendJanusRequest({
        action: 'status',
        uploadId
      });

      if (status.complete) return status;

      const serverOffset = Number(status.nextOffset);
      if (
        !Number.isFinite(serverOffset) ||
        serverOffset < 0 ||
        serverOffset > file.size
      ) {
        throw new Error('The upload progress could not be verified.');
      }

      offset = serverOffset;
    }
  }

  /* Ask Drive to confirm final status if final chunk response was delayed. */
  const finalStatus = await sendJanusRequest({
    action: 'status',
    uploadId
  });

  if (finalStatus.complete) return finalStatus;
  throw new Error('The upload has not been confirmed as complete.');
}

/* SUCCESS POPUP */
function createJanusSuccessPopup(registrationId) {
  document.getElementById('janusSuccessOverlay')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'janusSuccessOverlay';

  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '999999',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '20px',
    background: 'rgba(0,0,0,.90)',
    backdropFilter: 'blur(10px)'
  });

  const card = document.createElement('div');
  Object.assign(card.style, {
    width: '100%',
    maxWidth: '460px',
    padding: '38px 28px',
    textAlign: 'center',
    color: '#E5C778',
    background: '#101014',
    border: '1px solid #9D7B35',
    borderRadius: '18px',
    boxShadow: '0 25px 90px rgba(0,0,0,.7)'
  });

  const title = document.createElement('h2');
  title.textContent = 'APPLICATION RECEIVED!';
  title.style.letterSpacing = '1px';

  const description = document.createElement('p');
  description.textContent =
    'Your JANUS application and design file have been received successfully.';
  description.style.color = '#C6C2B8';
  description.style.lineHeight = '1.7';

  const label = document.createElement('p');
  label.textContent = 'YOUR REGISTRATION ID';
  label.style.fontSize = '11px';
  label.style.letterSpacing = '2px';

  const idBox = document.createElement('div');
  idBox.textContent = registrationId;
  Object.assign(idBox.style, {
    padding: '17px 12px',
    margin: '15px 0',
    overflowWrap: 'anywhere',
    color: '#F2D58C',
    background: '#24221D',
    border: '1px solid rgba(213,177,91,.35)',
    borderRadius: '9px',
    fontWeight: '800'
  });

  const copyButton = document.createElement('button');
  copyButton.type = 'button';
  copyButton.textContent = 'COPY REGISTRATION ID';
  Object.assign(copyButton.style, {
    width: '100%',
    padding: '15px',
    border: '0',
    borderRadius: '8px',
    background: 'linear-gradient(135deg,#E4C16B,#A77D2F)',
    color: '#17130B',
    fontWeight: '900',
    cursor: 'pointer'
  });

  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(registrationId);
      copyButton.textContent = 'COPIED SUCCESSFULLY ✓';
    } catch (error) {
      copyButton.textContent = 'PLEASE COPY THE ID MANUALLY';
    }
  });

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.textContent = 'CLOSE';
  Object.assign(closeButton.style, {
    marginTop: '15px',
    padding: '10px 20px',
    color: '#E5C778',
    background: 'transparent',
    border: '1px solid #9D7B35',
    cursor: 'pointer'
  });
  closeButton.addEventListener('click', () => overlay.remove());

  card.append(title, description, label, idBox, copyButton, closeButton);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
}

/* APPLICATION SUBMISSION */
entryForm?.addEventListener('submit', async event => {
  event.preventDefault();

  if (submissionPending || !entryForm.reportValidity()) return;

  const file = fileInput?.files?.[0];

  try {
    validateDesignFile(file);
  } catch (error) {
    showJanusMessage(error.message);
    return;
  }

  const submitButton = entryForm.querySelector('[type="submit"]');
  submissionPending = true;

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = 'UPLOADING... PLEASE WAIT';
  }

  try {
    const application = collectApplication(file);
    const result = await uploadDesignFile(file, application);

    if (!result.registrationId) {
      throw new Error('The server did not return a Registration ID.');
    }

    entryForm.reset();
    if (fileName) fileName.textContent = 'NO FILE SELECTED';
    showJanusMessage('Application successfully received.');
    createJanusSuccessPopup(result.registrationId);

  } catch (error) {
    showJanusMessage(
      error.message || 'Something went wrong. Please try again.'
    );
  } finally {
    submissionPending = false;
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.innerHTML = 'SUBMIT APPLICATION <span>↗</span>';
    }
  }
});

console.log('JANUS — THE DESIGN ARENA V4.0 initialized.');


/* JANUS GOOGLE SIGN-IN — SERVER-VERIFIED FRONTEND
   ID token and verified identity are held in memory only.
   Voting remains disabled until vote endpoints and rules are implemented. */
const JANUS_GOOGLE_CLIENT_ID =
  '418882039432-3sqil9i502bt0l8n21bcd29pp9ufs4ni.apps.googleusercontent.com';

let janusGoogleCredential = null;
let janusGoogleVerifiedUser = null;
let janusGoogleVerificationPending = false;

async function handleJanusGoogleCredential(response) {
  const status = document.getElementById('janusGoogleStatus');

  if (!response || !response.credential) {
    janusGoogleCredential = null;
    janusGoogleVerifiedUser = null;
    if (status) status.textContent = 'Google sign-in could not be completed. Please try again.';
    return;
  }

  janusGoogleCredential = response.credential;
  janusGoogleVerifiedUser = null;
  janusGoogleVerificationPending = true;

  if (status) status.textContent = 'Google account received. Verifying securely with JANUS server...';

  try {
    const result = await sendJanusRequest({
      action: 'verifyGoogleToken',
      credential: janusGoogleCredential
    });

    if (!result.verified || !result.email || !result.subject) {
      throw new Error('The JANUS server did not confirm this Google account.');
    }

    janusGoogleVerifiedUser = {
      email: result.email,
      displayName: result.displayName || '',
      picture: result.picture || '',
      subject: result.subject,
      isAdmin: result.isAdmin === true
    };

    if (status) {
      status.textContent = janusGoogleVerifiedUser.isAdmin
        ? 'Google account verified by JANUS. Admin identity confirmed. Voting remains closed until voting is enabled.'
        : 'Google account verified by JANUS. Voting remains closed until voting is enabled.';
    }

    window.dispatchEvent(new CustomEvent('janus:google-verified', {
      detail: {
        email: janusGoogleVerifiedUser.email,
        isAdmin: janusGoogleVerifiedUser.isAdmin
      }
    }));
  } catch (error) {
    janusGoogleCredential = null;
    janusGoogleVerifiedUser = null;
    if (status) {
      status.textContent = 'JANUS could not verify this Google account: ' +
        (error.message || 'Please sign in again.');
    }
    window.dispatchEvent(new CustomEvent('janus:google-verification-failed'));
  } finally {
    janusGoogleVerificationPending = false;
  }
}

function initialiseJanusGoogleSignIn() {
  const mount = document.getElementById('janusGoogleSignIn');
  const status = document.getElementById('janusGoogleStatus');

  if (!mount) return;

  if (!window.google?.accounts?.id) {
    if (status) {
      status.textContent = 'Google Sign-In is loading. Refresh this page if it does not appear.';
    }
    return;
  }

  window.google.accounts.id.initialize({
    client_id: JANUS_GOOGLE_CLIENT_ID,
    callback: handleJanusGoogleCredential,
    auto_select: false,
    cancel_on_tap_outside: true
  });

  window.google.accounts.id.renderButton(mount, {
    type: 'standard',
    theme: 'filled_black',
    size: 'large',
    text: 'signin_with',
    shape: 'rectangular',
    logo_alignment: 'left'
  });

  if (status) status.textContent = 'Sign in with your Google Account to verify your identity.';
}

window.addEventListener('load', () => {
  let attempts = 0;
  const waitForGoogle = () => {
    if (window.google?.accounts?.id) {
      initialiseJanusGoogleSignIn();
      return;
    }
    attempts++;
    if (attempts < 20) window.setTimeout(waitForGoogle, 250);
    else {
      const status = document.getElementById('janusGoogleStatus');
      if (status) status.textContent = 'Google Sign-In could not load. Please refresh and try again.';
    }
  };
  waitForGoogle();
});

console.log('JANUS Google Identity Services + server verification initialisation ready.');
