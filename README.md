# Kestrel Access Governance

A working prototype of how people at Kestrel (a fictional 500-person company) **request, approve, own and turn off API keys**. Built for the Oleria Product Intern assignment by **Prakash Bhabad**.

**Live demo:** https://oleria-kestrel-access-governance.vercel.app · no sign-in · works on desktop and tablet.

> **Demo mode.** All data is mock data and every integration is simulated in the browser. No real API key, secret or external system is created, stored, rotated or changed. Secret values are never displayed: a key is identified only by its last 4 characters.

![Overview](docs/screenshots/01-overview.png)

## What it shows

The product idea is a **paved road plus a monthly sweep**: make the sanctioned path the fastest way to get a key, attach a named owner, backup and end date to every key, and reconcile each tool's key list monthly so bypass keys and legacy keys reach a person instead of being switched off blindly.

| Screen | What you can do |
| --- | --- |
| Overview | Registry KPIs (inventory, High risk, no owner, no end date, pending, renewal overdue, open incidents), baseline vs illustrative targets, keys by tool and risk, recent events |
| API key inventory | Search; filter by tool, owner, risk, lifecycle and expiry; sort columns; owner and backup, expiry, last used, dependencies |
| Request access | Catalog bundles by job, live risk preview with reasons, least-privilege recommendation, duplicate detection with takeover, mandatory owner, backup, end date and criticality, validation |
| Approval inbox | Pending decisions with requester, tool, purpose, risk and role; independent reviews; stuck requests for security |
| Request details | Original vs granted access (both kept, each with its own risk), approval chain, approve / approve with less / ask / reject with rationale, notifications with retry, audit timeline |
| Key details and lifecycle | Active, Renewal pending, Renewal overdue, Dormant review, Expired (not revoked), Revocation in progress, Revoked and verified; renewal, backup, ownership transfer, dormant decision, two-step revocation |
| Incident center | Report a compromised key with severity and reference, containment decision with rationale and acknowledged dependencies, send and verify revocation, downstream impact, independent post-incident review |
| Governance and policy | Central risk rules and guardrails (read-only), bundles and catalog labels, expiry and emergency policy, monthly reconciliation, separate legacy and bypass queues, routing evidence |
| Audit history | Append-only event log with search, filters and CSV export |

Plus **Demo scenarios**, a **persona switcher** (stands in for sign-in) and a **Simulation panel** (advance the clock; inject network, notification, Slack, approval-service, integration, stale-inventory and revocation failures; mark someone as having left).

## The four journeys

Load any of them from the banner (**Load scenario**) or the Demo scenarios page. Each one resets to a clean seeded state and shows a guide that ticks itself off as you go.

1. **Fatima** (CS analyst): Salesforce read-only. The catalog recommends a pre-approved bundle; owner, backup and end date are still mandatory; the key is issued instantly with an accurate status.
2. **Nikhil** (ML engineer): org-wide GitHub admin with no end date is **High** (admin, org-wide, no end date; the "Routine" catalog label is ignored). Accepting the least-privilege recommendation drops it to Standard; the GitHub admin and his manager approve independently; the original request is preserved next to the grant.
3. **Lisa** (Marketing Ops): a HubSpot lead sync. **K-013** already does this job, has no owner and is in use. She takes it over (tool admin confirms) instead of creating a duplicate.
4. **Sana** (SRE): emergency access for open SEV-1 **INC-4471**. One-tap on-call approval, or restricted break-glass after 15 minutes; 24-hour expiry with no automatic extension; security notified; a permanent request filed automatically; mandatory independent review. After 24 hours the key shows **Expired, not revoked**.

The Demo scenarios page also lists hard cases: self-approval blocked, emergency revocation of a production-dependent key (K-003), a bundle admin trying to relabel risk, dormant review with a failed revocation, an owner leaving with no backup, and renewal.

## Policy rules implemented

- **High** if any of: administrator access, sensitive data, organization-wide scope, or no end date. Rules are central and frozen; catalog labels are display text only.
- Low = pre-approved read-only bundle on non-sensitive data, with an end date (issued instantly). Standard = everything else that is not High.
- End dates: 90 days for Low and Standard, 30 for High, 24 hours for emergency. **No automatic extension.**
- Routing: manager and tool admin in parallel; security as a second stage for High. **No self-approval**: routing skips the requester and anyone already deciding; with no independent approver it goes to security. No answer in 4 hours escalates to a backup approver; over 24 hours puts it on security's stuck list.
- Tool admins and security can narrow access; managers can't. The original request and its risk are always kept.
- Emergency fallback only for predefined emergency bundles; always independently reviewed.
- **Expired is not revoked.** Revocation is two steps: send, then verify. Nothing counts as off until verified; failures are shown as failures.
- Dormant (90 days unused) keys go to the tool admin for a decision. An owner who is also the admin can't keep their own key; another admin or security decides.
- Critical keys and keys with production dependencies are **never switched off automatically** at their end date: they become "Renewal overdue".
- Emergency revocation of a compromised key: security or an authorized incident commander may revoke despite production dependencies, recording the rationale and affected dependencies, then verify, then an independent post-incident review.
- Text that looks like a credential is blocked in every free-text field.

## Stack

React 18, TypeScript (strict), Vite 5, Tailwind CSS v4, Radix UI primitives styled in the shadcn/ui pattern, Lucide icons, Recharts (one chart), React Router 6, Zustand, Inter (bundled, no font CDN). Tests: Vitest and Playwright. No backend, database, auth service or paid API: the prototype is a static single-page app and keeps its demo state in `localStorage`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/TESTING.md](docs/TESTING.md).

## Run locally

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # type-check and production build to dist/
npm test             # unit tests (Vitest)
npx playwright install chromium   # once, if you have no local Chrome
npm run test:e2e     # browser tests against the production build
```

Set `CHROME_PATH=/path/to/chrome` to run Playwright with an installed Chrome instead of its bundled Chromium.

## Deploy (Vercel)

Import the repository at vercel.com/new. `vercel.json` sets framework Vite, build `npm run build`, output `dist`, an SPA rewrite so deep links and refreshes work, and basic security headers. No environment variables or secrets are needed. Pushes to `main` deploy to production; other branches get preview URLs.

## Limitations

- Prototype only: all state is in the browser (per visitor, per device). Reset demo data restores the seed.
- Personas stand in for sign-in; visibility rules (who sees which keys and justifications) are enforced in the client only.
- Integrations (issuing, revocation, Slack, email, HR leaver signal, incident tool, tool inventories) are simulated.
- Escalation counts clock hours, not working hours. The simulated clock starts Mon 4 Jan 2027, one week after an assumed launch on 28 Dec 2026.
- The registry starts from the 35-key mock sample (Table A), not the 600 keys the assignment describes. Targets marked "Illustrative" are proposals, not data.
- Tested in Chrome (desktop 1440 px, tablet 820 px, small laptop 1024 px).

## AI disclosure

AI assistance (Claude, by Anthropic) was used to help write the code, tests and documentation, generate the mock data and review the design. The problem framing, product decisions and trade-offs were made and reviewed by Prakash Bhabad.
