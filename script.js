/* =========================================================
   JANUS — THE DESIGN ARENA
   FRONTEND V5.9 — JANUS ACCOUNT FLOW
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

/* SEND REQUESTS THROUGH ISOLATED HIDDEN IFRAMES
   Each request gets its own target so independent JANUS operations can run
   concurrently without replacing another request's response document. */
function sendJanusRequestNow(payload) {
  return new Promise((resolve, reject) => {
    const requestId =
      'JANUS-' + Date.now() + '-' + Math.random().toString(36).slice(2, 12);
    const frameName = 'janusFrame_' + requestId.replace(/[^a-zA-Z0-9_]/g, '');

    if (janusAccountToken && !['janusAccountLogin','janusAccountSignup','janusAccountGoogleLogin','verifyGoogleToken','submitVote'].includes(payload.action)) {
      payload.accountToken = janusAccountToken;
    }
    payload.requestId = requestId;

    let finished = false;
    const diagnosticAction = String(payload.action || 'unknown');
    console.info('[JANUS DIAG] Request started', {
      action: diagnosticAction,
      requestId,
      frameName
    });

    const backendForm = document.createElement('form');
    const requestFrame = document.createElement('iframe');
    requestFrame.name = frameName;
    requestFrame.title = 'JANUS secure request';
    requestFrame.hidden = true;

    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      clearTimeout(timeout);
      backendForm.remove();
      requestFrame.remove();
    };

    const finish = (callback, value) => {
      if (finished) return;
      finished = true;
      cleanup();
      callback(value);
    };

    const onMessage = event => {
      const message = event.data;
      // Diagnostic logging deliberately excludes response data and credentials.
      if (message && (message.type === 'JANUS_RESPONSE' || String(message.requestId || '').startsWith('JANUS-'))) {
        console.info('[JANUS DIAG] Message observed', {
          action: diagnosticAction,
          expectedRequestId: requestId,
          receivedType: message.type || null,
          receivedRequestId: message.requestId || null,
          requestIdMatches: message.requestId === requestId,
          origin: event.origin || 'unknown',
          sourceMatchesFrame: event.source === requestFrame.contentWindow
        });
      }

      // Apps Script may serve the HTML response through a redirected
      // googleusercontent iframe. Validate the unpredictable per-request ID
      // rather than relying on WindowProxy identity across that redirect.
      if (
        !message ||
        message.type !== 'JANUS_RESPONSE' ||
        message.requestId !== requestId
      ) return;

      const result = message.data || {};
      console.info('[JANUS DIAG] Matching response received', {
        action: diagnosticAction,
        requestId,
        success: result.success === true
      });
      if (result.success) finish(resolve, result);
      else finish(reject, new Error(result.message || 'Backend request failed.'));
    };

    requestFrame.addEventListener('load', () => {
      console.info('[JANUS DIAG] Response iframe loaded', {
        action: diagnosticAction,
        requestId
      });
    });

    const timeout = setTimeout(() => {
      console.error('[JANUS DIAG] Request timed out waiting for matching response', {
        action: diagnosticAction,
        requestId,
        timeoutMs: REQUEST_TIMEOUT
      });
      finish(reject, new Error('The server response timed out. Please retry after checking your application status.'));
    }, REQUEST_TIMEOUT);

    window.addEventListener('message', onMessage);

    backendForm.method = 'POST';
    backendForm.action = JANUS_BACKEND_URL;
    backendForm.target = frameName;
    backendForm.style.display = 'none';

    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'payload';
    input.value = JSON.stringify(payload);

    backendForm.appendChild(input);
    document.body.append(requestFrame, backendForm);

    try {
      backendForm.submit();
    } catch (error) {
      finish(reject, error);
    }
  });
}

