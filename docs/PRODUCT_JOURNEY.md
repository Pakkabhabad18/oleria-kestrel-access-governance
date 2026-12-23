# Kestrel API keys: how I worked through it

Prakash Bhabad · Oleria Product Intern assignment · 23 December 2026
Prototype: https://oleria-kestrel-access-governance.vercel.app

This is the longer story behind my 2-page brief. I cover what I found, which options I weighed, what I decided and why, and what changed when I stress-tested my own answers. The brief had to stay short, so several rules and trade-offs live here.

---

## 1. What I found

The assignment reads like an approval problem: the CTO wants every new key to go through a request. I started by asking what actually went wrong at Kestrel, and what the request is supposed to fix.

I built a 35-key sample of the 600 keys security found (Table A) and 4 new requests (Table B). Then I counted.

| What I counted | Result |
| --- | --- |
| Keys with no named owner | 14 of 35 (40%) |
| Keys with no known purpose | 14 of 35 (40%) |
| Keys made by people who have left | 7 (20%), plus 7 made by people nobody can name |
| Keys with an end date | 0 of 35 |
| Keys unused for more than 6 months | 9 (26%) |
| Keys with admin rights | 11 (31%); 7 of them have no owner |
| Keys something important depends on | 10; 3 of them have no owner |

Two examples made it concrete:
- **K-002** has org-wide "Modify All Data" in Salesforce, but it only feeds a dashboard that reads opportunities.
- **K-003** publishes every production release, and its creator left in March. Switching it off would stop releases, and nobody would know who to ask.

The leak that started all this took **3 days** to trace. That wasn't an approval failure: nobody knew what the key could reach or who owned it. Meanwhile the last IT process took 5 days, and anyone can make a personal key in 2 minutes.

**My problem statement:** the problem is not unapproved keys. It is keys with no person, no purpose and no end date, plus an official path that is slower than going around it.

That reframing drove everything after it. If I had treated this as "add approvals", I would have built a slower gate, and engineers would have kept making personal keys.

## 2. Options I considered

I looked at six directions before choosing:

1. **Approval portal.** Every request is reviewed by a person. This is safe on paper, but slow, and it repeats the 5-day failure.
2. **Central creation.** IT creates every key. Technical creation is out of scope, and this would block launch on integrations.
3. **Discovery first.** Clean up the 600 keys before launching anything. That delays the fast path for months, and bypass keeps growing in the meantime.
4. **Paved road plus sweep (chosen).** Make the sanctioned path the fastest way to get a key, attach an owner, backup, purpose and end date to every key, and run a monthly sweep to catch what went around it.
5. **Risk scoring.** A numeric score per request. It's overbuilt for about 40 requests a month, and the score would be invented.
6. **Policy only.** Write the rule and hope. There's no measurement, so failure would be invisible.

I chose the paved road plus sweep because it is the only option that attacks both halves of the problem: ownership, and a path slower than the workaround. I prioritised by impact versus effort, not RICE, because I would have had to invent reach and confidence numbers.

## 3. Key decisions and why

### A request is a registration, not a permission slip

Every new key goes through a request, which honours the CTO's mandate. But routine keys are issued instantly. The value of the request is the moment it captures an owner, a backup, a purpose and an end date. Nobody spends more effort on a low-risk key than they would going around the process.

### Effort follows risk: five routes

| Route | When | Who decides | Key lasts · target |
| --- | --- | --- | --- |
| Low | Pre-approved read-only bundle on non-sensitive data | Nobody; manager and tool admin are told | 90 days · under 2 minutes |
| Standard | Production write, or anything outside a bundle | Manager (is the work real?) and tool admin (is the access right?), at the same time | 90 days · under 4 working hours |
| High | Any of: admin, sensitive data, org-wide scope, no end date | As Standard, then security | 30 days · under 1 working day |
| Duplicate | An existing key already does the job | Requester takes it over; tool admin confirms | No new key |
| Emergency | Production broken, incident open | On-call lead in one tap; restricted break-glass after 15 minutes | 24 hours · under 15 minutes |

**Why the manager and the tool admin are asked in parallel:** each answers only what they know. The manager knows whether the work is real; the tool admin knows what access fits the tool. Asking them one after the other would stack the waits.

