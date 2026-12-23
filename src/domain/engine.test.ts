import { beforeEach, describe, expect, it } from 'vitest';
import { createEngine, NetworkError, PolicyError, type Engine } from './engine';

let e: Engine;
beforeEach(() => { e = createEngine(); });
const as = (id: string) => e.setActor(id);
const draft = (o: Record<string, unknown> = {}) => ({ clientId: 'c' + Math.random(), requesterId: 'lisa', ownerId: 'lisa', backupId: 'carlos', bundleId: 'sf-write-leads', endDate: '2027-03-01', env: 'prod', purpose: 'Import webinar sign-ups from ON24 as leads', criticality: 'Normal' as const, ...o });

describe('seed', () => {
  it('starts with 35 workbook keys, 9 dormant (owners asked first), and seed requests', () => {
    expect(e.s.keys).toHaveLength(35);
    expect(e.s.keys.filter(k => k.state === 'dormant_owner_check').map(k => k.id)).toEqual(['K-008', 'K-026']);
    expect(e.s.keys.filter(k => k.state === 'dormant_review').map(k => k.id)).toEqual(['K-005', 'K-009', 'K-016', 'K-018', 'K-020', 'K-024', 'K-028']);
    expect(e.s.findings.filter(f => f.queue === 'legacy').map(f => f.wave)).toEqual(expect.arrayContaining([1, 2, 3]));
    expect(e.req('REQ-2401')?.steps.find(s => s.role === 'tool_admin')?.assignee).toBe('marcus');
  });
});

describe('Fatima: pre-approved', () => {
  it('issues instantly with owner, backup and end date; system actions attributed to the system', () => {
    as('fatima');
    const r = e.submitRequest(draft({ requesterId: 'fatima', ownerId: 'fatima', backupId: 'elena', bundleId: 'sf-read-sales', endDate: '2027-04-04', purpose: 'Weekly renewal dashboard in Looker' }));
    expect(r.state).toBe('issued');
    const k = e.key(r.keyId)!;
    expect([k.ownerId, k.backupId, k.endDate]).toEqual(['fatima', 'elena', '2027-04-04']);
    expect(e.s.audit.filter(a => a.ref === r.id && ['auto_approved', 'issued'].includes(a.type)).every(a => a.actorId === 'system')).toBe(true);
  });
});

describe('Nikhil: least privilege', () => {
  it('keeps the original High request when the requester narrows it', () => {
    as('nikhil');
    const r = e.submitRequest(draft({ requesterId: 'nikhil', ownerId: 'nikhil', backupId: 'anjali', bundleId: 'gh-ml-pipeline', endDate: '2027-04-04', originalBundleId: 'gh-org-admin', originalEndDate: null, purpose: 'Training job pushes weights to ml-weights' }));
    expect(r.originalRisk?.level).toBe('high');
    expect(r.level).toBe('standard');
    expect(r.steps.map(s => s.assignee)).toEqual(['anjali', 'neha']);
    as('neha'); e.decide(r.id, 'approve'); as('anjali'); e.decide(r.id, 'approve');
    expect(e.req(r.id)?.state).toBe('issued');
  });
  it('lets a tool admin narrow with rationale; managers cannot; security step drops', () => {
    as('nikhil');
    const r = e.submitRequest(draft({ requesterId: 'nikhil', ownerId: 'nikhil', backupId: 'anjali', bundleId: 'gh-org-admin', endDate: null, purpose: 'Training job pushes weights to ml-weights' }));
    expect(r.steps.map(s => s.role)).toEqual(['manager', 'tool_admin', 'security']);
    as('anjali'); expect(() => e.decide(r.id, 'approve_less', { newBundleId: 'gh-read-repos', comment: 'narrow it down' })).toThrow(/tool admin or security/);
    as('neha'); expect(() => e.decide(r.id, 'approve_less', { newBundleId: 'gh-ml-pipeline' })).toThrow(/Record why/);
    e.decide(r.id, 'approve_less', { newBundleId: 'gh-ml-pipeline', comment: 'Job needs 3 repos read and 1 write' });
    const after = e.req(r.id)!;
    expect(after.original).toEqual({ bundleId: 'gh-org-admin', endDate: null });
    expect(after.originalRisk?.level).toBe('high');
    expect(after.level).toBe('standard');
    expect(after.steps.find(s => s.role === 'security')?.status).toBe('not_required');
  });
});

