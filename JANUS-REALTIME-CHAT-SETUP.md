# JANUS Real-Time Chat — setup and integration

## Current status

The repository's existing chat uses the JANUS Apps Script API and polls the open conversation every four seconds. This branch adds a Firebase snapshot adapter and a secure token-issuer function, but it intentionally does not switch the live UI yet.

## 1. Firebase prerequisites

In Firebase project `janus-web-app`:

1. Register a Web App in Firebase project settings and copy its Web App configuration (apiKey, authDomain, projectId, appId, messagingSenderId). Firebase custom-token sign-in is handled by Firebase Auth; there is no separate browser-side custom provider to enable.
2. Ensure the Firestore database is the existing `(default)` database.
3. Deploy `janus-firestore.rules` from this branch. These rules grant authenticated, active conversation members read access only. All writes remain server-side through Apps Script.
4. Do not enable anonymous access and do not loosen the catch-all deny rule.

## 2. Service account signing key

Create/use a service account belonging to Firebase project `janus-web-app` with the minimum Firebase Authentication custom-token signing capability required by Firebase. Generate a private key only if your organization permits key-based credentials.

In the Apps Script project settings, add these **Script Properties**:

- `JANUS_FIREBASE_SERVICE_ACCOUNT_EMAIL` = service account email
- `JANUS_FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY` = full PEM private key; preserve newlines or use literal `\\n`

Never put these values in source files, GitHub, browser code, or chat messages. Restrict Apps Script project editors because project editors may access Script Properties. If secure key storage cannot be guaranteed, use a managed Cloud Function/Cloud Run token issuer instead of storing a private key in Apps Script.

## 3. Apps Script integration

Add `JanusFirebaseAuth.gs` to the existing Apps Script project.

In the existing `doPost(e)` action router, add a route for:

```js
if (request.action === 'chatIssueFirebaseToken') {
  return janusChatIssueFirebaseToken_(request);
}
```

Use the same response envelope/error handling as the other chat actions. Do not accept a UID or email supplied by the browser; the function validates `janusChatIdentity_(request)` using the existing JANUS session.

The token UID is `janusFsChatHash_(identity.email)`, matching existing member document IDs. Test the route with a signed-in JANUS account and verify the returned token can sign in to Firebase Auth. Never log the token.

## 4. Browser integration (not yet switched on)

Add the Firebase compat SDK scripts before `janus-chat-realtime.js`:

- `https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js`
- `https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js`
- `https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js`

Set `window.JANUS_FIREBASE_CONFIG` from the Web App config. Load `janus-chat-realtime.js` after the JANUS account functions and Firebase SDK scripts.

The adapter emits:
- `janus:realtime-ready`
- `janus:realtime-conversations` with `detail.conversations`
- `janus:realtime-conversation`
- `janus:realtime-messages` with `detail.conversationId` and `detail.messages`
- `janus:realtime-error`

The existing `janus-chat.js` UI must be updated to consume these events and call `JANUSRealtimeChat.watchConversation(id)` when a chat opens. Do not simply load both polling and snapshot listeners indefinitely; switch only after testing and remove the four-second poll timer in the final UI integration.

## 5. Required validation before production

Use two separate active JANUS test accounts:

1. Sign in as account A and B in separate browsers.
2. Confirm both receive Firebase Auth sessions with distinct UIDs.
3. Confirm each can read only conversations where their member document exists and `isActive == true`.
4. Confirm a non-member cannot read the conversation, members, messages, or user index.
5. Confirm client writes to messages, conversations, members, and user indexes are denied.
6. Send a message through the existing JANUS backend from A; B should receive the Firestore snapshot without polling.
7. Test revoked/expired JANUS sessions, disabled membership, logout, and reconnect behavior.
8. Only after all tests pass should the UI be switched and a production deployment considered.

## 6. Presence and typing

Presence and typing are intentionally not included in this first Firestore listener adapter. They should be implemented in Firebase Realtime Database with per-user/per-conversation rules and disconnect cleanup, after the base Auth and Firestore rules pass. Do not label users online based solely on a browser-local timer.

## 7. Rollback

Until the production switch is approved, the existing polling chat remains unchanged. Rollback is simply to keep using the existing deployed site. Do not delete Firestore documents or legacy Sheets.


## 8. Configuration template

A safe browser configuration template is provided as `firebase-config.example.js`. Copy it to a local `firebase-config.js` (do not commit real environment-specific values unless you intentionally accept that Firebase Web App config is public), fill in the Web App config, and load it before `janus-chat-realtime.js`. Firebase Web App config is not a service-account secret; the service-account private key remains server-side only.

## 9. Important integration boundary

The repository does not contain the Apps Script `Code.gs` project source, and the Apps Script editor is a separate project. Therefore the new action route cannot be safely inserted into the deployed Apps Script project from this repository branch. Add the documented route to the existing `doPost(e)` router in Apps Script, then deploy a new web-app version. Until this is done, the custom-token action will not exist.
