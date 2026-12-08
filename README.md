# JANUS — THE DESIGN ARENA

JANUS is a GitHub Pages frontend connected to a separately deployed Google Apps Script backend.

## Production website

https://dilashan20.github.io/janus-the-design-arena/

## Current website features

- Responsive JANUS landing page and competition information
- JANUS account login, registration and profile management
- Google Sign-In verification
- Application submission with resumable design-file uploads (up to 50 MB)
- Admin application review
- Public gallery, voting controls and winner publication
- Admin-only dashboard and member control tools
- Privacy policy and a progressive web app (PWA) offline shell

## Chat removal

The JANUS chat interface and its frontend assets have been removed from the website. Existing chat records in Firestore and Google Sheets have been preserved. Legacy chat routes in the separately deployed Apps Script backend have not yet been removed and are not exposed by the current website.

## Architecture

- Frontend: HTML, CSS and vanilla JavaScript in this repository.
- Hosting: GitHub Pages, published from `main`.
- Backend: Google Apps Script web app, deployed separately from this repository.
- Data and files: Google Sheets, Google Drive and Firestore for legacy chat records.
- PWA: `janus-sw.js` manages a versioned offline cache.

The Apps Script source and deployment are not maintained in this Git repository. Do not change backend actions or deploy a new Apps Script version without reviewing the complete source and verifying a rollback path.

## Validation

A dependency-free static smoke test is available:

```bash
node scripts/validate-site.cjs
```

GitHub Actions runs these checks on pushes and pull requests. The checks validate JavaScript syntax, inline scripts, HTML IDs and anchors, form structure, local assets, the service-worker cache list and the PWA manifest.

These are static checks. They do not replace live end-to-end tests of Google Sign-In, account sessions, uploads, admin authorization, gallery, voting or winner publication.

## Publishing

1. Review and merge the verified changes into `main`.
2. Confirm the GitHub Pages deployment workflow succeeds.
3. Open the production URL in a fresh browser session.
4. Verify the backend-dependent features against the deployed Apps Script service.

## Known operational limits

- The Apps Script backend is external to this repository and must be tested separately.
- Legacy Chat backend routes and stored Chat data remain preserved pending a separate backend cleanup.
- The Member Control Center's reminders, tracking notes, practice scorecard and analytics snapshot are browser-local tools, not shared JANUS records.
- Analytics and Search Console are not configured in this repository.
