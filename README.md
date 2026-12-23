# Kestrel Access Governance

A working prototype of how people at Kestrel (a fictional 500-person company) **request, approve, own and turn off API keys**. Built for the Oleria Product Intern assignment by **Prakash Bhabad**.

**Live demo:** https://oleria-kestrel-access-governance.vercel.app · no sign-in · works on desktop and tablet.

> **Demo mode.** All data is mock data and every integration is simulated in the browser. No real API key, secret or external system is created, stored, rotated or changed. Secret values are never displayed: a key is identified only by its last 4 characters.

![Overview](docs/screenshots/01-overview.png)

## The problem

Kestrel's security team found 600 API keys. In a 35-key sample, 40% have no owner, none has an end date, and 3 of the 10 keys that something critical depends on are unowned. A leaked key took 3 days to trace. Meanwhile the sanctioned path took 5 days, and a personal key takes 2 minutes. **The problem is not unapproved keys. It is keys with no person, no purpose and no end, plus a sanctioned path slower than going around it.**

## Product thesis

Not another approval portal: an **ownership-first** process where getting a key the sanctioned way is the fastest way, and every key leaves with an owner, a backup, a purpose and an end date. Approval effort follows risk; security sees only High requests. Nothing is switched off blindly: dormant and expired keys go to a person, and only a verified revocation counts as off.

## Two-minute tour

