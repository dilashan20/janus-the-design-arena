# JANUS — THE DESIGN ARENA
## Upgrade programme (safe-backend track)

This roadmap records the agreed full-platform upgrade scope. Work is staged so the current production website and its Google Apps Script / Sheets / Drive workflows remain protected.

### Guardrails
- Keep the current production site unchanged while work is developed on `upgrade/foundation-hardening-2026-12`.
- Do not change Apps Script, Google Sheets, Drive permissions, authentication, applications, or voting endpoints until the complete Apps Script source is reviewed and a rollback plan exists.
- Never label local browser data as shared, official, live, or server-verified.
- Add no analytics tracking until the owner supplies the GA4 Measurement ID and confirms the privacy notice.
- Promote changes only after static checks and end-to-end checks of login, profile, application upload, gallery, voting, winners, admin access, and chat.

### Phase 1 — Foundation, PWA and audit
- [x] Create an isolated upgrade branch.
- [x] Version the service-worker cache and include the site's first-party CSS, JavaScript, manifest and HTML shell.
- [x] Use safe offline fallbacks; do not return HTML as a substitute for missing JavaScript/CSS.
- [ ] Validate PWA install and offline behaviour on desktop and iOS.
- [ ] Add automated static checks and accessibility checks.
- [ ] Complete frontend and Apps Script security review.

### Phase 2 — Measurement and SEO
- [ ] Configure Google Analytics 4 after receiving the Measurement ID.
- [ ] Configure Google Search Console and sitemap/robots strategy.
- [ ] Add privacy-aware event tracking for registration, application start/completion, submissions and voting, without collecting passwords, tokens or private form contents.
- [ ] Build a real analytics view from verified measurement data.

### Phase 3 — Admin control centre
- [ ] Consolidate competition settings, applications, submissions, voting, winners and notifications.
- [ ] Enforce every admin action on the server, not only by hiding frontend controls.
- [ ] Add searchable audit history and confirmation/undo safeguards.

### Phase 4 — Member experience
- [ ] Keep Member Hub focused on the member profile and portfolio.
- [ ] Move competition countdown and broadcast-notification controls into the Admin Dashboard.
- [ ] Connect member profile, application status and submission history to verified backend records.
- [ ] Add member-visible notification history and read state.

### Phase 5 — Competition engine
- [ ] Add server-validated jury assignments and scoring.
- [ ] Add duplicate-vote protection and voting audit trail.
- [ ] Add winner publication and automatic notifications.
- [ ] Generate verifiable certificates only from confirmed award records.

### Phase 6 — Community, chat and operations
- [ ] Review the current Apps Script chat before changing transport or storage.
- [ ] Improve message sync, delivery/read states and moderation with a tested migration plan.
- [ ] Add backups, restore drills, error monitoring and operational documentation.

### Current limitations
The existing feature-suite reminders, countdown, tracking notes, practice scorecard, analytics snapshot and audit log are browser-local demonstrations. They are not official shared JANUS records. The live backend source is not stored in this repository and must be supplied/retrieved before backend changes can safely begin.
