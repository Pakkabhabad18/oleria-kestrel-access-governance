import { describe, expect, it } from 'vitest';
import * as P from './policy';
import * as D from './seed';
import { TABLE_A } from './tableA';

const b = (id: string) => D.BUNDLES.find(x => x.id === id)!;
const far = '2027-03-01';

describe('central risk classification', () => {
  it('makes a grant High for each condition on its own', () => {
    expect(P.classify({ bundle: b('sf-read-sales'), endDate: far }).level).toBe('low');
    expect(P.classify({ bundle: b('sf-read-sales'), endDate: null }).level).toBe('high');
    expect(P.classify({ bundle: b('sn-finance-read'), endDate: far }).level).toBe('high');
    expect(P.classify({ bundle: { ...b('slack-post'), orgWide: true }, endDate: far }).level).toBe('high');
    expect(P.classify({ bundle: b('gh-org-admin'), endDate: far }).reasons.map(r => r.code)).toEqual(['admin', 'org']);
    expect(P.classify({ bundle: b('sf-write-leads'), endDate: far }).level).toBe('standard');
  });
  it('ignores bundle labels and forged fields', () => {
    const forged = { ...b('gh-org-admin'), preapproved: true, catalogLabel: 'Routine', risk: 'low', level: 'low' };
    const c = P.classify({ bundle: forged, endDate: far });
    expect(c.level).toBe('high');
    expect(c.ignoredLabel).toBe('Routine');
    expect(Object.isFrozen(P.POLICY)).toBe(true);
    expect(Object.isFrozen(P.HIGH_RULES)).toBe(true);
  });
  it('enforces end-date maximums per level', () => {
    const now = '2027-01-04T04:30:00.000Z';
    expect(P.validateEndDate('2027-04-04', b('sf-read-sales'), now)).toBeNull();
    expect(P.validateEndDate('2027-04-05', b('sf-read-sales'), now)).toMatch(/at most 90 days/);
    expect(P.validateEndDate('2027-02-04', b('gh-org-admin'), now)).toMatch(/at most 30 days/);
    expect(P.validateEndDate('2027-01-03', b('sf-read-sales'), now)).toMatch(/future/);
  });
});

describe('approver routing', () => {
  it('never routes to the requester or gives one person two decisions', () => {
    for (const t of D.TOOLS) for (const p of D.PEOPLE.filter(x => x.status === 'active' && x.id !== 'sam')) for (const lvl of ['standard', 'high'] as const) {
      const steps = P.routeFor(lvl, { people: D.PEOPLE, tools: D.TOOLS, securityTeam: D.SECURITY_TEAM, requesterId: p.id, toolId: t.id, at: '' });
      const ids = steps.map(s => s.assignee).filter(Boolean);
      expect(ids, `${p.id}/${t.id}`).not.toContain(p.id);
      expect(new Set(ids).size, `${p.id}/${t.id}/${lvl}: ${ids}`).toBe(ids.length);
    }
  });
  it('sends High to security as a second stage', () => {
    const steps = P.routeFor('high', { people: D.PEOPLE, tools: D.TOOLS, securityTeam: D.SECURITY_TEAM, requesterId: 'nikhil', toolId: 'GitHub', at: '' });
    expect(steps.map(s => [s.role, s.stage])).toEqual([['manager', 1], ['tool_admin', 1], ['security', 2]]);
  });
  it('uses security when the only tool admin is the requester', () => {
    const steps = P.routeFor('standard', { people: D.PEOPLE, tools: D.TOOLS, securityTeam: D.SECURITY_TEAM, requesterId: 'ravi', toolId: 'Slack', at: '' });
    expect(steps.find(s => s.role === 'security')?.note).toMatch(/No independent tool admin/);
  });
  it('blocks self-approval', () => {
    const step = { role: 'tool_admin' as const, assignee: 'neha', note: '', question: '', stage: 1, status: 'pending' as const, decidedBy: null, decidedAt: null, comment: '', assignedAt: '' };
    expect(P.canDecide({ requesterId: 'neha' }, step, 'neha').ok).toBe(false);
  });
});

