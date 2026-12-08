# JANUS — RELEASE READINESS AND OPERATIONS

## Current production architecture

- Frontend: static HTML, CSS and vanilla JavaScript hosted by GitHub Pages.
- Backend: separately deployed Google Apps Script web app.
- Accounts and identity: JANUS account service plus Google Sign-In verification.
- Applications and design files: Apps Script, Google Sheets and Google Drive resumable uploads.
- Public competition features: gallery, voting and winners.
- PWA: versioned service-worker offline shell.
- Chat: removed from the website frontend. Historical Firestore and Google Sheets records are preserved.

## Completed repository hardening

- [x] Removed the Chat launcher, messenger interface, dialogs and frontend assets.
- [x] Removed deleted Chat assets from the service-worker precache list.
- [x] Incremented the service-worker cache version to invalidate the previous offline shell.
- [x] Fixed the Member Control Center JavaScript syntax error that prevented the feature-suite script from loading.
- [x] Added a source-window check to isolate responses from the JANUS Apps Script request iframe.
- [x] Added dependency-free static smoke checks and a GitHub Actions workflow.

## Static validation scope

The repository smoke checks validate:
- JavaScript syntax for all first-party JavaScript files.
- Inline JavaScript syntax in the homepage.
- Duplicate HTML IDs and broken in-page anchors.
- Form tag balance and nested-form errors.
- Local files referenced by the homepage.
- All files listed in the service-worker precache.
- JSON validity of the PWA manifest.
- Absence of removed Chat frontend references.

## Separate backend work still requiring verification

The Apps Script project is not stored in this repository. The complete deployed source must be reviewed before any backend change. In particular:
- Remove legacy Chat routes and helper functions only after tracing dependencies.
- Preserve existing Firestore and Sheets records unless a separate explicit deletion is approved.
- Verify account login, Google Sign-In, profile updates, password changes and logout.
- Verify 50 MB resumable uploads and recovery from interrupted chunks.
- Verify admin authorization on the server for application review, voting and winner updates.
- Verify gallery and public winner data against the deployed backend.
- Record the active deployment version and a rollback procedure before publishing backend changes.

## Release rule

A successful GitHub Pages build or static smoke test does not prove that external Apps Script, Google OAuth, Drive, Sheets or Firestore operations work. Mark the project fully released only after the live end-to-end checks above have passed.