describe('self-approval and independence', () => {
  it('blocks a tool admin from approving her own request', () => {
    as('neha'); expect(() => e.decide('REQ-2401', 'approve')).toThrow(PolicyError);
  });
  it('emergency follow-up and escalation keep approvers distinct', () => {
    as('sana');
    const er = e.submitEmergency({ incidentId: 'INC-4471', justification: 'PagerDuty sync broken; nobody paged', bundleId: 'pd-schedules', clientId: 'e1', backupId: 'neha' });
    as('rahul'); e.oncallApprove(er.id);
    const fu = e.req(e.req(er.id)!.followUpId)!;
    const ids = fu.steps.map(s => s.assignee); expect(new Set(ids).size).toBe(ids.length); expect(ids).not.toContain('sana');
    e.advance(5 * 60);
    const ids2 = e.req(fu.id)!.steps.map(s => s.assignee); expect(new Set(ids2).size).toBe(ids2.length);
  });
});

describe('Lisa: duplicates', () => {
  it('takes over K-013 without creating a key', () => {
    as('lisa'); const n = e.s.keys.length;
    const r = e.requestTakeover({ keyId: 'K-013', backupId: 'carlos', reason: 'Marketing Ops runs the HubSpot sync now', clientId: 't1' });
    as('omar'); e.decide(r.id, 'approve');
    expect(e.key('K-013')?.ownerId).toBe('lisa'); expect(e.s.keys).toHaveLength(n);
  });
});

describe('Sana: emergency', () => {
  it('rejects unknown incidents and non-emergency bundles; break-glass only after 15 minutes', () => {
    as('sana');
    expect(() => e.submitEmergency({ incidentId: 'INC-1', justification: 'x'.repeat(20), bundleId: 'pd-schedules', clientId: 'a', backupId: 'neha' })).toThrow(/incident/);
    expect(() => e.submitEmergency({ incidentId: 'INC-4471', justification: 'x'.repeat(20), bundleId: 'gh-org-admin', clientId: 'b', backupId: 'neha' })).toThrow(/emergency bundles/);
    const r = e.submitEmergency({ incidentId: 'INC-4471', justification: 'PagerDuty sync broken; nobody paged', bundleId: 'pd-schedules', clientId: 'c', backupId: 'neha' });
    expect(() => e.breakGlass(r.id)).toThrow(/15 minutes/);
    e.advance(15); e.breakGlass(r.id);
    const k = e.key(e.req(r.id)!.keyId)!;
    expect(k.emergency).toBe(true);
    expect((new Date(k.expiresAt!).getTime() - e.s.now) / 3600e3).toBeCloseTo(24, 1);
    expect(e.s.reviews.at(-1)?.kind).toBe('break-glass');
    expect(() => e.completeReview(e.s.reviews.at(-1)!.id, 'self review is not allowed')).toThrow();
    e.advance(24 * 60);
    expect(e.key(k.id)?.state).toBe('expired');
  });
});

