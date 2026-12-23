# Architecture

```
src/
  domain/          framework-free business logic (no React)
    types.ts       plain JSON-serialisable types
    policy.ts      central rules: classification, end dates, routing, validation, duplicates (pure, frozen)
    engine.ts      state machines for requests and keys, simulated integrations, append-only audit
    seed.ts        people, tools, bundles, incidents, demo adjustments
    tableA.ts      the 35-key mock inventory from the workbook
    scenarios.ts   the four guided journeys and hard cases
    *.test.ts      Vitest unit tests
  state/store.ts   bridges the engine to React (useSyncExternalStore) and saves to localStorage
  components/
    ui/            Button, Card, Badge, Field, Dialog/Sheet, Tabs, Toast (Radix + Tailwind)
    app/           Shell (sidebar, top bar, demo banner, scenario guide), simulation panel, domain badges, audit list
  pages/           one file per screen
e2e/               Playwright tests
```

## Key design choices

**Rules are separate from state, and state is separate from UI.** `policy.ts` only computes; it never mutates. Risk is derived from a grant's access attributes and end date. A bundle's catalog label is passed in but never read by a rule, which is how "bundle admins can't override central risk" is enforced in code, not just in copy.

**Explicit state machines.** `REQUEST_TRANSITIONS` and `KEY_TRANSITIONS` list every allowed move. Any other move throws, so an impossible state (for example `revoked_verified → active`, `dormant_owner_check → revocation_pending` without the tool admin, or `revocation_sent → revoked_verified` without a verification step) can't happen silently.

**Two error types.** `PolicyError` means the rules refused the action (for example self-approval). `NetworkError` means a simulated system failed; the engine guarantees nothing was half-saved. The UI's `useRunner` shows a success toast only when the action returned normally, and never on either error.

**Idempotent submission.** Every request form carries a client ID. Re-submitting the same ID (after a lost confirmation or a double click) returns the existing request and logs `duplicate_submission_ignored`.

**Append-only audit.** Each audit entry is `Object.freeze`d when written and the log is only ever appended to. System actions are attributed to "Kestrel Access (automatic)", never to a person.

**Original vs granted.** A request stores `original` + `originalRisk` and `grant` + `risk` separately. Narrowing changes only the grant, re-classifies it, and adds or drops the security step accordingly.

**Simulated time.** The engine owns a clock. Advancing it evaluates escalations (counted in working hours, Mon–Fri 09:00–17:00 IST, by `workingHoursBetween` in `policy.ts`), the 15-minute break-glass timeout (elapsed minutes), the 24-hour emergency expiry, end dates and the 5-day renewal grace, and the 14-day dormant owner deadline.

**Persistence.** The whole state is plain JSON, saved to `localStorage` under a versioned key. A refresh or deep link resumes where the visitor was; a version change or corrupt data falls back to the seed.

## Hosting

Static build (`dist/`) served by Vercel with an SPA rewrite (`vercel.json`). There is no server, database or secret; nothing about the deployment depends on Claude or any AI service.
