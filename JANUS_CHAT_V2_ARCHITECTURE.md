# JANUS Chat V2 — Secure Real-Time Rebuild

Status: architecture approved; implementation is staged. This document is the source of truth for the V2 rebuild.

## Goals

- True live message delivery with Firestore listeners (`onSnapshot`), not 4-second polling.
- Keep JANUS Accounts, login, profiles and the existing Apps Script application/admin/voting backend.
- Private and group conversations, message history, unread/read state, online presence and typing indicators.
- Enforce identity and conversation membership in Firebase Security Rules.
- Preserve the existing Sheets and Firestore V1 data until V2 passes two-account acceptance tests.

## Existing system findings

- The current website loads `janus-chat.js`; it calls the Apps Script `/exec` endpoint.
- The current client refreshes the active conversation every 4 seconds and the conversation list every 15 seconds. This is polling, not push delivery.
- The current client optimistically inserts a local message, then removes it if the Apps Script request fails.
- The existing Firestore V1 collections are `chatConversations`, their `members` and `messages` subcollections, and `chatUserConversations/{emailHash}/items`.
- Existing JANUS account sessions are not Firebase Auth credentials. The browser must never treat `accountToken` as a Firebase ID token.
- The existing Firestore rules must remain closed until the new authentication flow and rules are tested.

## V2 architecture

1. **Identity bridge:** The signed-in browser asks the existing Apps Script backend for a short-lived Firebase custom token. Apps Script first validates the existing JANUS session and derives the canonical JANUS email hash. It then signs the custom-token JWT using Google IAM Credentials `serviceAccounts.signBlob` for a dedicated service account. No service-account private key is stored in the repository or browser.
2. **Firebase Authentication:** The browser calls `signInWithCustomToken()`. Firebase issues the normal Firebase ID token used by the SDK.
3. **Messages and conversations:** The browser reads/writes Firestore directly. `onSnapshot()` listeners subscribe to the user's conversation index and the active conversation's ordered messages. Firestore rules verify that `request.auth.uid` matches the active member document ID.
4. **Presence and typing:** Firebase Realtime Database stores ephemeral `status/{uid}` and `typing/{conversationId}/{uid}` state. Use `.info/connected` and `onDisconnect()`; never use a permanent online flag.
5. **Legacy backend:** Apps Script remains responsible for JANUS account authentication, member directory search, and unrelated JANUS features. It no longer handles chat message transport after V2 cutover.

## Data compatibility

- Reuse the existing Firestore conversation/member/message document layout where possible.
- The Firebase Auth UID must be exactly the same canonical hash used in the existing Firestore member document IDs. Do not invent a second hash algorithm. Confirm the current `janusTokenHash_` implementation before writing the auth bridge or Security Rules.
- Preserve existing conversation IDs, message IDs and timestamps. Do not delete or rewrite the legacy Sheets.
- If V1 message records are missing fields needed by V2, add a controlled, idempotent migration rather than replacing collections.

## Security requirements

- Keep Firestore rules deny-all until the custom-token flow is verified.
- Never put a service-account JSON/private key, HMAC secret, or Apps Script session token in GitHub or client JavaScript.
- Enable IAM Credentials API and grant the Apps Script deployment identity `roles/iam.serviceAccountTokenCreator` on the dedicated service account. Grant the service account only the Firebase Authentication permissions needed to mint custom tokens.
- Add the required `cloud-platform` OAuth scope to Apps Script and re-authorize.
- Custom-token assertions must be short-lived and signed server-side. The Apps Script endpoint must validate the JANUS session before issuing one.
- Firestore rules must enforce membership for every conversation/message read and write; users may only write messages as their own UID/email.
- Realtime Database rules must limit each user to writing their own presence/typing node and limit typing reads/writes to conversation members.
- Never make Firestore or Realtime Database public to `auth == null`.

## Implementation stages

### Stage 0 — Baseline and compatibility (current)
- Create an isolated V2 branch.
- Confirm the exact hash helper, account-session validator, current script loading order and Firebase project configuration.
- Keep the existing production branch and V1 deployment unchanged.

### Stage 1 — Firebase setup
- Confirm Firebase project `janus-web-app`.
- Enable Firebase Authentication and create a dedicated service account for custom-token signing.
- Enable IAM Credentials API; assign least-privilege roles.
- Enable Realtime Database and record its exact database URL.
- Collect the Firebase Web App config (public client config only).

### Stage 2 — Secure identity bridge
- Add an Apps Script action that validates the JANUS account session, builds a short-lived custom-token JWT, and signs it through IAM Credentials `signBlob`.
- Test token minting and Firebase sign-in with a single account before changing the chat client.

### Stage 3 — Rules and data access
- Add Firestore rules for conversation membership, messages, user conversation indexes and read state.
- Add Realtime Database rules for presence and typing.
- Test rules with authenticated non-member and unauthenticated clients; both must be denied.

### Stage 4 — Real-time client
- Add a dedicated Firebase modular-SDK module.
- Replace the polling loop with Firestore `onSnapshot()` listeners.
- Use atomic writes for message + conversation preview + member indexes.
- Use RTDB `onDisconnect()` for presence and expiring typing state.
- Preserve existing chat UI and interaction design where possible.

### Stage 5 — Migration and acceptance
- Reconcile V1 Firestore data with the V2 schema without deleting it.
- Test with two separate JANUS accounts and at least one 3-member group.
- Verify instant delivery, reconnect, offline/online transitions, typing, unread/read state, membership denial, and no refresh/polling.
- Cut over only after all tests pass. Keep rollback instructions and legacy Sheets.

## Acceptance criteria

- A message appears on the recipient's open chat without refresh and without periodic polling.
- A non-member cannot read a conversation or subscribe to its messages.
- An unauthenticated client cannot read or write any chat data.
- Presence becomes offline after disconnect, including unexpected tab/network loss.
- Existing JANUS login, applications, uploads, admin, voting and winners continue to work.
- V1 data and legacy Sheets remain recoverable until the owner explicitly approves cleanup.

## Current blocker for Stage 0

Before implementing the UID bridge and rules, retrieve the exact `janusTokenHash_` helper from Apps Script `Code.gs`. The existing member document IDs are derived from it, so matching it exactly is mandatory.