describe('failures', () => {
  it('lost submissions save nothing; timeouts are retry-safe', () => {
    as('lisa'); const n = e.s.requests.length; const d = draft();
    e.setSim('network', 'lost'); expect(() => e.submitRequest(d)).toThrow(NetworkError); expect(e.s.requests).toHaveLength(n);
    e.setSim('network', 'timeout'); expect(() => e.submitRequest(d)).toThrow(NetworkError); expect(e.s.requests).toHaveLength(n + 1);
    e.submitRequest(d); expect(e.s.requests).toHaveLength(n + 1);
  });
  it('approval service down saves nothing', () => {
    as('lisa'); const r = e.submitRequest(draft()); e.setSim('approvalServiceDown', true);
    as(r.steps[0].assignee!); expect(() => e.decide(r.id, 'approve')).toThrow(/NOT saved/);
    expect(e.req(r.id)?.steps[0].status).toBe('pending');
  });
  it('integration down: approved but not issued, retry issues one key', () => {
    e.setSim('toolDown', { Salesforce: true }); as('fatima');
    const r = e.submitRequest(draft({ requesterId: 'fatima', ownerId: 'fatima', backupId: 'elena', bundleId: 'sf-read-sales', endDate: '2027-04-04', purpose: 'Weekly renewal dashboard in Looker' }));
    expect(r.state).toBe('issuance_failed'); e.setSim('toolDown', { Salesforce: false }); e.retryIssuance(r.id);
    expect(e.s.keys.filter(k => k.issuedFromRequest === r.id)).toHaveLength(1);
  });
});

describe('lifecycle', () => {
  it('critical keys go to renewal overdue, never off; others expire (not revoked)', () => {
    e.advance(3 * 1440);
    expect(e.key('K-031')?.state).toBe(e.key('K-031')?.dependsOn ? 'renewal_overdue' : 'expired');
  });
  it('dormant review goes to the tool admin', () => {
    as('omar'); expect(() => e.keepDormant('K-009', 'still needed for quarterly job')).toThrow(/tool admin/);
    as('neha'); e.keepDormant('K-009', 'Quarterly audit export still uses it'); expect(e.key('K-009')?.state).toBe('active');
  });
  it('revocation needs a dependency check, then send, then verify; failures are visible', () => {
    as('kabir'); e.releaseDormant('K-008', 'Looker setup finished');
    expect(() => e.planRevocation('K-008', { checkedUsage: false, acknowledged: false })).toThrow(/Dependency assessment/);
    e.planRevocation('K-008', { checkedUsage: true, acknowledged: false });
    e.runRevocation('K-008'); expect(e.key('K-008')?.state).toBe('revocation_sent');
    e.setSim('revocationFail', true); e.verifyRevocation('K-008'); expect(e.key('K-008')?.state).toBe('revocation_failed');
    e.setSim('revocationFail', false); e.retryRevocation('K-008'); e.verifyRevocation('K-008'); expect(e.key('K-008')?.state).toBe('revoked_verified');
  });
  it('owner leaving with no backup leaves the key on and unresolved', () => {
    as('ravi'); e.personLeaves('kabir');
    for (const id of ['K-007', 'K-027']) { const k = e.key(id)!; expect(k.ownershipUnresolved).toBe(true); expect(k.provisionalOwnerId).toBe('sam'); expect(k.state).not.toMatch(/revoked/); }
  });
});

describe('incident: emergency revocation', () => {
  it('needs authority, rationale and acknowledged dependencies; review is independent', () => {
    as('aditi'); const inc = e.reportCompromise('K-003', { source: 'Found in a public gist', severity: 'SEV-1', reference: 'SEC-77' });
    as('fatima'); expect(() => e.authorizeContainment(inc.id, 'Contain this right now please', true)).toThrow(/incident commander/);
    as('aditi'); expect(() => e.authorizeContainment(inc.id, 'Contain this right now please', false)).toThrow(/acknowledge/);
    e.authorizeContainment(inc.id, 'Key is public; exposure outweighs release outage', true);
    expect(e.s.audit.some(a => a.type === 'emergency_override' && a.ref === 'K-003')).toBe(true);
    e.runRevocation('K-003'); e.verifyRevocation('K-003'); expect(e.key('K-003')?.state).toBe('revoked_verified');
    expect(() => e.completeIncidentReview(inc.id, 'Reviewed by the authorizer')).toThrow(/someone other/);
    as('ben'); e.completeIncidentReview(inc.id, 'Root cause: key in gist; scanning worked');
    expect(e.s.incidents[0].status).toBe('closed');
  });
});