**Why High is fixed centrally:** bundle owners can't relabel a risky bundle as "routine". The rule is simple enough to explain in one sentence.

### Risk follows what is granted, and the original request is kept

Nikhil asks for GitHub admin on every repository with no end date: High on three counts. The GitHub admin sees the job needs 3 named ML repositories and approves with less access. The narrowed grant is re-classified first (it is now Standard), and that level's limit then applies (90 days).

The original request and its High classification stay on record. That serves two purposes:
- security doesn't spend time on a key that is no longer risky;
- a pattern of people asking for admin and getting read tells us the catalog is missing a bundle.

### Nothing is switched off automatically

This was the decision I tested hardest. K-003 shows why: one automatic switch-off of a key that production depends on would stop releases, and the process would lose all credibility with engineers.

- **Dormant keys** (no use in 90 days): the owner is asked "still needed?" and has 14 days.
  - *Yes* needs a reason, recorded as an attestation.
  - *No*, no answer, or no valid owner sends it to the tool admin, plus the manager if it is unowned, for a dependency check and an explicit keep-or-revoke decision.
  - Owner-first, because the owner knows about hidden dependencies; a quarterly job can look dormant.
- **Renewal:** a reminder goes out 14 days before the end date, and renewal goes to the tool admin. After the end date there are 5 days of grace. Then a key that something critical depends on shows "renewal overdue", stays on, and the decision goes to security's list.
- **Owner leaves:** the backup takes over. With no backup, the manager holds it, and the key stays on.
- **Honest states:** "approved" is not "issued", and "expired" is not "off". Only a verified revocation counts. A failed revocation is shown as a failure.

### Emergencies without a 3 AM wait

Sana's PagerDuty sync is down during an incident. The on-call lead approves in one tap, citing the incident reference.
- If nobody answers in 15 minutes, or the approval service itself is down, Sana can use restricted break-glass. It allows emergency bundles only, pages security and lasts 24 hours.
- Every emergency key is independently reviewed afterwards.
- The permanent key's normal request is filed at once.
- Nothing extends automatically.

### Leaked keys: containment wins

Anyone can report a compromised key. Security or the incident commander revokes it at once with a written reason, even if production depends on it. The dependency is recorded but cannot veto containment. Revocation is verified, and someone other than the decider reviews it.

### Guardrails

- Nobody approves their own request, and no one person holds two decisions on it. If there is no independent admin, security decides.
- Secret values are never shown.
- Each person sees only the keys in their scope.

### Escalation in working hours

Escalation runs Monday to Friday, 9 to 5 IST. After 4 working hours with no answer, the request goes to a backup approver: the tool's second admin, or the manager's manager. After 1 working day, the requester is told, and security sees it on a daily stuck-requests list. A Friday-evening request doesn't escalate over the weekend. The emergency timer counts real minutes.

### Two workstreams: new keys and old keys

The rule covers about 40 new keys a month. The 600 existing keys are a separate workstream, so the launch doesn't wait for a clean-up.

A monthly sweep compares each tool's key list with the registry and fills two separate queues:
- **Bypass queue:** keys made after launch outside the process. Each goes to its creator with a recommended action due in 14 days.
- **Legacy queue:** keys from before launch, recorded as a baseline and fed in by risk wave, never all 600 at once:
  1. the 3 critical keys with no owner (K-003, K-011, K-022) get an owner;
  2. 5 more unowned admin keys are narrowed or retired;
  3. 3 more unowned dormant keys are retired after a dependency check.

**The known gap:** a monthly sweep can't catch a bypass key between scans. Event-triggered discovery is the next step, not the launch.

## 4. How the four requests play out

| Request | Route | Outcome |
| --- | --- | --- |
| Fatima: Salesforce read for a renewal dashboard | Low | Pre-approved bundle; issued in under 2 minutes for 90 days. She still names an owner, a backup and an end date. |
| Nikhil: GitHub admin on every repo, no end date | High, then Standard | Narrowed to 3 named repos for 90 days. Security is told but doesn't act. His personal token K-035 is retired once the new key works. |
| Lisa: HubSpot to Salesforce lead sync | Duplicate | K-013 already does this and its owner left. Lisa takes it over: no new key, and an orphaned key gets an owner. |
| Sana: PagerDuty sync down, on-call not paged | Emergency | One-tap approval, a 24-hour key, the permanent request filed at once, and a review after the incident. |

