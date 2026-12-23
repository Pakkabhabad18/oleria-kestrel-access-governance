# Interview defence

Every answer below matches what the prototype actually does or what the docs state as an assumption. "Simulated" means simulated. Format: **Testing** (what the question probes) · **Answer** · **Deeper** · **Follow-up** → **Answer**.

## Problem and strategy

**1. Why this problem?**
- Testing: whether you found the real problem, or just restated the CTO's ask.
- Answer: The 3-day leak trace was an ownership failure, not an approval failure. 40% of sampled keys have no owner and none has an end date.
- Deeper: Approval alone doesn't fix 600 existing keys or the 2-minute workaround. The request is a way to attach an owner, backup, purpose and end date at the cheapest moment.
- Follow-up: "The CTO asked for approvals. Aren't you ignoring that?" → No. Every new key goes through a request; routine keys are approved by policy instantly, so the mandate holds without the 5-day queue.

**2. Why ownership-first?**
- Testing: Product thesis clarity.
- Answer: Every downstream action (renew, review, revoke, respond to a leak) needs a person who can answer for the key.
- Deeper: Discovery tools find orphans afterwards; capturing owner and backup before the key exists prevents them.
- Follow-up: "Owners on paper don't respond." → That's why ownership is measured three ways, including time to identify an owner during an incident, and why the dormant check asks the owner to attest.

**3. Why a paved road?**
- Testing: Adoption thinking.
- Answer: If the sanctioned path is slower than a personal key, people go around it and nothing downstream works.
- Deeper: Low-risk bundles issue instantly. Standard asks the manager and tool admin in parallel. Only High reaches security.
- Follow-up: "What if bundles don't cover a need?" → The brief routes it to the tool admin, never an auto-deny. The prototype doesn't build that path yet; it's a known limitation.

**4. Why not centralise all key creation?**
- Testing: Scope realism.
- Answer: Technical creation in 9+ tools is out of scope and would delay launch. The value is in registration and lifecycle.
- Deeper: Integration workers per tool are the production cost driver. Start with the 5 busiest tools.
- Follow-up: "Then how do you know keys weren't made outside?" → The monthly sweep compares each tool's key list with the registry. The gap between sweeps is a stated limitation.

**5. Why separate legacy remediation?**
- Testing: Prioritisation.
- Answer: Queuing 600 keys on day one would bury owners and 3 security people.
- Deeper: Legacy keys are a baseline worked through in risk waves: critical unowned (3 in the sample), admin unowned (5), dormant unowned (3), then duplicates.
- Follow-up: "Isn't legacy where the risk is?" → Yes, so wave 1 starts at launch with the 3 keys that could stop production. Nothing is auto-disabled.

## Policy

**6. Why 14 days for the dormant owner check?**
- Testing: Whether numbers are reasoned or arbitrary.
- Answer: Two working weeks covers leave and on-call rotations. It's an assumption to tune, not a finding.
- Deeper: No answer escalates to the tool admin for an explicit keep or revoke decision. Nothing is switched off automatically.
- Follow-up: "Quarterly jobs look dormant." → It's an open question in the brief. One fix is asking for usage frequency at request time.

**7. Why these expiry durations?**
- Testing: Risk proportionality.
- Answer: 90 days for Low and Standard, 30 for High, 24 hours for emergency. Higher risk means shorter exposure and more frequent review.
- Deeper: A request may arrive with no end date and is classified High, but nothing is issued without one: at most 30 days when approved as requested.
- Follow-up: "Renewal fatigue?" → Low and Standard renewals are cheap. A reminder goes out 14 days before the end date. We'd measure renewal compliance and adjust.

**8. How does risk classification work?**
- Testing: Precision.
- Answer: High if any of: admin rights, sensitive data, org-wide scope, or no end date. Low is a pre-approved read-only bundle on non-sensitive data with an end date. Everything else is Standard.
- Deeper: The rule is central and frozen. Bundle labels are display text, and tests show relabelling can't change risk.
- Follow-up: "Why 15–17 High a month when the target was under 10%?" → The sample says 13–15 of 35 keys are High by access. We report that honestly and measure for two months before setting a target.

**9. What happens when a High request is narrowed?**
- Testing: Whether you thought about the actual grant versus the request.
- Answer: Risk is recalculated on the granted bundle first, then that level's limit applies. The original request and its High classification stay on record.
- Deeper: Nikhil's org admin narrowed to 3 ML repos becomes Standard (90 days, security informed only). Salesforce admin narrowed to "read all objects" stays High (30 days, security still decides).
- Follow-up: "Can the tool admin game it by narrowing to skip security?" → Only if the narrowed grant genuinely crosses no High condition; the central rule decides, and the change is audited with a rationale.

**10. How do you prevent self-approval?**
- Testing: Separation of duties.
- Answer: Routing skips the requester. One person never holds two steps. With no independent approver, security decides.
- Deeper: A unit test checks this for every tool and person. A dormant key whose owner is its only admin goes to security.
- Follow-up: "Isn't that only in the browser?" → Yes, in the prototype. Production enforces the same rule in the API; see SECURITY_REVIEW.md.