function sendJanusRequest(payload) {
  return sendJanusRequestNow(payload);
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

console.log('JANUS — THE DESIGN ARENA V5.8 initialized.');


/* JANUS GOOGLE SIGN-IN — GLOBAL FRONTEND GATE + SERVER VERIFICATION
   ID token and verified identity are held in memory only. */
const JANUS_GOOGLE_CLIENT_ID =
  '418882039432-3sqil9i502bt0l8n21bcd29pp9ufs4ni.apps.googleusercontent.com';

let janusGoogleCredential = null;
let janusGoogleVerifiedUser = null;
let janusGoogleVerificationPending = false;
let janusAccountToken = localStorage.getItem('janusAccountToken') || '';
let janusCurrentProfile = null;
let janusProfileCacheAt = 0;
let janusPendingGoogleCredential = null;
let janusGoogleIntent = 'voting';

async function handleJanusGoogleCredential(response) {
  if (!response || !response.credential) {
    janusSetText('janusGoogleStatus', 'Google sign-in could not be completed. Please try again.');
    janusSetText('janusAdminStatus', 'Google sign-in could not be completed. Please try again.');
    return;
  }
  janusGoogleCredential = response.credential;
  janusGoogleVerificationPending = true;

  if (janusGoogleIntent === 'voting') {
    try {
      const parts = response.credential.split('.');
      if (parts.length !== 3) throw new Error('Invalid Google credential.');
      const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(decodeURIComponent(Array.prototype.map.call(atob(encoded), c =>
        '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')));
      if (!payload.email || String(payload.email_verified).toLowerCase() !== 'true' || !payload.sub) {
        throw new Error('Google account email could not be verified.');
      }
      janusGoogleVerifiedUser = {
        email: String(payload.email).toLowerCase(),
        displayName: String(payload.name || ''),
        subject: String(payload.sub),
        isAdmin: String(payload.email).toLowerCase() === 'dilshantech2023@gmail.com'
      };
      janusSetText('janusGoogleStatus', 'Google account verified: ' + janusGoogleVerifiedUser.email);
      window.dispatchEvent(new CustomEvent('janus:google-verified', {
        detail: { email: janusGoogleVerifiedUser.email, isAdmin: janusGoogleVerifiedUser.isAdmin, purpose: 'voting' }
      }));
      loadJanusVoting();
    } catch (error) {
      janusGoogleVerifiedUser = null;
      janusGoogleCredential = null;
      janusSetText('janusGoogleStatus', error.message || 'Google verification failed. Please try again.');
    } finally { janusGoogleVerificationPending = false; }
    return;
  }

  if (janusGoogleIntent === 'admin') {
    janusSetText('janusAdminStatus', 'Verifying the administrator Google Account…');
    try {
      const login = await sendJanusRequest({ action: 'janusAccountGoogleLogin', credential: response.credential });
      if (!login || !login.profile || login.profile.isAdmin !== true) {
        throw new Error('This Google Account is not authorised to manage JANUS.');
      }
      completeJanusAccountLogin(login);
      const section = document.getElementById('admin');
      if (section) section.hidden = false;
      await loadJanusAdminDashboard();
    } catch (error) {
      janusAccountToken = '';
      localStorage.removeItem('janusAccountToken');
      janusGoogleVerifiedUser = null;
      janusSetText('janusAdminStatus', error.message || 'Administrator sign-in failed.');
    } finally { janusGoogleVerificationPending = false; }
    return;
  }
  janusGoogleVerificationPending = false;
  janusGoogleCredential = null;
}

function completeJanusAccountLogin(result) {
  if (!result || !result.accountToken || !result.profile) throw new Error('JANUS did not return a valid account session.');
  janusAccountToken = result.accountToken;
  localStorage.setItem('janusAccountToken', janusAccountToken);
  janusCurrentProfile = { ...result.profile };
  if (!janusCurrentProfile.photoDataUrl) {
    janusCurrentProfile.photoDataUrl = readJanusCachedProfilePhoto(janusCurrentProfile.email);
  }
  janusProfileCacheAt = 0; // Fetch complete details/photo immediately after authentication.
  renderJanusProfileData(janusCurrentProfile);
  // Queue the authenticated profile refresh before optional gallery/voting requests.
  loadJanusProfile().catch(error => console.warn('[JANUS] Initial profile refresh failed:', error));
  janusGoogleVerifiedUser = {
    email: result.profile.email,
    displayName: result.profile.displayName || '',
    subject: '',
    isAdmin: result.profile.isAdmin === true
  };
  const gate = document.getElementById('janus-auth-gate');
  if (gate) gate.hidden = true;
  const controls = document.getElementById('janusAccountControls');
  if (controls) controls.hidden = false;
  const greeting = document.getElementById('janusAccountGreeting');
  if (greeting) greeting.textContent = result.profile.displayName || result.profile.email;
  updateJanusProfileAvatars(result.profile.photoDataUrl || '', result.profile.displayName || result.profile.email || 'J');
  const profileAdminButton = document.getElementById('janusProfileAdminDashboard');
  if (profileAdminButton) profileAdminButton.hidden = !(result.profile.isAdmin === true && Boolean(janusAccountToken));
  const profileIdentity = document.getElementById('janusProfileIdentity');
  if (profileIdentity) profileIdentity.textContent = (result.profile.displayName || 'JANUS member') + ' · ' + result.profile.email;
  ['janusGoogleSignIn','janusAdminGoogleSignIn'].forEach(id => document.getElementById(id)?.replaceChildren());
  const status = document.getElementById('janusGoogleStatus');
  if (status) status.textContent = 'JANUS account verified: ' + result.profile.email;
  const globalStatus = document.getElementById('janusGlobalAuthStatus');
  if (globalStatus) globalStatus.textContent = 'Welcome back to JANUS.';
  window.dispatchEvent(new CustomEvent('janus:google-verified', { detail: { email: result.profile.email, isAdmin: result.profile.isAdmin === true, purpose: 'admin' } }));
}

function renderJanusGoogleButton() {
  if (!window.google?.accounts?.id) return;
  const mount = document.getElementById('janusGlobalGoogleSignIn');
  if (!mount) return;
  mount.replaceChildren();
  window.google.accounts.id.renderButton(mount, {
    type: 'standard',
    theme: 'filled_black',
    size: 'large',
    text: janusGoogleIntent === 'signup' ? 'continue_with' : 'signin_with',
    shape: 'pill',
    logo_alignment: 'left',
    width: 270
  });
  const caption = document.getElementById('janusGoogleButtonCaption');
  if (caption) caption.textContent = janusGoogleIntent === 'signup'
    ? 'VERIFY WITH GOOGLE · ACCOUNT REGISTRATION'
    : 'JANUS SECURE ACCESS · GOOGLE SIGN-IN';
  const dividerLabel = document.querySelector('.janus-auth-divider span');
  if (dividerLabel) dividerLabel.textContent = janusGoogleIntent === 'signup'
    ? 'VERIFY YOUR IDENTITY'
    : 'OR CONTINUE WITH';
}

function showJanusAuthTab(tab) {
  const isLogin = tab === 'login';
  janusGoogleIntent = isLogin ? 'login' : 'signup';
  janusPendingGoogleCredential = null;
  const loginForm = document.getElementById('janusAccountLoginForm');
  const signupPanel = document.getElementById('janusGoogleSignupPanel');
  const googleArea = document.querySelector('.janus-google-area');
  document.querySelector('.janus-account-card')?.classList.toggle('janus-signup-mode', !isLogin);
  if (loginForm) loginForm.hidden = !isLogin;
  if (signupPanel) signupPanel.hidden = isLogin;
  if (googleArea) googleArea.hidden = !isLogin;
  document.querySelectorAll('[data-auth-tab]').forEach(button => button.classList.toggle('active', button.dataset.authTab === tab));
  const status = document.getElementById('janusGlobalAuthStatus');
  if (status) status.textContent = isLogin
    ? 'Log in with your JANUS email and password, or use Google.'
    : 'Create your JANUS account using your name, email address and password.';
  if (isLogin) renderJanusGoogleButton();
}

document.querySelectorAll('[data-auth-tab]').forEach(button => button.addEventListener('click', () => showJanusAuthTab(button.dataset.authTab)));

document.getElementById('janusAccountLoginForm')?.addEventListener('submit', async event => {
  event.preventDefault();
  const status = document.getElementById('janusGlobalAuthStatus');
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  if (status) status.textContent = 'Signing in securely…';
  try {
    const result = await sendJanusRequest({
      action: 'janusAccountLogin',
      email: document.getElementById('janusLoginEmail').value,
      password: document.getElementById('janusLoginPassword').value
    });
    completeJanusAccountLogin(result);
  } catch (error) {
    if (status) status.textContent = error.message || 'Login failed.';
  } finally { button.disabled = false; }
});

// Normalize accidental spaces in the signup email before browser validation.
const janusSignupEmailField = document.getElementById('janusSignupEmail');
janusSignupEmailField?.addEventListener('input', () => {
  const cleaned = janusSignupEmailField.value.trim();
  if (cleaned !== janusSignupEmailField.value) janusSignupEmailField.value = cleaned;
});

document.getElementById('janusAccountSignupForm')?.addEventListener('submit', async event => {
  event.preventDefault();
  const status = document.getElementById('janusGlobalAuthStatus');
  const button = event.currentTarget.querySelector('button[type="submit"]');
  const password = document.getElementById('janusSignupPassword').value;
  const confirmPassword = document.getElementById('janusSignupConfirmPassword').value;
  if (password !== confirmPassword) {
    if (status) status.textContent = 'Passwords do not match. Please check and try again.';
    document.getElementById('janusSignupConfirmPassword').focus();
    return;
  }
  button.disabled = true;
  if (status) status.textContent = 'Creating your JANUS account securely…';
  try {
    const result = await sendJanusRequest({
      action: 'janusAccountSignup',
      email: document.getElementById('janusSignupEmail').value,
      displayName: document.getElementById('janusSignupName').value,
      password: password
    });
    if (!result || result.success !== true || result.accountCreated !== true) {
      throw new Error(result?.message || 'JANUS account creation could not be confirmed.');
    }
    // Signup now returns a freshly issued JANUS session. Enter the site
    // immediately instead of sending the member back to the login form.
    event.currentTarget.reset();
    const popup = document.getElementById('janusVerifiedPopup');
    if (popup) popup.hidden = true;
    completeJanusAccountLogin(result);
    if (status) status.textContent = 'ACCOUNT CREATED. Welcome to JANUS.';
  } catch (error) {
    if (status) status.textContent = error.message || 'Account creation failed.';
  } finally { button.disabled = false; }
});

document.getElementById('janusVerifiedContinue')?.addEventListener('click', () => {
  const popup = document.getElementById('janusVerifiedPopup');
  if (popup) popup.hidden = true;
  showJanusAuthTab('login');
  document.getElementById('janusLoginEmail')?.focus();
});

function janusProfilePhotoCacheKey(email) {
  return 'janusProfilePhoto:' + String(email || '').trim().toLowerCase();
}

function readJanusCachedProfilePhoto(email) {
  try { return sessionStorage.getItem(janusProfilePhotoCacheKey(email)) || ''; }
  catch (ignored) { return ''; }
}

function saveJanusCachedProfilePhoto(email, dataUrl) {
  if (!email || !dataUrl) return;
  try { sessionStorage.setItem(janusProfilePhotoCacheKey(email), dataUrl); }
  catch (ignored) { /* Cache is optional; never block profile rendering. */ }
}

function clearJanusCachedProfilePhoto(email) {
  try { if (email) sessionStorage.removeItem(janusProfilePhotoCacheKey(email)); }
  catch (ignored) {}
}

function updateJanusProfileAvatars(photoDataUrl, displayName) {
  const initial = (displayName || 'J').trim().charAt(0).toUpperCase() || 'J';
  const pairs = [
    { image: document.getElementById('janusProfileAvatar'), fallback: document.getElementById('janusProfileAvatarFallback') },
    { image: document.getElementById('janusHeaderProfileAvatar'), fallback: document.getElementById('janusHeaderProfileFallback') }
  ];
  pairs.forEach(({ image, fallback }) => {
    if (photoDataUrl) {
      if (image) { image.src = photoDataUrl; image.hidden = false; }
      if (fallback) fallback.hidden = true;
    } else {
      if (image) { image.removeAttribute('src'); image.hidden = true; }
      if (fallback) { fallback.textContent = initial; fallback.hidden = false; }
    }
  });
}

function renderJanusProfileData(profile) {
  if (!profile) return;
  const email = document.getElementById('janusProfileEmail');
  const name = document.getElementById('janusProfileName');
  const identity = document.getElementById('janusProfileIdentity');
  if (email) email.textContent = profile.email || '';
  if (name) name.value = profile.displayName || '';
  if (identity) identity.textContent = profile.isAdmin ? 'JANUS Administrator' : 'JANUS Member';
  const profileAdminButton = document.getElementById('janusProfileAdminDashboard');
  if (profileAdminButton) profileAdminButton.hidden = !(profile.isAdmin === true && Boolean(janusAccountToken));
  const passwordDetails = document.getElementById('janusPasswordDetails');
  const passwordNote = document.getElementById('janusPasswordNote');
  if (passwordDetails) passwordDetails.hidden = profile.hasPassword !== true;
  if (passwordNote) passwordNote.hidden = profile.hasPassword === true;
  const greeting = document.getElementById('janusAccountGreeting');
  if (greeting) greeting.textContent = profile.displayName || profile.email;
  const profileIdentity = document.getElementById('janusProfileIdentity');
  if (profileIdentity) profileIdentity.textContent = profile.isAdmin ? 'JANUS Administrator' : 'JANUS Member';
  if (profile.photoDataUrl) saveJanusCachedProfilePhoto(profile.email, profile.photoDataUrl);
  updateJanusProfileAvatars(profile.photoDataUrl || '', profile.displayName || profile.email || 'J');
}

async function loadJanusProfile() {
  const status = document.getElementById('janusProfileStatus');
  // Show the last verified profile immediately; refresh quietly only when stale.
  if (janusCurrentProfile) {
    renderJanusProfileData(janusCurrentProfile);
    if (status) status.textContent = '';
    if (Date.now() - janusProfileCacheAt < 60000) return;
  } else if (status) {
    status.textContent = 'Loading your profile…';
  }
  try {
    const result = await sendJanusRequest({ action: 'janusAccountProfile' });
    if (!result || result.success !== true || !result.profile) throw new Error(result?.message || 'Could not load your JANUS profile.');
    janusCurrentProfile = result.profile;
    janusProfileCacheAt = Date.now();
    renderJanusProfileData(result.profile);
    if (status) status.textContent = '';
  } catch (error) {
    if (!janusCurrentProfile && status) status.textContent = error.message || 'Could not load your profile.';
  }
}

document.getElementById('janusOpenProfile')?.addEventListener('click', async () => {
  const modal = document.getElementById('janusProfileModal');
  if (modal) modal.hidden = false;
  await loadJanusProfile();
});
document.getElementById('janusProfileClose')?.addEventListener('click', () => {
  const modal = document.getElementById('janusProfileModal');
  if (modal) modal.hidden = true;
});
document.getElementById('janusProfileAdminDashboard')?.addEventListener('click', async () => {
  if (!janusAccountToken || janusGoogleVerifiedUser?.isAdmin !== true || janusCurrentProfile?.isAdmin !== true) return;
  const button = document.getElementById('janusProfileAdminDashboard');
  const modal = document.getElementById('janusProfileModal');
  const adminSection = document.getElementById('admin');
  if (button) { button.disabled = true; button.textContent = 'OPENING ADMIN DASHBOARD…'; }
  try {
    if (adminSection) adminSection.hidden = false;
    await loadJanusAdminDashboard();
    const dashboard = document.getElementById('janusAdminDashboard');
    if (dashboard && !dashboard.hidden) {
      if (modal) modal.hidden = true;
      adminSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else if (adminSection) {
      adminSection.hidden = true;
    }
  } finally {
    if (button) { button.disabled = false; button.textContent = 'ADMIN DASHBOARD'; }
  }
});
document.getElementById('janusProfileNameForm')?.addEventListener('submit', async event => {
  event.preventDefault();
  const status = document.getElementById('janusProfileStatus');
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const result = await sendJanusRequest({
      action: 'janusAccountUpdateProfile',
      displayName: document.getElementById('janusProfileName').value
    });
    if (result.profile) { janusCurrentProfile = { ...(janusCurrentProfile || {}), ...result.profile }; janusProfileCacheAt = Date.now(); renderJanusProfileData(janusCurrentProfile); }
    const greeting = document.getElementById('janusAccountGreeting');
    if (greeting) greeting.textContent = result.profile?.displayName || document.getElementById('janusProfileName').value;
    if (status) status.textContent = result.message || 'Profile updated.';
  } catch (error) {
    if (status) status.textContent = error.message || 'Could not update your profile.';
  } finally { button.disabled = false; }
});

async function janusCompressProfilePhoto(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 320 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.76));
    if (!blob) throw new Error('Could not compress the selected image.');
    if (blob.size > 90 * 1024) {
      const smaller = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.58));
      if (smaller && smaller.size < blob.size) blob = smaller;
    }
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read the compressed image.'));
      reader.readAsDataURL(blob);
    });
    return { dataUrl, mimeType: 'image/jpeg', size: blob.size };
  } finally {
    if (bitmap) bitmap.close();
  }
}

