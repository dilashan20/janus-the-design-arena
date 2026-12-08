# JANUS Real-Time Chat — staged implementation

This branch is an isolated implementation track. It does not replace the live site, the JANUS account system, the existing Apps Script chat API, or legacy Sheets.

## What is included

- `JanusFirebaseAuth.gs`: issues a Firebase custom token only after validating the existing JANUS session. Firebase UID is derived with the same `janusFsChatHash_(email)` function used for Firestore member document IDs.
- `janus-firestore.rules`: authenticated, membership-checked, read-only client access. All writes remain on the trusted Apps Script backend.
- `janus-chat-realtime.js`: Firebase Auth + Firestore snapshot adapter. It emits events for live conversation index, conversation metadata, and message updates.
- `JANUS-REALTIME-CHAT-SETUP.md`: integration and deployment checklist.

## Critical: this is not production-enabled yet

The adapter is not loaded by `index.html`, and the existing polling chat remains untouched. This is intentional: the Firebase Web App config, service-account credentials, Apps Script route, Firestore Rules deployment, and two-account security tests must be completed before switching the UI. Do not merge this branch or deploy it to the live site yet.

## Data safety

- Do not delete or modify the legacy Chat Sheets.
- Do not run `migrateJanusChatSheetsToFirestore()` again unless a deliberate migration is planned.
- Do not make Firestore public.
- Never put a service-account private key in GitHub, HTML, or JavaScript.
- Keep Firestore client writes denied until a separately reviewed write model and rules are ready.
