// Guided demo journeys. Each step can tick itself from real application state.
import type { State } from './types';

export interface ScenarioStep { text: string; persona?: string; done?: (s: State) => boolean; link?: (s: State) => string | null }
export interface Scenario { id: string; person: string; actor: string; title: string; summary: string; start: string; shows: string[]; steps: ScenarioStep[] }

const reqOf = (s: State, f: (r: State['requests'][number]) => boolean) => s.requests.find(f);
const emergencyReq = (s: State) => reqOf(s, r => r.type === 'emergency' && r.requesterId === 'sana');
const emergencyKey = (s: State) => { const r = emergencyReq(s); return r?.keyId ? s.keys.find(k => k.id === r.keyId) : undefined; };
const nikhilReq = (s: State) => reqOf(s, r => r.requesterId === 'nikhil' && r.type === 'new');

export const SCENARIOS: Scenario[] = [
  {
    id: 'fatima', person: 'Fatima Khan', actor: 'fatima', title: 'Routine read-only key', start: '/requests/new?tool=Salesforce',
    summary: 'A CS analyst needs Salesforce read access for a renewal dashboard. Pre-approved, so the key is issued at once, still with an owner, backup and end date.',
    shows: ['Catalog recommendation', 'Mandatory owner, backup, end date', 'Fast path, no approver', 'Accurate issued status'],
    steps: [
      { text: 'In Request access, Salesforce is selected. Pick "Read accounts and opportunities": it is pre-approved and Low risk.' },
      { text: 'Fill the business justification and choose a backup owner (for example Elena Petrova). The end date defaults to 90 days.' },
      { text: 'Submit. The key is issued instantly, with no approver.', done: s => !!reqOf(s, r => r.requesterId === 'fatima' && r.type === 'new' && r.state === 'issued') },
      { text: 'Open the request: owner, backup, expiry and the audit trail are recorded. The secret is never shown.', link: s => { const r = reqOf(s, x => x.requesterId === 'fatima' && x.type === 'new'); return r ? `/requests/${r.id}` : null; } },
    ],
  },
  {
    id: 'nikhil', person: 'Nikhil Rao', actor: 'nikhil', title: 'Org-wide GitHub admin', start: '/requests/new?tool=GitHub',
    summary: 'An ML engineer asks for GitHub org admin on every repo with no end date. Policy makes it High; the least-privilege recommendation brings it to Standard; independent people approve.',
    shows: ['High-risk classification with reasons', 'Least-privilege recommendation', 'Revised risk', 'Independent approval', 'Original request preserved'],
    steps: [
      { text: 'Pick "Organization administrator" and set End date to "No end date". It is High: admin rights, org-wide scope and no end date. The catalog label "Routine" is ignored.' },
      { text: 'Accept the recommendation "Read 3 ML repos, push to ml-weights". The risk preview drops to Standard. Submit.', done: s => !!nikhilReq(s) },
      { text: 'Switch persona to Neha Kapoor (GitHub admin) and approve in the Approval inbox.', persona: 'neha', done: s => !!nikhilReq(s)?.steps.some(x => x.role === 'tool_admin' && x.status === 'approved') },
      { text: 'Switch to Anjali Menon (his manager) and approve. The key is issued.', persona: 'anjali', done: s => nikhilReq(s)?.state === 'issued' },
      { text: 'Open the request: the original High request and the granted Standard access sit side by side.', link: s => { const r = nikhilReq(s); return r ? `/requests/${r.id}` : null; } },
    ],
  },
  {
    id: 'lisa', person: 'Lisa Wong', actor: 'lisa', title: 'Duplicate integration', start: '/requests/new?tool=Salesforce',
    summary: 'Marketing Ops wants a Salesforce key for a HubSpot lead sync. K-013 already does this job, has no owner and is in use. Lisa takes it over instead of creating a duplicate.',
    shows: ['Duplicate detection (K-013)', 'Ownership and dependency shown', 'Reuse or ownership transfer', 'No new key created'],
    steps: [
      { text: 'Pick "Create and update leads", then the job "Sync leads from HubSpot".' },
      { text: 'K-013 is flagged as an existing key for this exact job, with its missing owner and recent use. Choose "Take over K-013".', done: s => !!reqOf(s, r => r.type === 'takeover' && r.keyId === 'K-013') },
      { text: 'Switch to Omar Haddad (Salesforce admin) and confirm the new owner.', persona: 'omar', done: s => s.keys.find(k => k.id === 'K-013')?.ownerId === 'lisa' },
      { text: 'Open K-013: Lisa owns it, Carlos (or whoever she chose) is backup, and no new key exists.', link: () => '/keys/K-013' },
    ],
  },
  {
    id: 'sana', person: 'Sana Qureshi', actor: 'sana', title: 'Production emergency', start: '/requests/new?mode=emergency',
    summary: 'PagerDuty sync is down during SEV-1 incident INC-4471. Emergency access is one tap for the on-call lead, falls back to restricted break-glass after 15 minutes, lasts 24 hours and is always reviewed.',
    shows: ['Incident reference required', 'One-tap on-call approval', '15-minute timeout', 'Restricted break-glass', '24-hour expiry, security notified', 'Independent review'],
    steps: [
      { text: 'Enter incident INC-4471, a justification and a backup, then submit. Security is notified immediately.', done: s => !!emergencyReq(s) },
      { text: 'Either switch to Rahul Verma (on-call lead) and approve in one tap, or open Simulation, advance 15 minutes and use break-glass as Sana.', done: s => !!emergencyKey(s) },
      { text: 'The key lasts 24 hours. A permanent request is filed automatically, and nothing extends automatically.', link: s => { const r = emergencyReq(s); return r ? `/requests/${r.id}` : null; } },
      { text: 'Switch to Aditi Joshi (security) and complete the mandatory independent review on the request page.', persona: 'aditi', done: s => s.reviews.some(r => r.reqId === emergencyReq(s)?.id && r.status === 'done') },
      { text: 'Advance the clock 24 hours: the key shows "Expired, not revoked" until a tool admin revokes and verifies it.', done: s => ['expired', 'revocation_pending', 'revocation_sent', 'revoked_verified'].includes(emergencyKey(s)?.state ?? '') },
    ],
  },
];

