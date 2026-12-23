# Testing

## Unit tests (Vitest): `npm test`

49 tests in `src/domain/policy.test.ts` and `src/domain/engine.test.ts`:

- classification (each High condition, labels ignored), end-date maximums
- routing never assigns the requester or one person to two roles, across every tool and person
- workbook facts and **every number in the brief** recomputed from Table A (see `docs/submission/numerical-audit.md`)
- the four journeys end to end at engine level
- network lost and lost confirmation (idempotency), approval service down, integration down
- **dormant keys:** owner asked "Still needed?" with a 14-day deadline; owner confirmation (justification required, attestation recorded, back to Active); owner rejection (dependency assessment by the tool admin, then dependency-checked revocation); no response after 14 days (escalated to the tool admin, never disabled; the owner-admin can't keep their own key, security decides); missing owner (routed to the tool admin and the responsible manager, who can propose a new owner); owner leaving mid-check
- **granted end dates:** a High request with no end date is submitted as High but cannot be issued without an end date of at most 30 days; the original request and its High classification are preserved; a request High only for its missing end date becomes Standard once dated
- **approve with less access:** reducing to a Standard bundle allows up to 90 days (and rejects more); reducing while the grant stays High (Salesforce admin → read all objects) keeps the 30-day limit and the security step
- **business calendar:** working hours only Mon–Fri 09:00–17:00 IST; Friday 15:00 → Monday 11:00 is 4 hours; weekends and nights count 0; a Friday-afternoon request escalates on Monday at 11:00 and not a minute earlier; the emergency break-glass timer still counts elapsed minutes
- **renewal grace:** after 5 days past the end date, critical key K-031 becomes Renewal overdue (still on), the decision is escalated and audited, with or without a renewal request; a rejected renewal returns the key to Active without extending it
- renewal, expiry vs revocation, two-step revocation and its failure, owner leaving
- compromised key: authorization, dependency acknowledgement, independent review
- bundle labels can't change risk; audit entries are frozen; state survives a JSON round trip

## Browser tests (Playwright): `npm run test:e2e`

42 tests in `e2e/`, by default against the production build (`vite preview`, started automatically):

- **Journeys:** Fatima, Nikhil, Lisa, Sana (break-glass path) and Sana (on-call approval path)
- **Dormant and grants (`dormant-and-grants.spec.ts`):** owner confirms from the inbox with a justification (short answer refused); no answer for 14 days escalates to the tool admin, the owner-admin gets no keep button and security keeps it; a key with no valid owner reaches the responsible manager's inbox; a High request with no end date is refused until the tool admin sets an end date within 30 days, then issues with the original High request on record
- **Extended rules (`rules-extended.spec.ts`):** narrowing Salesforce admin to "read all objects" stays High (30-day limit refused at 56 days, security step kept); a Friday 14:00 request is not escalated over the weekend and is by Monday evening; renewal grace on K-031; notification failure during the dormant flow (answer saved, failure shown); a persona without the right role sees no decision, dormant or revocation controls
- **Slack card and tour (`slack-card.spec.ts`):** the simulated Slack card refuses a grant with no end date and narrows Nikhil's request to Standard through the same engine, and the result shows on the request page; each Start-here step opens a real flow and Skip is remembered
- **Front page (`landing.spec.ts`):** each of the four requests and the three decider moments opens the real flow, and the workspace and home links work
- **Tabs (`tabs-and-integrity.spec.ts`):** a decision in one tab appears in another without reload; a tab with an out-of-date copy has its action refused and nothing is overwritten
- **Rules:** self-approval blocked, bundle relabel keeps risk, tool admin narrows with rationale (original kept, security step dropped), escalation after 4 working hours, renewal decided by the other admin, end date passing never shows Active or Revoked, owner leaving, reconciliation queues, emergency revocation of K-003 with verification and independent review, dormant owner releases then failed revocation and retry
- **Failures:** connection lost, lost confirmation (one request, never two), integration unavailable then retry, approval service unavailable, notification failure then retry, stale inventory
- **App:** every route loads directly and after refresh with no console errors, 404 page, state persists and Reset restores the seed, sidebar navigation, inventory search/filter/sort, scoped visibility, secret never rendered, no horizontal overflow at 820 px and 1024 px, mobile navigation

### Remote mode

```bash
npm run test:e2e:live                                   # the live Vercel URL
BASE_URL=https://<any-deployment> npx playwright test   # any deployed copy
```

With `BASE_URL` set, no local server is started and failed tests are retried once (network). Each test uses a fresh browser context, so demo state never leaks between tests; nothing is written to the deployment.

## Coverage by level

| Level | What it covers |
| --- | --- |
| Unit-tested | Policy rules, routing, engine state machines, every brief number, working-hour arithmetic, failure handling |
| Browser-tested | The four journeys, dormant flow, grant end dates, narrowing, escalation, renewal, failures, tabs, routes and refresh, visibility, responsive layout |
| Integration-tested | Not applicable: there is no backend or real integration; integrations are simulated in the engine |
| Manually checked | Screenshots of the main screens; the brief PDF page images; the demo banner |
| Not tested | Accessibility with an automated checker or screen reader; browsers other than Chrome; mobile phones below 820 px beyond the menu |

## Last recorded run

23 Dec 2026, build container, Chrome stable via `CHROME_PATH`, local production build: `tsc -b` clean, unit 49/49 passed, browser 42/42 passed. Live-URL results are reported in the release note after each deployment.