async function uploadJanusProfilePhoto(file) {
  const status = document.getElementById('janusProfileStatus');
  const input = document.getElementById('janusProfilePhotoInput');
  if (!file) return;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
    if (status) status.textContent = 'Choose a JPG, PNG or WEBP image.';
    if (input) input.value = '';
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    if (status) status.textContent = 'Profile photo must be 2 MB or smaller.';
    if (input) input.value = '';
    return;
  }

  const chooseButton = document.getElementById('janusChooseProfilePhoto');
  if (chooseButton) { chooseButton.disabled = true; chooseButton.textContent = '…'; }
  if (status) status.textContent = 'Optimizing your profile photo…';
  try {
    const compressed = await janusCompressProfilePhoto(file);
    const dataUrl = compressed.dataUrl;

    // Preview immediately; only commit the cached copy after the server confirms.
    updateJanusProfileAvatars(dataUrl, janusCurrentProfile?.displayName || janusCurrentProfile?.email || 'J');
    if (status) status.textContent = 'Uploading optimized photo…';

    const result = await sendJanusRequest({
      action: 'janusAccountUploadProfilePhoto',
      mimeType: compressed.mimeType,
      photoBase64: dataUrl.split(',')[1] || ''
    });
    if (janusCurrentProfile) {
      janusCurrentProfile.photoDataUrl = dataUrl;
      janusProfileCacheAt = Date.now();
      saveJanusCachedProfilePhoto(janusCurrentProfile.email, dataUrl);
      renderJanusProfileData(janusCurrentProfile);
    }
    if (status) status.textContent = (result.message || 'Profile photo updated.') + ' · Optimized to ' + Math.round(compressed.size / 1024) + ' KB';
  } catch (error) {
    if (status) status.textContent = error.message || 'Could not upload your profile photo.';
    await loadJanusProfile();
  } finally {
    if (input) input.value = '';
    if (chooseButton) { chooseButton.disabled = false; chooseButton.textContent = '＋'; }
  }
}

