import { beforeEach, describe, expect, it } from 'vitest';
import { createEngine, NetworkError, PolicyError, type Engine } from './engine';

let e: Engine;
beforeEach(() => { e = createEngine(); });
const as = (id: string) => e.setActor(id);
const draft = (o: Record<string, unknown> = {}) => ({ clientId: 'c' + Math.random(), requesterId: 'lisa', ownerId: 'lisa', backupId: 'carlos', bundleId: 'sf-write-leads', endDate: '2027-03-01', env: 'prod', purpose: 'Import webinar sign-ups from ON24 as leads', criticality: 'Normal' as const, ...o });

describe('seed', () => {
  it('starts with 35 workbook keys, 9 in dormant review, and seed requests', () => {
    expect(e.s.keys).toHaveLength(35);
    expect(e.s.keys.filter(k => k.state === 'dormant_review').map(k => k.id)).toEqual(['K-005', 'K-008', 'K-009', 'K-016', 'K-018', 'K-020', 'K-024', 'K-026', 'K-028']);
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
    as('omar'); expect(() => e.keepDormant('K-008', 'still needed for quarterly job')).toThrow(/tool admin/);
    as('aditi'); e.keepDormant('K-008', 'Quarterly finance export uses it'); expect(e.key('K-008')?.state).toBe('active');
  });
  it('revocation needs a dependency check, then send, then verify; failures are visible', () => {
    as('kabir');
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

describe('dormant review independence', () => {
  it('an owner who is also the only tool admin cannot keep their own dormant key; security can', () => {
    const e = createEngine();
    e.setActor('kabir');
    expect(() => e.keepDormant('K-008', 'Still needed for quarterly checks')).toThrow(/independent/);
    e.setActor('aditi');
    e.keepDormant('K-008', 'Still needed for quarterly checks');
    expect(e.key('K-008')!.state).toBe('active');
  });
});