describe('governance and audit', () => {
  it('bundle labels never change risk; audit is append-only and frozen', () => {
    as('neha'); e.setBundleLabel('gh-org-admin', 'Low risk, routine');
    expect(e.s.audit.at(-1)?.summary).toMatch(/Central risk unchanged: HIGH/);
    as('omar'); expect(() => e.setBundleLabel('gh-org-admin', 'x')).toThrow(/GitHub admin/);
    const entry = e.s.audit[0]; expect(Object.isFrozen(entry)).toBe(true);
    expect(() => { (entry as { summary: string }).summary = 'edited'; }).toThrow();
  });
  it('state survives a JSON round trip (browser refresh)', () => {
    as('fatima'); e.submitRequest(draft({ requesterId: 'fatima', ownerId: 'fatima', backupId: 'elena', bundleId: 'sf-read-sales', endDate: '2027-04-04', purpose: 'Weekly renewal dashboard in Looker' }));
    const e2 = createEngine(JSON.parse(JSON.stringify(e.s)));
    expect(e2.s.keys).toHaveLength(e.s.keys.length); expect(Object.isFrozen(e2.s.audit[0])).toBe(true);
  });
});

const types = (id: string) => e.s.audit.filter(a => a.ref === id).map(a => a.type);

describe('dormant keys: owner first, then tool admin', () => {
  it('asks the recorded owner "Still needed?" with a 14-day deadline and never switches the key off', () => {
    const k = e.key('K-008')!;
    expect(k.state).toBe('dormant_owner_check');
    expect(k.dormant?.ownerId).toBe('kabir');
    expect(k.dormant?.ownerDueAt?.slice(0, 10)).toBe('2027-01-11');
    expect(types('K-008')).toContain('dormant_owner_asked');
    expect(e.s.notifications.some(n => n.ref === 'K-008' && n.to.includes('kabir') && /Still needed/.test(n.subject))).toBe(true);
  });
  it('owner confirmation: needs a justification, records the attestation, returns the key to Active', () => {
    as('neha'); expect(() => e.confirmDormantNeeded('K-008', 'Still used by the Looker job')).toThrow(/recorded owner/);
    as('kabir'); expect(() => e.confirmDormantNeeded('K-008', 'yes')).toThrow(/at least 15/);
    e.confirmDormantNeeded('K-008', 'Quarterly finance reconciliation job still reads with it');
    const k = e.key('K-008')!;
    expect(k.state).toBe('active');
    expect(k.dormant).toMatchObject({ ownerAnswer: 'still_needed', outcome: 'kept_by_owner', stage: 'closed' });
    expect(types('K-008')).toContain('dormant_attested');
  });
  it('owner rejection: routes a dependency assessment to the tool admin; the key stays on', () => {
    as('neha'); e.releaseDormant('K-026', 'Old on-call bot, replaced in 2025');
    const k = e.key('K-026')!;
    expect(k.state).toBe('dormant_review');
    expect(k.dormant).toMatchObject({ ownerAnswer: 'not_needed', stage: 'admin_review' });
    expect(k.dormant?.routedTo).toContain('rahul');
    expect(types('K-026')).toContain('dormant_owner_released');
    expect(e.s.notifications.some(n => n.ref === 'K-026' && n.to.includes('rahul') && /Dependency assessment/.test(n.subject))).toBe(true);
    as('rahul');
    expect(() => e.planRevocation('K-026', { checkedUsage: false, acknowledged: false })).toThrow(/Dependency assessment required/);
    e.planRevocation('K-026', { checkedUsage: true, acknowledged: true });
    expect(e.key('K-026')!.state).toBe('revocation_pending');
    expect(e.key('K-026')!.dormant?.outcome).toBe('revocation');
  });
  it('no response in 14 days: escalates to the tool admin for an explicit decision, not disabled', () => {
    as('aditi');
    expect(() => e.keepDormant('K-008', 'Still needed for finance')).toThrow(/14 days/);
    e.advance(6 * 1440); expect(e.key('K-008')!.state).toBe('dormant_owner_check');
    e.advance(1440 + 60);
    const k = e.key('K-008')!;
    expect(k.state).toBe('dormant_review');
    expect(k.dormant?.ownerAnswer).toBe('no_response');
    expect(types('K-008')).toContain('dormant_owner_no_response');
    // Kabir owns the key and is its only admin: he can't keep it himself; security decides.
    as('kabir'); expect(() => e.keepDormant('K-008', 'Still needed for finance')).toThrow(/independent/);
    as('aditi'); e.keepDormant('K-008', 'Finance confirmed the quarterly job still needs it');
    expect(e.key('K-008')!.state).toBe('active');
    expect(e.key('K-008')!.dormant?.outcome).toBe('kept_by_admin');
  });
  it('missing owner: routes straight to the tool admin and the responsible manager, who can see it', () => {
    const k = e.key('K-009')!;
    expect(k.state).toBe('dormant_review');
    expect(k.dormant).toMatchObject({ ownerAnswer: 'no_valid_owner', routedTo: ['neha', 'sam'] });
    expect(types('K-009')).toContain('dormant_routed_no_owner');
    expect(e.visibleKeys('sam').some(x => x.id === 'K-009')).toBe(true);
    as('sam'); e.proposeTransfer('K-009', 'priya');
    expect(e.key('K-009')!.pendingTransfer?.to).toBe('priya');
  });
  it('owner leaves before answering: backup is asked, or the case goes to admin and manager', () => {
    as('ravi'); e.personLeaves('kabir');
    const k = e.key('K-008')!;
    expect(k.state).toBe('dormant_review');
    expect(k.dormant?.ownerAnswer).toBe('no_valid_owner');
    expect(k.dormant?.routedTo).toEqual(expect.arrayContaining(['kabir', 'sam']));
  });
});