## 5. How I'd know it works

| Metric | Today | Target · warning |
| --- | --- | --- |
| **Ownership** (outcome), measured three ways: (a) keys with an owner; (b) keys with a backup; (c) time to identify a key's owner and purpose during an incident | (a) 60%, (b) 0%, (c) 3 days | 100% for new keys, under 15 minutes (illustrative) · warning if backups lag owners, or if (c) stays slow while (a) rises: owners on paper only |
| **Time to a working key**, median by route | 5 days via IT; 2 minutes self-made | Low under 2 minutes · warning if Standard goes over 1 working day |
| **Bypass rate**, the failure alarm: keys found by the sweep without a request ÷ all new keys | Not measurable before launch | Under 10% (illustrative) · warning if it rises 2 months in a row, even when request volume looks healthy |

I deliberately didn't use request volume as a success metric. High volume with high bypass would be failure.

## 6. What changed when I challenged my own answers

I ran an adversarial review of my plan, about 65 hard questions, and reviewed the prototype as a sceptical evaluator would. These decisions changed as a result:

- **The "under 10% go to security" target was dropped.** The sample shows 13–15 of 35 keys are High by access. If new requests look similar, that's about 15–17 High requests a month. I report that honestly and would measure the real mix for two months before setting a target. The under-10% target that remains is for the bypass rate.
- **Dormant keys went owner-first.** My first draft suspended keys after 14 days. Asking the owner first is safer, because suspension could break a hidden dependency.
- **"Approve with less access" re-classifies first.** Originally the limit followed the original request's level. Now it follows what is actually granted.
- **No key is issued without an end date.** A request may arrive without one and is classified High, but the approver must set one.
- **Break-glass also opens when the approval service is down.** An outage must not block incident response.
- **Emergency changed from self-issued to one tap by the on-call lead.** That puts a second person in the loop without a long wait.

## 7. What I built

A clickable prototype at https://oleria-kestrel-access-governance.vercel.app, with no sign-in:
- **Front page:** the problem in three numbers, the four requests (one click each, with a guide) and three decider moments.
- **Requester flow:** catalog bundles, a live risk preview with reasons, a duplicate check, and required owner, backup and end date.
- **Decider screen:** approve, approve with less access, ask or decline with a reason, on the web or on a simulated Slack card that uses the same rules. Original and granted access are shown side by side.
- **Key lifecycle:** renewal, dormant check, ownership transfer, and revocation that counts only once verified.
- **Incident center, governance page and audit history.**

It's tested with 49 unit tests and 42 browser tests, including failures: network loss, integration down, notification failure, failed revocation, and two browser tabs editing at once.

**What is simulated:** sign-in (you switch between people instead), Slack, each tool's API, HR leaver signals and time. All rules run in the browser, so this is not production security. A real version needs a server-side API enforcing the same policy. It isn't production-ready, and it doesn't claim to be.

**Not built:** the path for a request that matches no bundle (in the design, it goes to the tool admin and is never auto-denied).

## 8. Assumptions and what I'd find out next

**Assumed:**
- each tool can list its keys;
- HR or the identity provider signals leavers;
- engineers bypass the process because of delay, not preference;
- tool admins can define bundles for the 5 busiest tools before launch.

The mock data is a sample, so numbers scaled to 600 are estimates, and targets are illustrative.

**Open questions:**
- how to stop keys used only quarterly from being flagged as dormant (one idea: ask for usage frequency at request time);
- the cost of real-time discovery per tool.

**First 90 days, if this were real:**
1. SSO, a server-side policy API, and the required fields.
2. Low-risk bundles for the 5 busiest tools.
3. Slack decisions with escalation.
4. The duplicate check and the emergency path.
5. Verified revocation.
6. The first sweep, to set the bypass baseline.
7. Legacy wave 1.

The gate I'd watch is time to a working key: if Standard goes over a working day, I'd fix speed before adding anything else.

## How I used AI

I used Claude (Anthropic) to:
- research Oleria's and competitors' public pages;
- generate and check the mock data;
- challenge my decisions;
- draft wording;
- write much of the prototype's code and tests.

I made the product decisions and reviewed the work, and I can explain each choice.