Open the [live demo](https://oleria-kestrel-access-governance.vercel.app). The front page shows the problem in three numbers, then the four Table B requests (one click each, Sana included) and three decider moments. The [Overview](https://oleria-kestrel-access-governance.vercel.app/overview) in the full workspace has the same walk as seven steps under **Start here**. Steps that load a scenario reset the demo first.

| # | What to see | Where |
| --- | --- | --- |
| 1 | **Paved road:** Fatima gets a low-risk key instantly, but only with an owner, a backup and an end date | Start here → 1, or Load scenario → Fatima |
| 2 | **High risk, narrowed:** Nikhil asks for org-wide GitHub admin with no end date; see why it is High, then grant least privilege | Start here → 2, or Load scenario → Nikhil |
| 3 | **Decide in Slack:** Marcus approves a request on the simulated Slack card (the "Slack (simulated)" tab) | Start here → 3, or [/requests/REQ-2401](https://oleria-kestrel-access-governance.vercel.app/requests/REQ-2401) as Marcus |
| 4 | **Ownership kept:** Lisa finds K-013 already does her job and takes it over: no duplicate key | Start here → 4, or Load scenario → Lisa |
| 5 | **Dormant, owner first:** Neha is asked whether K-026 is still needed; no answer in 14 days goes to the tool admin | Start here → 5, or [/keys/K-026](https://oleria-kestrel-access-governance.vercel.app/keys/K-026) as Neha |
| 6 | **Turned off, verified:** Kabir releases K-008; revocation needs a dependency check and only counts once verified | Start here → 6, or [/keys/K-008](https://oleria-kestrel-access-governance.vercel.app/keys/K-008) as Kabir |
| 7 | **Accountability:** every decision, failure and retry is recorded in the audit trail | Start here → 7, or [/audit](https://oleria-kestrel-access-governance.vercel.app/audit) |

**Emergency (the fourth Table B request, not in the seven steps):** Load scenario → **Sana**. The on-call lead approves 24-hour access in one tap; with no answer after 15 minutes, Sana can use restricted break-glass; the key is always independently reviewed.

**Reset demo data** in the banner restores the seed at any time. The **Simulation** button advances the clock and injects failures (network, notifications, approval service, tool outages, failed revocation).

## What it shows

The product idea is a **paved road plus a monthly sweep**: make the sanctioned path the fastest way to get a key, attach a named owner, backup and end date to every key, and reconcile each tool's key list monthly so bypass keys and legacy keys reach a person instead of being switched off blindly.

| Screen | What you can do |
| --- | --- |
| Overview | Registry KPIs (inventory, High risk, no owner, no end date, pending, renewal overdue, open incidents), baseline vs illustrative targets, keys by tool and risk, recent events |
| API key inventory | Search; filter by tool, owner, risk, lifecycle and expiry; sort columns; owner and backup, expiry, last used, dependencies |
| Request access | Catalog bundles by job, live risk preview with reasons, least-privilege recommendation, duplicate detection with takeover, mandatory owner, backup, end date and criticality, validation |
| Approval inbox | Pending decisions with requester, tool, purpose, risk and role; dormant keys waiting on you (as owner, tool admin or responsible manager); independent reviews; stuck requests for security |
| Request details | Original vs granted access (both kept, each with its own risk), approval chain, approve / approve with less / ask / reject with rationale, granted end date (required before a no-end-date request can be issued), notifications with retry, audit timeline |
| Key details and lifecycle | Active, Renewal pending, Renewal overdue, Dormant: owner asked, Dormant: admin review, Expired (not revoked), Revocation in progress, Revoked and verified; renewal, backup, ownership transfer, owner "Still needed?" answer with attestation, admin keep-or-revoke decision, two-step revocation |
| Incident center | Report a compromised key with severity and reference, containment decision with rationale and acknowledged dependencies, send and verify revocation, downstream impact, independent post-incident review |
| Governance and policy | Central risk rules and guardrails (read-only), bundles and catalog labels, expiry and emergency policy, monthly reconciliation, separate legacy and bypass queues, routing evidence |
| Audit history | Event log with search, filters and CSV export. The app has no way to edit or delete an entry, but it lives in browser storage, so it is not tamper-proof |

Plus **Demo scenarios**, a **persona switcher** (stands in for sign-in) and a **Simulation panel** (advance the clock; inject network, notification, Slack, approval-service, integration, stale-inventory and revocation failures; mark someone as having left).

## The four journeys

Load any of them from the banner (**Load scenario**) or the Demo scenarios page. Each one resets to a clean seeded state and shows a guide that ticks itself off as you go.

1. **Fatima** (CS analyst): Salesforce read-only. The catalog recommends a pre-approved bundle; owner, backup and end date are still mandatory; the key is issued instantly with an accurate status.
2. **Nikhil** (ML engineer): org-wide GitHub admin with no end date is **High** (admin, org-wide, no end date; the "Routine" catalog label is ignored). Accepting the least-privilege recommendation drops it to Standard; the GitHub admin and his manager approve independently; the original request is preserved next to the grant.
3. **Lisa** (Marketing Ops): a HubSpot lead sync. **K-013** already does this job, has no owner and is in use. She takes it over (tool admin confirms) instead of creating a duplicate.
4. **Sana** (SRE): emergency access for open SEV-1 **INC-4471**. One-tap on-call approval, or restricted break-glass after 15 minutes; 24-hour expiry with no automatic extension; security notified; a permanent request filed automatically; mandatory independent review. After 24 hours the key shows **Expired, not revoked**.

The Demo scenarios page also lists hard cases: self-approval blocked, emergency revocation of a production-dependent key (K-003), a bundle admin trying to relabel risk, the dormant-key flow (owner confirms, owner releases then failed revocation, no answer for 14 days, no valid owner), an owner leaving with no backup, and renewal.

## Policy rules implemented

- **High** if any of: administrator access, sensitive data, organization-wide scope, or no end date. Rules are central and frozen; catalog labels are display text only.
- Low = pre-approved read-only bundle on non-sensitive data, with an end date (issued instantly). Standard = everything else that is not High.
- End dates: 90 days for Low and Standard, 30 for High, 24 hours for emergency. **No automatic extension.**
- A High request may be **submitted** with no end date (it stays on record as High), but **no key is issued without a finite end date**: the tool admin or security sets it, at most 30 days when approved as requested.
- **Approve with less access** re-classifies the grant first, then applies that level's maximum (High 30 days, Standard/Low 90).
- Routing: manager and tool admin in parallel; security as a second stage for High. **No self-approval**: routing skips the requester and anyone already deciding; with no independent approver it goes to security. No answer in **4 working hours** escalates to a backup approver; over **one working day** puts it on security's stuck list. Working hours: Monday to Friday, 09:00–17:00 IST (no public-holiday calendar). The 15-minute emergency timer counts elapsed minutes.
- Tool admins and security can narrow access; managers can't. The original request and its risk are always kept.
- Emergency fallback (no on-call answer in 15 minutes, **or the approval service is down**) only for predefined emergency bundles; incident reference required, security paged, 24-hour expiry, always independently reviewed.
- **Expired is not revoked.** Revocation is two steps: send, then verify. Nothing counts as off until verified; failures are shown as failures.
- **Dormant** (90 days unused): the owner is asked **"Still needed?"** and has **14 calendar days**. *Yes* needs a justification and is recorded as an attestation; the key returns to Active. *No* sends a dependency assessment to the tool admin. *No answer in 14 days* escalates to the tool admin for an explicit keep or revoke decision. *No valid owner* (or the owner left): straight to the tool admin and the responsible manager. **Never switched off automatically**; every step is audited. An owner who is also the only admin can't keep their own key; security decides.
- **Renewal grace:** after the end date, 5 days of grace with reminders. Then critical keys and keys with production dependencies become **"Renewal overdue"**, stay on, and the renewal decision is escalated to security's list (owner, manager and tool admin notified, audited). Other keys show "Expired, not revoked" until a revocation is verified. Nothing is switched off silently.
- Emergency revocation of a compromised key: security or an authorized incident commander may revoke despite production dependencies, recording the rationale and affected dependencies, then verify, then an independent post-incident review.
- Text that looks like a credential is blocked in every free-text field.

## Stack

React 18, TypeScript (strict), Vite 5, Tailwind CSS v4, Radix UI primitives styled in the shadcn/ui pattern, Lucide icons, Recharts (one chart), React Router 6, Zustand, Inter (bundled, no font CDN). Tests: Vitest and Playwright. No backend, database, auth service or paid API: the prototype is a static single-page app and keeps its demo state in `localStorage`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/TESTING.md](docs/TESTING.md).

## Documents

- [PRODUCT_JOURNEY.md](docs/PRODUCT_JOURNEY.md) ([PDF](docs/submission/kestrel-product-journey.pdf)): what I found, the options, every decision and why, and what changed after review
- [SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md): adversarial review and what production enforcement needs
- [ARCHITECTURE.md](docs/ARCHITECTURE.md): how the prototype is built, plus the proposed production architecture
- [TESTING.md](docs/TESTING.md): what is tested and at which level
- [OLERIA_PRODUCT_FIT.md](docs/OLERIA_PRODUCT_FIT.md): how Kestrel relates to Oleria's documented capabilities

The final brief, the original mock-data workbook, product strategy, decision log, data dictionary, numerical audit and the archived market research are in [docs/submission/](docs/submission/).

## Run locally

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # type-check and production build to dist/
npm test             # unit tests (Vitest)
npx playwright install chromium   # once, if you have no local Chrome
npm run test:e2e     # browser tests against the production build
npm run test:e2e:live   # the same browser tests against the live Vercel URL
BASE_URL=https://your-preview.vercel.app npx playwright test   # any deployed copy
```

With `BASE_URL` set, Playwright does not start the local preview server.

Set `CHROME_PATH=/path/to/chrome` to run Playwright with an installed Chrome instead of its bundled Chromium.

## Deploy (Vercel)

Import the repository at vercel.com/new. `vercel.json` sets framework Vite, build `npm run build`, output `dist`, an SPA rewrite so deep links and refreshes work, and basic security headers. No environment variables or secrets are needed. Pushes to `main` deploy to production; other branches get preview URLs.

## Limitations

- Prototype only: all state is in the browser (per visitor, per device). Open tabs stay in sync; a tab working on an out-of-date copy has its action refused rather than overwriting another tab. Reset demo data restores the seed.
- Personas stand in for sign-in; visibility rules (who sees which keys and justifications) are enforced in the client only.
- Integrations (issuing, revocation, Slack, email, HR leaver signal, incident tool, tool inventories) are simulated.
- Working hours have no public-holiday calendar. The simulated clock starts Mon 4 Jan 2027, one week after an assumed launch on 28 Dec 2026.
- The registry starts from the 35-key mock sample (Table A), not the 600 keys the assignment describes. Targets marked "Illustrative" are proposals, not data.
- The brief's path for a request that matches no bundle (it goes to the tool admin, never auto-denied) is not built: the form offers catalog bundles only.
- The Slack card is drawn inside the web app and calls the same decision actions; there is no Slack workspace or app.
- Tested in Chrome (desktop 1440 px, tablet 820 px, small laptop 1024 px). No automated accessibility check yet.

## Testing evidence

Last local run on the release commit: typecheck clean, **49 unit tests** and **42 browser tests** passed. The browser suite also runs against the live URL (`npm run test:e2e:live`). [docs/TESTING.md](docs/TESTING.md) separates what is unit-tested, browser-tested, manually checked and not tested. [docs/SECURITY_REVIEW.md](docs/SECURITY_REVIEW.md) covers the adversarial review: every control here runs in the browser and is **not** production security.

## Roadmap (beyond the prototype)

1. **Next 90 days:** real SSO and a server-side API enforcing the same policy module; Slack app for decisions; issuance and revocation for the 5 busiest tools; the first monthly reconciliation and legacy wave 1 (critical keys with no owner).
2. **Then:** legacy waves 2–3, event-triggered discovery to close the gap between sweeps, holiday calendars, approver availability.
3. **Deliberately not built:** risk scoring models, access certification campaigns, automatic disabling of anything.

## AI disclosure

AI assistance (Claude, by Anthropic) was used to help write the code, tests and documentation, generate the mock data and review the design. The problem framing, product decisions and trade-offs were made and reviewed by Prakash Bhabad.