describe('granted end dates', () => {
  const highNoEnd = () => { as('nikhil'); return e.submitRequest(draft({ requesterId: 'nikhil', ownerId: 'nikhil', backupId: 'anjali', bundleId: 'gh-org-admin', endDate: null, purpose: 'Training job pushes weights to ml-weights' })); };
  it('a High request with no end date can be submitted, but is never issued without a finite end date of at most 30 days', () => {
    const r = highNoEnd();
    expect(r.level).toBe('high'); expect(r.risk.reasons.map(x => x.code)).toContain('noend');
    as('neha');
    expect(() => e.decide(r.id, 'approve')).toThrow(/granted end date is required/);
    expect(() => e.decide(r.id, 'approve', { endDate: '2027-02-20' })).toThrow(/at most 30 days/);
    e.decide(r.id, 'approve', { endDate: '2027-02-03' });
    as('anjali'); e.decide(r.id, 'approve');
    as('aditi'); e.decide(r.id, 'approve', { comment: 'Org admin justified for the migration window' });
    const done = e.req(r.id)!;
    expect(done.state).toBe('issued');
    expect(e.key(done.keyId)!.endDate).toBe('2027-02-03');
    expect(done.original).toEqual({ bundleId: 'gh-org-admin', endDate: null });
    expect(done.originalRisk?.level).toBe('high');
    expect(done.originalRisk?.reasons.map(x => x.code)).toContain('noend');
    expect(done.level).toBe('high');
  });
  it('a request High only because it had no end date becomes Standard once the end date is set; security drops', () => {
    as('nikhil');
    const r = e.submitRequest(draft({ requesterId: 'nikhil', ownerId: 'nikhil', backupId: 'anjali', bundleId: 'gh-ml-pipeline', endDate: null, purpose: 'Training job pushes weights to ml-weights' }));
    expect(r.level).toBe('high');
    as('neha'); e.decide(r.id, 'approve', { endDate: '2027-02-01' });
    const after = e.req(r.id)!;
    expect(after.level).toBe('standard');
    expect(after.originalRisk?.level).toBe('high');
    expect(after.steps.find(s => s.role === 'security')?.status).toBe('not_required');
  });
  it('the manager cannot be the one to issue a grant with no end date', () => {
    const r = highNoEnd();
    as('anjali'); e.decide(r.id, 'approve'); // manager approves first: fine, the tool admin still has to set a date
    expect(e.req(r.id)!.state).toBe('in_review');
  });
});