document.getElementById('janusChooseProfilePhoto')?.addEventListener('click', () => {
  document.getElementById('janusProfilePhotoInput')?.click();
});
document.getElementById('janusProfilePhotoInput')?.addEventListener('change', event => {
  uploadJanusProfilePhoto(event.currentTarget.files?.[0]);
});

document.getElementById('janusPasswordChangeForm')?.addEventListener('submit', async event => {
  event.preventDefault();
  const status = document.getElementById('janusProfileStatus');
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const result = await sendJanusRequest({
      action: 'janusAccountChangePassword',
      currentPassword: document.getElementById('janusCurrentPassword').value,
      newPassword: document.getElementById('janusNewPassword').value
    });
    janusAccountToken = result.accountToken;
    localStorage.setItem('janusAccountToken', janusAccountToken);
    event.currentTarget.reset();
    if (status) status.textContent = result.message || 'Password updated.';
  } catch (error) {
    if (status) status.textContent = error.message || 'Could not update password.';
  } finally { button.disabled = false; }
});
document.getElementById('janusLogout')?.addEventListener('click', async () => {
  try { if (janusAccountToken) await sendJanusRequest({ action: 'janusAccountLogout' }); } catch (ignored) {}
  clearJanusCachedProfilePhoto(janusCurrentProfile?.email);
  janusAccountToken = '';
  janusCurrentProfile = null;
  janusGoogleVerifiedUser = null;
  localStorage.removeItem('janusAccountToken');
  window.location.reload();
});

function initialiseJanusGoogleSignIn() {
  const globalMount = document.getElementById('janusGlobalGoogleSignIn');
  const votingMount = document.getElementById('janusGoogleSignIn');
  const adminMount = document.getElementById('janusAdminGoogleSignIn');
  const status = document.getElementById('janusGoogleStatus');
  const globalStatus = document.getElementById('janusGlobalAuthStatus');

  if (!votingMount && !adminMount) return;
  if (window.janusGoogleSignInInitialised) return;

  if (!window.google?.accounts?.id) {
    if (status) status.textContent = 'Google Sign-In is loading. Refresh this page if it does not appear.';
    if (globalStatus) globalStatus.textContent = 'Google Sign-In is still loading. Please wait or refresh this page.';
    return;
  }

  window.google.accounts.id.initialize({
    client_id: JANUS_GOOGLE_CLIENT_ID,
    callback: handleJanusGoogleCredential,
    auto_select: false,
    cancel_on_tap_outside: true
  });

  votingMount?.addEventListener('pointerdown', () => { janusGoogleIntent = 'voting'; }, true);
  adminMount?.addEventListener('pointerdown', () => { janusGoogleIntent = 'admin'; }, true);

  window.janusGoogleSignInInitialised = true;

  const buttonOptions = {
    type: 'standard',
    theme: 'filled_black',
    size: 'large',
    text: 'signin_with',
    shape: 'pill',
    logo_alignment: 'left'
  };

  if (votingMount) window.google.accounts.id.renderButton(votingMount, buttonOptions);
  if (adminMount) window.google.accounts.id.renderButton(adminMount, buttonOptions);

  if (status) status.textContent = 'Sign in with Google to verify your identity before voting.';
  const adminStatus = document.getElementById('janusAdminStatus');
  if (adminStatus) adminStatus.textContent = 'Administrator access is restricted to the authorised Google Account.';
}