## Failure and lifecycle

**11. Critical production dependencies?**
- Testing: Safety.
- Answer: Never switched off automatically. At the end date a critical key becomes Renewal overdue, stays on, and is escalated after a 5-day grace.
- Deeper: Revocation requires a dependency assessment. Only a leaked key can override dependencies, through containment with a rationale and an independent review.
- Follow-up: "So a critical key can stay on forever?" → It stays on and visible on security's list with a named accountable admin. That is safer than a surprise outage, and it's measured.

**12. Leaked credentials?**
- Testing: Incident thinking.
- Answer: Anyone can report one. Security or the incident commander revokes immediately with a rationale, even against dependencies. Revocation is verified, impact is tracked, and someone else reviews it.
- Deeper: The registry answers "who owns it and what depends on it" in one search. That's the 3-day trace problem.
- Follow-up: "Unregistered leaked key?" → The registry can't help. That's why the paved road and the sweep matter.

**13. What if the network fails?**
- Testing: Engineering judgment.
- Answer: Nothing is saved, the form keeps its answers, and a retry reuses the same client ID, so it never creates two requests.
- Deeper: Simulated in the prototype and browser-tested. In production: idempotency keys server-side.
- Follow-up: "Issuance succeeds but the response is lost?" → The state stays "approved, not issued" until confirmed. In production, the worker reconciles with the tool's key list before retrying.

**14. What if revocation fails?**
- Testing: Honesty of state.
- Answer: The UI shows "Revocation failed: treat this key as live" with a retry. Sent and verified are separate states.
- Deeper: Browser test: failure, then retry, then verify. It is never shown as success.
- Follow-up: "Who gets paged?" → In production, the owner and security via the alerting on failed revocations.

**15. What if the owner leaves?**
- Testing: Continuity.
- Answer: The backup becomes owner. With none: "ownership unresolved", the manager holds it, the key stays on.
- Deeper: A pending dormant check moves to the new owner, or to the tool admin and manager.
- Follow-up: "And if the backup also left?" → Same unresolved path, visible in the inventory filter.

## Architecture and integration

**16. How does it scale?**
- Testing: Proportionate design.
- Answer: About 40 requests a month and a few thousand keys at most. One service and one database. The real cost is per-tool integrations and the sweep, which run asynchronously.
- Follow-up: "10× growth?" → Same design; workers scale per tool.

**17. Production architecture?**
- Testing: Separating demo from reality.
- Answer: SSO via the IdP; an API service enforcing the same policy module; a database with row versions and idempotency keys; an outbox and workers per tool; a scheduler; an append-only audit store. See ARCHITECTURE.md.
- Follow-up: "What's in the prototype today?" → A static app. Policy, state and audit are in the browser. Personas stand in for sign-in.

**18. How would you integrate Slack?**
- Testing: Whether the Slack card is real.
- Answer: The prototype's Slack card is simulated: it calls the same decision actions as the web panel. A real one needs a Slack app with interactive messages, verified request signatures, Slack users mapped to IdP identities, and buttons calling the same decision API with an idempotency key.
- Follow-up: "Two approvers click at once?" → Optimistic concurrency: one wins, the other gets a conflict. The prototype demonstrates the same rule across browser tabs.

**19. Identity provider integration?**
- Answer: OIDC or SAML SSO. Roles from groups. Manager chain and leaver events from HR or the IdP. Persona switching disappears.

## Metrics and planning

**20. How do you measure adoption?**
- Testing: Non-vanity metrics.
- Answer: Bypass rate (keys found by the sweep that weren't requested, divided by new keys) is the failure alarm. Time to a working key by route is the leading indicator. Owner and backup coverage are the outcome.
- Follow-up: "Request volume?" → Vanity: high volume with high bypass is failure.

**21. Next 90 days?**
- Answer: SSO and a server-side API; Slack decisions; issuance and revocation for the 5 busiest tools; first sweep; legacy wave 1.

**22. With 50% less engineering capacity?**
- Answer: Keep required owner, backup, purpose and end date, the catalog with instant Low keys, and the sweep as a manual export. Cut the Slack app (use email links), the emergency path's automation (keep a runbook), and legacy waves beyond 1.

**23. What did you deliberately not build?**
- Answer: Certification campaigns, risk scoring, automatic disabling, real integrations, the no-bundle path, a numeric "accountability score" (it would read as "secure").

**24. Biggest weakness?**
- Answer: All enforcement in the prototype is client-side. The numbers come from 35 mock keys. The monthly sweep leaves a gap between scans.
- Follow-up: "Then what does the prototype prove?" → That the rules are coherent and testable end to end, including failures. The 49 unit and 41 browser tests exercise them. It doesn't prove production security, and the docs say so.

## About the build

- AI use: Claude (Anthropic) helped research, generate the mock data, challenge decisions, and write much of the code, tests and docs. Prakash made and reviewed the product decisions.
- Be ready to walk through `src/domain/policy.ts` (rules), `src/domain/engine.ts` (state machines, routing, lifecycle) and `src/state/store.ts` (persistence and tab sync).