describe('approve with less access: risk first, then the end-date limit', () => {
  it('reducing to a Standard bundle allows up to 90 days when the request had an end date', () => {
    as('nikhil');
    const r = e.submitRequest(draft({ requesterId: 'nikhil', ownerId: 'nikhil', backupId: 'anjali', bundleId: 'gh-org-admin', endDate: '2027-02-01', purpose: 'Training job pushes weights to ml-weights' }));
    as('neha');
    expect(() => e.decide(r.id, 'approve_less', { newBundleId: 'gh-ml-pipeline', comment: 'Only ML repos', endDate: '2027-04-10' })).toThrow(/90 days/);
    e.decide(r.id, 'approve_less', { newBundleId: 'gh-ml-pipeline', comment: 'Only ML repos', endDate: '2027-04-01' });
    expect(e.req(r.id)!.grant).toEqual({ bundleId: 'gh-ml-pipeline', endDate: '2027-04-01' });
    expect(e.req(r.id)!.level).toBe('standard');
  });
  it('reducing while the grant remains High keeps the 30-day limit and the security step', () => {
    as('rohan');
    const r = e.submitRequest(draft({ requesterId: 'rohan', ownerId: 'rohan', backupId: 'elena', bundleId: 'sf-admin', endDate: '2027-02-01', purpose: 'Quarterly pipeline export for the sales review' }));
    expect(r.level).toBe('high');
    as('omar');
    expect(() => e.decide(r.id, 'approve_less', { newBundleId: 'sf-read-all', comment: 'Read is enough', endDate: '2027-03-01' })).toThrow(/30 days/);
    e.decide(r.id, 'approve_less', { newBundleId: 'sf-read-all', comment: 'Read is enough' });
    const after = e.req(r.id)!;
    expect(after.grant).toEqual({ bundleId: 'sf-read-all', endDate: '2027-02-01' });
    expect(after.level).toBe('high');
    expect(after.steps.find(s => s.role === 'security')?.status).toBe('pending');
  });
  it('a request with no end date narrowed to Standard is re-classified first, so the Standard 90-day limit applies (R-2)', () => {
    const r = (() => { as('nikhil'); return e.submitRequest(draft({ requesterId: 'nikhil', ownerId: 'nikhil', backupId: 'anjali', bundleId: 'gh-org-admin', endDate: null, purpose: 'Training job pushes weights to ml-weights' })); })();
    as('neha'); e.decide(r.id, 'approve_less', { newBundleId: 'gh-ml-pipeline', comment: 'Only ML repos' });
    expect(e.req(r.id)!.grant?.endDate).toBe('2027-04-04');
    expect(e.req(r.id)!.level).toBe('standard');
    expect(e.req(r.id)!.originalRisk?.level).toBe('high');
  });
});