/* PUBLIC GALLERY — ONLY ADMIN-APPROVED IMAGE ENTRIES */
async function loadJanusPublicGallery() {
  const container = document.getElementById('janusGallery');
  if (!container) return;

  try {
    const result = await sendJanusRequest({ action: 'getGallery' });
    const items = Array.isArray(result.items) ? result.items : [];
    container.replaceChildren();

    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'gallery-placeholder';
      const mark = document.createElement('div');
      mark.className = 'gallery-cross';
      mark.textContent = '✳';
      const title = document.createElement('span');
      title.textContent = 'THE NEXT ICONIC CREATION COULD BE YOURS.';
      const note = document.createElement('small');
      note.textContent = 'OFFICIAL APPROVED ENTRIES WILL APPEAR HERE';
      empty.append(mark, title, note);
      container.appendChild(empty);
      return;
    }

    items.forEach(item => {
      const card = document.createElement('article');
      card.className = 'janus-gallery-card';

      const image = document.createElement('img');
      image.src = item.imageUrl;
      image.alt = item.designTitle || 'Approved JANUS design';
      image.loading = 'lazy';

      const copy = document.createElement('div');
      copy.className = 'janus-gallery-card-copy';

      const title = document.createElement('h3');
      title.textContent = item.designTitle || 'Untitled Design';

      const creator = document.createElement('p');
      creator.textContent = 'BY ' + (item.designerName || 'JANUS CREATOR');

      const category = document.createElement('p');
      category.className = 'janus-gallery-meta';
      category.textContent = item.category || 'JANUS ENTRY';

      const description = document.createElement('p');
      description.textContent = item.description || '';

      copy.append(title, creator, category, description);
      card.append(image, copy);
      container.appendChild(card);
    });
  } catch (error) {
    console.error('JANUS public gallery could not load:', error);
  }
}

/* COMPACT SUBMISSION IMAGE PREVIEW */
function getJanusDriveFileId(app) {
  if (app.driveFileId) return String(app.driveFileId);
  const url = String(app.driveFileUrl || '');
  const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match ? match[1] : '';
}

function openJanusImagePreview(src, title) {
  let overlay = document.getElementById('janusImagePreview');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'janusImagePreview';
    overlay.className = 'janus-image-preview-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Submitted design preview');
    overlay.innerHTML = '<div class="janus-image-preview-panel"><button type="button" class="janus-image-preview-close" aria-label="Close preview">×</button><div class="janus-image-preview-title"></div><img class="janus-image-preview-image" alt="Submitted design"></div>';
    overlay.addEventListener('click', event => {
      if (event.target === overlay || event.target.closest('.janus-image-preview-close')) overlay.remove();
    });
    document.addEventListener('keydown', function closeJanusPreview(event) {
      if (event.key === 'Escape') {
        document.getElementById('janusImagePreview')?.remove();
        document.removeEventListener('keydown', closeJanusPreview);
      }
    });
    document.body.appendChild(overlay);
  }
  overlay.querySelector('.janus-image-preview-title').textContent = title || 'SUBMITTED DESIGN';
  const image = overlay.querySelector('.janus-image-preview-image');
  image.src = src;
  image.alt = title || 'Submitted design';
}

/* ADMIN DASHBOARD — ALL PRIVILEGED ACTIONS ARE RE-VERIFIED SERVER-SIDE */
function renderJanusAdminApplications(applications) {
  const container = document.getElementById('janusApplicationsList');
  if (!container) return;

  container.replaceChildren();
  const list = document.createElement('div');
  list.className = 'janus-admin-list';

  if (!applications.length) {
    const empty = document.createElement('div');
    empty.className = 'janus-admin-empty';
    empty.textContent = 'No applications have been submitted yet.';
    container.appendChild(empty);
    return;
  }

  applications.forEach(app => {
    const card = document.createElement('article');
    card.className = 'janus-admin-card';

    const fileName = String(app.fileName || '');
    const isImage = /\.(jpe?g|png|webp|gif)$/i.test(fileName);
    const driveFileId = getJanusDriveFileId(app);
    let imagePreview = null;
    if (isImage && driveFileId) {
      const thumbnailUrl = 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(driveFileId) + '&sz=w640';
      imagePreview = document.createElement('button');
      imagePreview.type = 'button';
      imagePreview.className = 'janus-admin-preview';
      imagePreview.setAttribute('aria-label', 'Preview submitted image: ' + (app.designTitle || fileName));
      const thumbnail = document.createElement('img');
      thumbnail.src = thumbnailUrl;
      thumbnail.alt = 'Submitted design thumbnail';
      thumbnail.loading = 'lazy';
      thumbnail.onerror = () => { imagePreview.classList.add('is-unavailable'); imagePreview.textContent = 'PREVIEW UNAVAILABLE'; };
      imagePreview.appendChild(thumbnail);
      imagePreview.addEventListener('click', () => openJanusImagePreview(thumbnailUrl.replace('&sz=w640', '&sz=w1600'), app.designTitle || fileName));
    }

    const title = document.createElement('h4');
    title.textContent = app.designTitle || 'Untitled Design';

    const status = document.createElement('p');
    status.className = 'janus-admin-status';
    status.textContent = 'STATUS: ' + (app.status || 'Pending Review') +
      (app.galleryPublished ? ' · PUBLIC GALLERY' : '');

    const details = document.createElement('p');
    details.textContent = 'Registration: ' + app.registrationId +
      ' | Creator: ' + (app.designerName || app.fullName) +
      ' | Email: ' + app.email;

    const more = document.createElement('p');
    more.textContent = 'Country: ' + app.country +
      ' | Category: ' + app.category +
      ' | File: ' + app.fileName +
      ' | Size: ' + (Number(app.fileSize || 0) / (1024 * 1024)).toFixed(2) + ' MB';

    const description = document.createElement('p');
    description.textContent = app.description || '';

    const fileLink = document.createElement('a');
    fileLink.href = app.driveFileUrl || '#';
    fileLink.target = '_blank';
    fileLink.rel = 'noopener noreferrer';
    fileLink.textContent = 'OPEN SUBMITTED FILE';
    fileLink.style.color = '#e5bd64';
    fileLink.style.fontSize = '10px';

    const actions = document.createElement('div');
    actions.className = 'janus-admin-actions';

    const approve = document.createElement('button');
    approve.type = 'button';
    approve.className = 'approve';
    approve.textContent = app.status === 'Approved' ? 'APPROVED' : 'APPROVE & PUBLISH';
    approve.disabled = app.status === 'Approved';

    const reject = document.createElement('button');
    reject.type = 'button';
    reject.className = 'reject';
    reject.textContent = app.status === 'Rejected' ? 'REJECTED' : 'REJECT / UNPUBLISH';
    reject.disabled = app.status === 'Rejected';

    approve.addEventListener('click', () => updateJanusApplicationStatus(app.registrationId, 'Approved', approve, reject));
    reject.addEventListener('click', () => updateJanusApplicationStatus(app.registrationId, 'Rejected', approve, reject));

    actions.append(approve, reject);
    if (imagePreview) card.appendChild(imagePreview);
    card.append(title, status, details, more, description, fileLink, actions);
    list.appendChild(card);
  });

  container.appendChild(list);
}