export const HARD_CASES: { title: string; how: string; persona: string; to: string }[] = [
  { title: 'Self-approval is blocked', how: "Neha Kapoor is a GitHub admin. Her own request REQ-2401 is routed to Marcus Lee; she can't decide it.", persona: 'neha', to: '/requests/REQ-2401' },
  { title: 'Emergency revocation despite production dependency', how: 'K-003 signs every production release. Report it compromised, authorize revocation with a rationale, send and verify, track impact, then review as someone else.', persona: 'aditi', to: '/keys/K-003' },
  { title: 'Bundle admins cannot override risk', how: 'As Neha, relabel the GitHub admin bundle in Governance. Its risk stays High.', persona: 'neha', to: '/governance' },
  { title: 'Dormant key: owner says "still needed"', how: 'K-026 has not been used for over 90 days. As Neha (owner), answer "Yes, still needed" with a justification: the attestation is recorded and the key is Active again.', persona: 'neha', to: '/keys/K-026' },
  { title: 'Dormant key: no answer, then admin decides', how: 'K-008 waits for Kabir. Advance the clock 14 days (+7 days twice): it escalates to the tool admin. Kabir is also its only admin, so security (Aditi) makes the keep or revoke decision.', persona: 'aditi', to: '/keys/K-008' },
  { title: 'Dormant key, owner releases it, failed revocation', how: 'As Kabir, answer "No longer needed" on K-008. As its admin, plan revocation after the dependency check, turn on "Tool rejects revocation" in Simulation, and see the failure and retry.', persona: 'kabir', to: '/keys/K-008' },
  { title: 'Dormant key with no owner', how: 'K-009 has no valid owner, so it went straight to the GitHub admin and the responsible manager (Sam), who can propose a new owner.', persona: 'sam', to: '/keys/K-009' },
  { title: 'Owner leaves with no backup', how: 'Open Simulation and mark Kabir Shah as left. His keys become ownership unresolved, stay on, and go to the tool admin queue.', persona: 'ravi', to: '/keys' },
  { title: 'Renewal and expiry', how: 'K-031 ends tomorrow. As Rahul, request renewal; Sana (the other Datadog admin) decides. Or advance the clock to see expiry.', persona: 'rahul', to: '/keys/K-031' },
];
