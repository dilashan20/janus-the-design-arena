/**
 * JANUS REAL-TIME CHAT — Firebase custom-token issuer
 *
 * Add this file to the existing Apps Script project.
 * Required Script Properties (never commit these values):
 *   JANUS_FIREBASE_SERVICE_ACCOUNT_EMAIL
 *   JANUS_FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY
 *
 * Route action "chatIssueFirebaseToken" from doPost(e) to
 * janusChatIssueFirebaseToken_(request), after normal request parsing.
 *
 * Firebase UID is janusFsChatHash_(JANUS account email), matching the
 * existing Firestore member document IDs created by JanusChatFirestore.gs.
 */
var JANUS_FIREBASE_AUTH = {
  TOKEN_AUDIENCE: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
  TOKEN_LIFETIME_SECONDS: 3600
};

function janusChatIssueFirebaseToken_(request) {
  // This validates the existing JANUS session; never trust a client-supplied email.
  var identity = janusChatIdentity_(request || {});
  var props = PropertiesService.getScriptProperties();
  var serviceEmail = String(props.getProperty('JANUS_FIREBASE_SERVICE_ACCOUNT_EMAIL') || '').trim();
  var privateKey = String(props.getProperty('JANUS_FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY') || '').replace(/\\n/g, '\n').trim();

  if (!serviceEmail || !privateKey) {
    throw new Error('Firebase token service is not configured. Ask the JANUS administrator to complete the secure setup.');
  }
  if (!identity.email) throw new Error('A verified JANUS account is required.');

  var uid = janusFsChatHash_(identity.email);
  if (!uid || uid.length > 128) throw new Error('Could not create a valid Firebase account identity.');

  var now = Math.floor(Date.now() / 1000);
  var header = { alg: 'RS256', typ: 'JWT' };
  var claims = {
    iss: serviceEmail,
    sub: serviceEmail,
    aud: JANUS_FIREBASE_AUTH.TOKEN_AUDIENCE,
    iat: now,
    exp: now + JANUS_FIREBASE_AUTH.TOKEN_LIFETIME_SECONDS,
    uid: uid,
    claims: {
      email: String(identity.email).toLowerCase(),
      janus: true
    }
  };
  var unsigned = janusFirebaseBase64Url_(JSON.stringify(header)) + '.' +
    janusFirebaseBase64Url_(JSON.stringify(claims));
  var signature = Utilities.computeRsaSha256Signature(unsigned, privateKey);
  var customToken = unsigned + '.' + Utilities.base64EncodeWebSafe(signature).replace(/=+$/g, '');

  return {
    success: true,
    customToken: customToken,
    uid: uid,
    expiresIn: JANUS_FIREBASE_AUTH.TOKEN_LIFETIME_SECONDS
  };
}

function janusFirebaseBase64Url_(value) {
  return Utilities.base64EncodeWebSafe(value, Utilities.Charset.UTF_8).replace(/=+$/g, '');
}

/** Admin-only diagnostic. Does not expose the private key or create a token. */
function testJanusFirebaseTokenConfiguration() {
  var props = PropertiesService.getScriptProperties();
  var email = String(props.getProperty('JANUS_FIREBASE_SERVICE_ACCOUNT_EMAIL') || '').trim();
  var key = String(props.getProperty('JANUS_FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY') || '').trim();
  return {
    configured: !!(email && key),
    serviceAccountEmailPresent: !!email,
    privateKeyPresent: !!key,
    status: email && key ? 'READY' : 'MISSING_CONFIGURATION'
  };
}