async function loadJanusAdminDashboard() {
  const dashboard = document.getElementById('janusAdminDashboard');
  const status = document.getElementById('janusAdminStatus');
  if (!dashboard || !status) return;

  if (!janusGoogleVerifiedUser || !janusGoogleVerifiedUser.isAdmin || !janusAccountToken) {
    dashboard.hidden = true;
    status.textContent = 'Admin access requires a verified JANUS administrator Google Account.';
    return;
  }

  status.textContent = 'Admin verified. Loading applications...';

  try {
    const result = await sendJanusRequest({
      action: 'adminListApplications',
      credential: janusGoogleCredential
    });

    renderJanusAdminApplications(Array.isArray(result.applications) ? result.applications : []);
    dashboard.hidden = false;
    status.textContent = 'Admin access verified. Application management is ready.';
  } catch (error) {
    dashboard.hidden = true;
    status.textContent = 'Could not load admin dashboard: ' + (error.message || 'Please sign in again.');
  }
}

async function updateJanusApplicationStatus(registrationId, statusValue, approveButton, rejectButton) {
  if (!janusAccountToken || !janusGoogleVerifiedUser?.isAdmin) {
    const status = document.getElementById('janusAdminStatus');
    if (status) status.textContent = 'Please sign in again with the JANUS administrator account.';
    return;
  }

  approveButton.disabled = true;
  rejectButton.disabled = true;

  try {
    const result = await sendJanusRequest({
      action: 'adminSetApplicationStatus',
      credential: janusGoogleCredential,
      registrationId: registrationId,
      status: statusValue
    });

    const status = document.getElementById('janusAdminStatus');
    if (status) status.textContent = result.message || 'Application status updated.';
    await loadJanusAdminDashboard();
    await loadJanusPublicGallery();
  } catch (error) {
    const status = document.getElementById('janusAdminStatus');
    if (status) status.textContent = 'Update failed: ' + (error.message || 'Please try again.');
    approveButton.disabled = false;
    rejectButton.disabled = false;
  }
}

window.addEventListener('janus:google-verified', event => {
  const status = document.getElementById('janusAdminStatus');
  if (event.detail?.isAdmin) {
    if (status) status.textContent = 'Admin identity confirmed. Opening secure dashboard...';
    loadJanusAdminDashboard();
  } else if (status) {
    status.textContent = 'This Google Account is verified, but it does not have JANUS admin access.';
  }
});

document.getElementById('janusRefreshApplications')?.addEventListener('click', loadJanusAdminDashboard);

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
  loadJanusPublicGallery();
});

console.log('JANUS Google Identity Services, server verification, public gallery and admin dashboard ready.');


/* =========================================================
   JANUS V5.7 — PUBLIC VOTING + ADMIN VOTING CONTROL
   ========================================================= */
let janusVotingSnapshot = null;

function janusSetText(id, value) {
  const node = document.getElementById(id);
  if (node) node.textContent = value || '';
}

async function loadJanusVoting() {
  const container = document.getElementById('janusVotingEntries');
  if (!container) return;
  try {
    const result = await sendJanusRequest({ action: 'getVotingStatus' });
    janusVotingSnapshot = result;
    janusSetText('janusVotingState', result.open ? 'VOTING IS OPEN' : 'VOTING IS CLOSED');
    janusSetText('janusVotingCompetition', 'COMPETITION: ' + result.competitionId);
    container.replaceChildren();
    const entries = Array.isArray(result.entries) ? result.entries : [];
    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'gallery-placeholder';
      empty.textContent = 'NO APPROVED IMAGE ENTRIES ARE AVAILABLE FOR VOTING YET.';
      container.appendChild(empty);
      return;
    }
    entries.forEach(entry => {
      const card = document.createElement('article');
      card.className = 'janus-voting-card';
      const image = document.createElement('img');
      image.src = entry.imageUrl;
      image.alt = entry.designTitle || 'JANUS entry';
      image.loading = 'lazy';
      const title = document.createElement('h3');
      title.textContent = entry.designTitle || 'Untitled Design';
      const creator = document.createElement('p');
      creator.textContent = 'BY ' + (entry.designerName || 'JANUS CREATOR');
      const category = document.createElement('small');
      category.textContent = entry.category || 'JANUS ENTRY';
      const vote = document.createElement('button');
      vote.type = 'button';
      vote.className = 'janus-vote-button';
      vote.textContent = result.open ? 'VOTE FOR THIS DESIGN' : 'VOTING CLOSED';
      vote.disabled = !result.open || !janusGoogleVerifiedUser || !janusGoogleCredential;
      vote.addEventListener('click', () => castJanusVote(entry.registrationId, vote));
      card.append(image, title, creator, category, vote);
      container.appendChild(card);
    });
    if (!janusGoogleVerifiedUser || !janusGoogleCredential) {
      janusSetText('janusVotingMessage', result.open
        ? 'Sign in with Google to cast your one permitted vote.'
        : 'Voting is closed. Please check back when the competition opens.');
    } else {
      janusSetText('janusVotingMessage', result.open
        ? 'Your Google account is verified. Select one design to cast your vote.'
        : 'Your Google account is verified. Voting is currently closed.');
    }
  } catch (error) {
    janusSetText('janusVotingState', 'VOTING STATUS UNAVAILABLE');
    janusSetText('janusVotingMessage', error.message || 'Could not load voting.');
  }
}

