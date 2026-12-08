/* Copy to firebase-config.js and fill from Firebase Console > Project settings > Your apps.
 * Firebase Web App config is public client configuration, NOT a service-account key.
 * Never put a service-account private key in this file.
 */
window.JANUS_FIREBASE_CONFIG = {
  apiKey: 'REPLACE_WITH_FIREBASE_WEB_API_KEY',
  authDomain: 'janus-web-app.firebaseapp.com',
  projectId: 'janus-web-app',
  storageBucket: 'janus-web-app.appspot.com',
  messagingSenderId: 'REPLACE_WITH_MESSAGING_SENDER_ID',
  appId: 'REPLACE_WITH_FIREBASE_WEB_APP_ID'
};
