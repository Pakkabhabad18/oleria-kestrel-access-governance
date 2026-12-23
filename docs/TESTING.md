# Testing

## Unit tests (Vitest): `npm test`

29 tests in `src/domain/policy.test.ts` and `src/domain/engine.test.ts`:

- classification (each High condition, labels ignored), end-date maximums
- routing never assigns the requester or one person to two roles, across every tool and person
- workbook facts recomputed from Table A (35 keys, 14 with no owner, 13 High in the sheet's column, 15 High by the central rule, and so on)
- the four journeys end to end at engine level
- network lost and lost confirmation (idempotency), approval service down, integration down
- renewal, expiry vs revocation, dormant review (including the owner-admin independence rule), two-step revocation and its failure, owner leaving
- compromised key: authorization, dependency acknowledgement, independent review
- bundle labels can't change risk; audit entries are frozen; state survives a JSON round trip

## Browser tests (Playwright): `npm run test:e2e`

29 tests in `e2e/`, run against the production build (`vite preview`):

- **Journeys:** Fatima, Nikhil, Lisa, Sana (break-glass path) and Sana (on-call approval path)
- **Rules:** self-approval blocked, bundle relabel keeps risk, tool admin narrows with rationale (original kept, security step dropped), escalation after 4 hours, renewal decided by the other admin, end date passing never shows Active or Revoked, owner leaving, reconciliation queues, emergency revocation of K-003 with verification and independent review, dormant review with failed revocation and retry
- **Failures:** connection lost, lost confirmation (one request, never two), integration unavailable then retry, approval service unavailable, notification failure then retry, stale inventory
- **App:** every route loads directly and after refresh with no console errors, 404 page, state persists and Reset restores the seed, sidebar navigation, inventory search/filter/sort, scoped visibility, secret never rendered, no horizontal overflow at 820 px and 1024 px, mobile navigation

## Last recorded run

Run on 23 Dec 2026 in the build container (Chrome stable via `CHROME_PATH`): unit 29/29 passed, browser 29/29 passed, `npm run build` (includes `tsc -b`) clean. The same 29 browser tests also passed against the live Vercel deployment the same day.