function createJanusVoteSuccessPopup() {
  document.getElementById('janusVoteSuccessOverlay')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'janusVoteSuccessOverlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'janusVoteSuccessTitle');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '1000000',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '22px',
    background: 'rgba(0,0,0,.86)',
    backdropFilter: 'blur(12px)',
    opacity: '0',
    transition: 'opacity .22s ease'
  });

  const card = document.createElement('div');
  Object.assign(card.style, {
    width: '100%',
    maxWidth: '410px',
    padding: '38px 28px 30px',
    textAlign: 'center',
    color: '#F5E8C8',
    background: 'linear-gradient(145deg,#17130d,#090909)',
    border: '1px solid rgba(229,169,47,.75)',
    borderRadius: '18px',
    boxShadow: '0 24px 90px rgba(0,0,0,.72),0 0 38px rgba(229,169,47,.13)',
    transform: 'translateY(12px)',
    transition: 'transform .22s ease'
  });

  const check = document.createElement('div');
  check.textContent = '✓';
  Object.assign(check.style, {
    width: '76px',
    height: '76px',
    margin: '0 auto 22px',
    display: 'grid',
    placeItems: 'center',
    border: '2px solid #e5a92f',
    borderRadius: '50%',
    color: '#f5c65e',
    font: '700 43px Arial,sans-serif',
    textShadow: '0 0 18px rgba(245,198,94,.55)',
    boxShadow: '0 0 28px rgba(229,169,47,.18),inset 0 0 18px rgba(229,169,47,.08)'
  });

  const title = document.createElement('h2');
  title.id = 'janusVoteSuccessTitle';
  title.textContent = 'VOTE SUBMITTED SUCCESSFULLY!';
  Object.assign(title.style, {
    margin: '0 0 12px',
    color: '#f0bd4e',
    font: '800 25px Georgia,serif',
    letterSpacing: '1px',
    lineHeight: '1.25'
  });

  const message = document.createElement('p');
  message.textContent = 'Thank you for supporting your favourite design. Your vote has been recorded.';
  Object.assign(message.style, {
    margin: '0 0 25px',
    color: '#c8bdab',
    font: '13px/1.8 Arial,sans-serif'
  });

  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'CONTINUE';
  Object.assign(close.style, {
    minWidth: '150px',
    padding: '13px 25px',
    border: '1px solid #f1c45d',
    borderRadius: '24px',
    background: 'linear-gradient(135deg,#ffe18a,#d68b13)',
    color: '#17100a',
    fontWeight: '800',
    letterSpacing: '1.2px',
    cursor: 'pointer'
  });

  const dismiss = () => {
    overlay.style.opacity = '0';
    setTimeout(() => overlay.remove(), 230);
  };
  close.addEventListener('click', dismiss);
  overlay.addEventListener('click', event => {
    if (event.target === overlay) dismiss();
  });
  const onKey = event => {
    if (event.key === 'Escape' && document.getElementById('janusVoteSuccessOverlay')) {
      dismiss();
      document.removeEventListener('keydown', onKey);
    }
  };
  document.addEventListener('keydown', onKey);

  card.append(check, title, message, close);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  requestAnimationFrame(() => {
    overlay.style.opacity = '1';
    card.style.transform = 'translateY(0)';
  });
  close.focus();
}

async function castJanusVote(registrationId, button) {
  if (!janusGoogleVerifiedUser || !janusGoogleCredential) {
    janusSetText('janusVotingMessage', 'Please sign in with Google first.');
    return;
  }
  if (!window.confirm('Submit your vote for this design? You can vote only once in this competition.')) return;
  button.disabled = true;
  button.textContent = 'SUBMITTING VOTE...';
  try {
    const result = await sendJanusRequest({
      action: 'submitVote',
      credential: janusGoogleCredential,
      registrationId
    });
    janusSetText('janusVotingMessage', result.message || 'Your vote has been recorded.');

    // Show success immediately after the server confirms the vote.
    // Refresh the voting list in the background so it cannot block the popup.
    createJanusVoteSuccessPopup();
    loadJanusVoting().catch(error => {
      console.warn('[JANUS] Voting list refresh failed after successful vote:', error);
    });
  } catch (error) {
    janusSetText('janusVotingMessage', error.message || 'Vote could not be recorded.');
    button.disabled = false;
    button.textContent = 'VOTE FOR THIS DESIGN';
  }
}

async function refreshJanusAdminVoting() {
  if (!janusAccountToken || !janusGoogleVerifiedUser?.isAdmin) return;
  try {
    const result = await sendJanusRequest({
      action: 'adminGetVotingSummary',
      credential: janusGoogleCredential
    });
    janusSetText('janusAdminVotingStatus',
      'Competition: ' + result.competitionId + ' · State: ' + result.state +
      ' · Total votes: ' + result.totalVotes);
    const summary = document.getElementById('janusAdminVotingSummary');
    const choices = document.getElementById('janusWinnerChoices');
    if (summary) {
      summary.replaceChildren();
      (result.entries || []).forEach(entry => {
        const line = document.createElement('p');
        line.textContent = entry.designTitle + ' — ' + entry.voteCount + ' vote(s)';
        summary.appendChild(line);
      });
    }
    if (choices) {
      choices.replaceChildren();
      (result.entries || []).forEach(entry => {
        const label = document.createElement('label');
        label.className = 'janus-winner-choice';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = entry.registrationId;
        input.checked = (result.winners || []).some(w => w.registrationId === entry.registrationId);
        const text = document.createElement('span');
        text.textContent = entry.designTitle + ' — ' + (entry.designerName || 'JANUS CREATOR');
        label.append(input, text);
        choices.appendChild(label);
      });
    }
  } catch (error) {
    janusSetText('janusAdminVotingStatus', 'Voting summary error: ' + (error.message || 'Please retry.'));
  }
}