describe('working-hour escalation (Mon–Fri 09:00–17:00 IST)', () => {
  it('does not count nights or weekends; Friday afternoon escalates Monday morning', () => {
    // Demo clock: Mon 4 Jan 2027 10:00 IST. Move to Fri 8 Jan 15:00 IST, then submit.
    e.advance(4 * 1440 + 5 * 60);
    expect(new Date(e.s.now).toISOString()).toBe('2027-01-08T09:30:00.000Z');
    as('karan');
    const r = e.submitRequest(draft({ requesterId: 'karan', ownerId: 'karan', backupId: 'ananya', bundleId: 'slack-post', endDate: '2027-03-01', purpose: 'Post nightly QA run results to qa-alerts' }));
    const admin = r.steps.find(s => s.role === 'tool_admin')!.assignee;
    e.advance(240); // Fri 19:00: only 2 working hours
    expect(e.req(r.id)!.steps.find(s => s.role === 'tool_admin')!.escalatedFrom).toBeUndefined();
    e.advance(2 * 1440); // Sun 19:00: still 2
    expect(e.req(r.id)!.steps.find(s => s.role === 'tool_admin')!.escalatedFrom).toBeUndefined();
    e.advance(14 * 60 + 59); // Mon 09:59: 2h59m
    expect(e.req(r.id)!.steps.find(s => s.role === 'tool_admin')!.escalatedFrom).toBeUndefined();
    e.advance(60); // Mon 10:59: 3h59m
    expect(e.req(r.id)!.steps.find(s => s.role === 'tool_admin')!.escalatedFrom).toBeUndefined();
    e.advance(1); // Mon 11:00: 4 working hours
    expect(e.req(r.id)!.steps.find(s => s.role === 'tool_admin')!.escalatedFrom).toBe(admin);
  });
  it('the emergency break-glass timer still counts elapsed minutes', () => {
    e.advance(4 * 1440 + 8 * 60); // Fri 18:00, outside working hours
    as('sana');
    const r = e.submitEmergency({ incidentId: 'INC-4471', justification: 'PagerDuty sync broken; nobody paged', bundleId: 'pd-schedules', clientId: 'e-late', backupId: 'neha' });
    e.advance(15);
    expect(e.req(r.id)!.state).toBe('break_glass_available');
  });
});

describe('renewal grace', () => {
  it('sends one renewal reminder 14 days before the end date, and extends nothing', () => {
    e.advance(1);
    expect(types('K-031').filter(t => t === 'renewal_reminder')).toHaveLength(1);
    e.advance(60);
    expect(types('K-031').filter(t => t === 'renewal_reminder')).toHaveLength(1);
    expect(e.key('K-031')!.endDate).toBe('2027-01-05');
  });
  it('a critical key with no renewal request stays on after its end date and is escalated after the grace', () => {
    e.advance(2 * 1440);
    expect(e.key('K-031')!.state).toBe('renewal_overdue');
    expect(types('K-031')).not.toContain('renewal_grace_expired');
    e.advance(5 * 1440);
    expect(e.key('K-031')!.state).toBe('renewal_overdue');
    expect(types('K-031')).toContain('renewal_grace_expired');
  });
  it('a rejected renewal returns the key to Active with its old end date; it is not extended', () => {
    as('rahul'); const r = e.requestRenewal('K-031');
    const assignee = e.req(r.id)!.steps.find(s => s.status === 'pending')!.assignee!;
    as(assignee); e.decide(r.id, 'decline', { comment: 'Status page moves to the new key next week' });
    expect(e.key('K-031')!.state).toBe('active');
    expect(e.key('K-031')!.endDate).toBe('2027-01-05');
    expect(types('K-031')).toContain('renewal_rejected');
  });

  it('after 5 days of grace, a critical key becomes renewal overdue (still on) and the decision is escalated', () => {
    as('rahul'); const r = e.requestRenewal('K-031');
    e.advance(2 * 1440);
    expect(e.key('K-031')!.state).toBe('renewal_pending');
    expect(types('K-031')).toContain('grace');
    e.advance(5 * 1440);
    const k = e.key('K-031')!;
    expect(k.state).toBe('renewal_overdue');
    expect(types('K-031')).toContain('renewal_grace_expired');
    expect(e.req(r.id)!.steps.every(s => s.status !== 'pending' || s.escalatedToSecurityList)).toBe(true);
    const assignee = e.req(r.id)!.steps.find(s => s.status === 'pending')!.assignee!;
    expect(assignee).not.toBe('rahul');
    as(assignee); e.decide(r.id, 'approve');
    expect(e.key('K-031')!.state).toBe('active');
  });
});