describe('validation', () => {
  it('requires a valid backup', () => {
    expect(P.validateBackup(D.PEOPLE, 'fatima', null)).toMatch(/required/);
    expect(P.validateBackup(D.PEOPLE, 'fatima', 'fatima')).toMatch(/different/);
    expect(P.validateBackup(D.PEOPLE, 'fatima', 'arjun')).toMatch(/currently works/);
    expect(P.validateBackup(D.PEOPLE, 'fatima', 'elena')).toBeNull();
  });
  it('blocks secrets pasted into a purpose', () => {
    expect(P.checkPurpose('use ghp_abcdefghijklmnopqrstu please', D.SECRET_PATTERN).some(i => i.level === 'error')).toBe(true);
    expect(P.checkPurpose('Nightly HubSpot lead sync into Salesforce', D.SECRET_PATTERN)).toEqual([]);
  });
});

describe('workbook facts used in the UI and brief', () => {
  it('match Table A', () => {
    const f = P.workbookFacts(TABLE_A);
    expect([f.n, f.noOwner, f.owned, f.purposeUnknown, f.creatorLeft, f.admin, f.adminNoOwner, f.critical, f.criticalNoOwner, f.highAccess, f.unused6m])
      .toEqual([35, 14, 21, 14, 7, 11, 7, 10, 3, 13, 9]);
    const byRule = TABLE_A.filter(k => P.classify({ bundle: k, endDate: '2099-01-01' }).level === 'high').length;
    expect(byRule).toBe(15);
  });
  it('reproduce every other number in the brief (see docs/submission/numerical-audit.md)', () => {
    const t = TABLE_A; const c = (f: (k: typeof t[number]) => boolean) => t.filter(f).length;
    expect(c(k => k.creatorStatus === 'Unknown')).toBe(7);
    expect(c(k => !!k.dependsOn)).toBe(10);
    expect(t.filter(k => !!k.dependsOn && !k.ownerName).map(k => k.id)).toEqual(['K-003', 'K-011', 'K-022']);
    expect(Math.round(14 / 35 * 600 / 10) * 10).toBe(240);
    expect([Math.round(40 * 13 / 35), Math.round(40 * 15 / 35)]).toEqual([15, 17]);
    const unowned = t.filter(k => !k.ownerName);
    const wave1 = unowned.filter(k => k.criticality === 'Critical').map(k => k.id);
    const wave2 = unowned.filter(k => k.admin && !wave1.includes(k.id)).map(k => k.id);
    const unused = (k: typeof t[number]) => !!k.lastUsed && (Date.parse('2026-12-21') - Date.parse(k.lastUsed)) / 864e5 > 182;
    const wave3 = unowned.filter(k => unused(k) && !wave1.includes(k.id) && !wave2.includes(k.id)).map(k => k.id);
    expect(wave1).toEqual(['K-003', 'K-011', 'K-022']);
    expect(wave2).toHaveLength(5);
    expect(wave3).toEqual(['K-009', 'K-020', 'K-028']);
  });
});

describe('business calendar', () => {
  const ist = (s: string) => new Date(s + '+05:30').getTime();
  it('counts only Monday to Friday, 09:00 to 17:00 IST', () => {
    expect(P.workingHoursBetween(ist('2027-01-04T10:00:00'), ist('2027-01-04T14:00:00'))).toBe(4);
    expect(P.workingHoursBetween(ist('2027-01-04T16:00:00'), ist('2027-01-05T10:00:00'))).toBe(2);
    expect(P.workingHoursBetween(ist('2027-01-08T15:00:00'), ist('2027-01-11T11:00:00'))).toBe(4); // Fri → Mon
    expect(P.workingHoursBetween(ist('2027-01-09T09:00:00'), ist('2027-01-10T18:00:00'))).toBe(0); // weekend
    expect(P.workingHoursBetween(ist('2027-01-04T18:00:00'), ist('2027-01-05T08:00:00'))).toBe(0); // overnight
  });
  it('caps granted end dates by the re-classified bundle, and at 30 days when the request had none', () => {
    const b = (id: string) => D.BUNDLES.find(x => x.id === id)!;
    expect(P.grantEndCapDays(b('gh-ml-pipeline'), true)).toBe(90);
    expect(P.grantEndCapDays(b('gh-ml-pipeline'), false)).toBe(30);
    expect(P.grantEndCapDays(b('gh-org-admin'), true)).toBe(30);
    expect(P.validateGrantEndDate(null, 30, '2027-01-04T04:30:00Z')).toMatch(/required/);
  });
});