async function setJanusVotingState(state) {
  if (!janusAccountToken || !janusGoogleVerifiedUser?.isAdmin) {
    janusSetText('janusAdminVotingStatus', 'Admin verification is required.');
    return;
  }
  try {
    const result = await sendJanusRequest({
      action: 'adminSetVotingState',
      credential: janusGoogleCredential,
      state
    });
    janusSetText('janusAdminVotingStatus', result.message || 'Voting state updated.');
    await refreshJanusAdminVoting();
    await loadJanusVoting();
  } catch (error) {
    janusSetText('janusAdminVotingStatus', error.message || 'Could not change voting state.');
  }
}

async function saveJanusWinners() {
  const status = document.getElementById('janusAdminVotingStatus');
  const saveButton = document.getElementById('janusSaveWinners');

  if (!janusAccountToken || !janusGoogleVerifiedUser?.isAdmin) {
    janusSetText('janusAdminVotingStatus', 'SAVE BLOCKED: Please sign in and verify the JANUS administrator account first.');
    return;
  }

  const selected = Array.from(document.querySelectorAll('#janusWinnerChoices input:checked'))
    .map(input => input.value)
    .filter(Boolean);

  if (!selected.length) {
    janusSetText('janusAdminVotingStatus', 'SELECT AT LEAST ONE APPROVED ENTRY BEFORE SAVING.');
    return;
  }
  if (selected.length > 3) {
    janusSetText('janusAdminVotingStatus', 'PLEASE SELECT NO MORE THAN THREE WINNERS.');
    return;
  }

  if (saveButton) {
    saveButton.disabled = true;
    saveButton.textContent = 'SAVING WINNERS...';
  }
  janusSetText('janusAdminVotingStatus', 'SAVING ' + selected.length + ' WINNER(S)...');

  try {
    const result = await sendJanusRequest({
      action: 'adminSetWinners',
      credential: janusGoogleCredential,
      registrationIds: selected
    });
    janusSetText('janusAdminVotingStatus', result.message || 'SERVER CONFIRMED: WINNER SELECTION SAVED.');
    await loadJanusWinners();
    await refreshJanusAdminVoting();
  } catch (error) {
    janusSetText('janusAdminVotingStatus', 'SAVE FAILED: ' + (error.message || 'Could not save winners. Please retry.'));
  } finally {
    if (saveButton) {
      saveButton.disabled = false;
      saveButton.textContent = 'SAVE WINNER SELECTION';
    }
  }
}

async function loadJanusWinners() {
  const section = document.querySelector('#winners .winner-copy');
  if (!section) return;

  let list = document.getElementById('janusPublishedWinners');
  if (!list) {
    list = document.createElement('div');
    list.id = 'janusPublishedWinners';
    list.setAttribute('aria-live', 'polite');
    section.appendChild(list);
  }

  list.replaceChildren();
  const loading = document.createElement('p');
  loading.className = 'janus-winners-message';
  loading.textContent = 'LOADING THE JANUS WINNERS...';
  list.appendChild(loading);

  try {
    const result = await sendJanusRequest({ action: 'getWinners' });
    list.replaceChildren();

    const winners = Array.isArray(result.winners) ? result.winners : [];
    if (!winners.length) {
      const empty = document.createElement('p');
      empty.className = 'janus-winners-message';
      empty.textContent = 'THE SPOTLIGHT IS BEING PREPARED. OFFICIAL WINNERS WILL APPEAR HERE AFTER THEY ARE PUBLISHED.';
      list.appendChild(empty);
      return;
    }

    winners.forEach((winner, index) => {
      const item = document.createElement('article');
      item.className = 'janus-published-winner';

      if (winner.imageUrl) {
        try {
          const imageUrl = new URL(winner.imageUrl);
          if (imageUrl.protocol === 'https:') {
            const image = document.createElement('img');
            image.src = imageUrl.href;
            image.alt = (winner.designTitle || 'JANUS winning design') + ' by ' + (winner.designerName || 'JANUS CREATOR');
            image.loading = 'lazy';
            item.appendChild(image);
          }
        } catch (ignored) {}
      }

      const award = document.createElement('span');
      award.className = 'janus-winner-label';
      award.textContent = 'JANUS SELECTED WINNER ' + String(index + 1).padStart(2, '0');

      const title = document.createElement('h3');
      title.textContent = winner.designTitle || 'Untitled Design';

      const creator = document.createElement('p');
      creator.textContent = 'BY ' + (winner.designerName || 'JANUS CREATOR');

      item.append(award, title, creator);
      list.appendChild(item);
    });
  } catch (error) {
    list.replaceChildren();
    const message = document.createElement('p');
    message.className = 'janus-winners-message';
    message.textContent = 'WINNERS ARE TEMPORARILY UNAVAILABLE. PLEASE REFRESH THE PAGE TO TRY AGAIN.';
    list.appendChild(message);
    console.warn('JANUS winners could not be loaded:', error);
  }
}

document.getElementById('janusOpenVoting')?.addEventListener('click', () => setJanusVotingState('OPEN'));
document.getElementById('janusCloseVoting')?.addEventListener('click', () => setJanusVotingState('CLOSED'));
document.getElementById('janusRefreshVoting')?.addEventListener('click', refreshJanusAdminVoting);
document.getElementById('janusSaveWinners')?.addEventListener('click', saveJanusWinners);

window.addEventListener('janus:google-verified', () => {
  loadJanusPublicGallery();
  loadJanusVoting();
  loadJanusWinners();
  if (janusGoogleVerifiedUser?.isAdmin) refreshJanusAdminVoting();
});

// GIS calls initialiseJanusGoogleSignIn() when its script has loaded.
window.addEventListener('load', async () => {
  if (janusAccountToken) {
    try {
      const result = await sendJanusRequest({ action: 'janusAccountProfile' });
      if (result && result.success === true && result.profile && result.profile.isAdmin === true) {
        completeJanusAccountLogin({ accountToken: janusAccountToken, profile: result.profile });
        const section = document.getElementById('admin');
        if (section) section.hidden = false;
        await loadJanusAdminDashboard();
      } else {
        janusAccountToken = '';
        localStorage.removeItem('janusAccountToken');
      }
    } catch (error) {
      console.warn('[JANUS] Saved administrator session could not be restored:', error);
      janusAccountToken = '';
      localStorage.removeItem('janusAccountToken');
    }
  }
  if (!window.janusGoogleSignInInitialised) initialiseJanusGoogleSignIn();
});

