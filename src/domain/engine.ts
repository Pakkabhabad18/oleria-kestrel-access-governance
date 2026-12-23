// State engine: explicit state machines for requests and keys, simulated integrations,
// and an append-only audit log kept apart from mutable state.
// All state is plain JSON so it can be saved to localStorage and restored.
import * as P from './policy';
import * as D from './seed';
import { TABLE_A } from './tableA';
import type {
  AccessRequest, ApiKey, AuditEntry, Bundle, Criticality, Finding, KeyState, Level, RequestState, Review,
  SecurityIncident, SimSettings, State, Step,
} from './types';

export const STATE_VERSION = 3;

export const REQUEST_TRANSITIONS: Record<RequestState, RequestState[]> = {
  in_review: ['needs_info', 'approved', 'rejected'],
  needs_info: ['in_review', 'rejected'],
  approved: ['issuing'],
  issuing: ['issued', 'issuance_failed'],
  issuance_failed: ['issuing'],
  issued: [],
  rejected: [],
  emergency_pending: ['issuing', 'break_glass_available', 'rejected'],
  break_glass_available: ['issuing', 'rejected'],
  takeover_pending: ['takeover_done', 'rejected'],
  takeover_done: [],
};
export const KEY_TRANSITIONS: Record<KeyState, KeyState[]> = {
  active: ['renewal_pending', 'renewal_overdue', 'expired', 'dormant_owner_check', 'dormant_review', 'revocation_pending', 'containment'],
  renewal_pending: ['active', 'renewal_overdue', 'expired', 'revocation_pending', 'containment'],
  renewal_overdue: ['active', 'renewal_pending', 'revocation_pending', 'containment'],
  expired: ['active', 'revocation_pending', 'containment'], // back to active only when a pending renewal is approved
  dormant_owner_check: ['active', 'dormant_review', 'containment'],
  dormant_review: ['active', 'revocation_pending', 'containment'],
  revocation_pending: ['revocation_sent', 'revocation_failed', 'active', 'containment'],
  containment: ['revocation_sent', 'revocation_failed'],
  revocation_sent: ['revoked_verified', 'revocation_failed'],
  revocation_failed: ['revocation_sent', 'revocation_failed', 'containment'],
  revoked_verified: [],
};

export class PolicyError extends Error { constructor(msg: string) { super(msg); this.name = 'PolicyError'; } }
export class NetworkError extends Error {
  kind: string;
  constructor(msg: string, kind: string) { super(msg); this.name = 'NetworkError'; this.kind = kind; }
}

function moveReq(r: AccessRequest, to: RequestState) {
  if (!REQUEST_TRANSITIONS[r.state].includes(to)) throw new PolicyError(`Request ${r.id} can't go from "${r.state}" to "${to}".`);
  r.state = to;
}
function moveKey(k: ApiKey, to: KeyState) {
  if (!KEY_TRANSITIONS[k.state].includes(to)) throw new PolicyError(`Key ${k.id} can't go from "${k.state}" to "${to}".`);
  k.state = to;
}
const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o));
const nameToId = (name: string | null) => (name ? D.PEOPLE.find(p => p.name === name)?.id ?? null : null);
const SYSTEM_EVENTS = new Set(['renewal_reminder', 'auto_approved', 'issued', 'key_registered', 'routed', 'escalated', 'expired', 'renewal_overdue', 'break_glass_available',
  'grace', 'issuance_failed', 'notification_failed', 'review_required', 'replacement_planned', 'ownership_unresolved', 'backup_left', 'baseline', 'dormant_flagged',
  'dormant_owner_asked', 'dormant_routed_no_owner', 'dormant_owner_no_response', 'renewal_grace_expired']);

export const bundleById = (id: string | null | undefined): Bundle | undefined => D.BUNDLES.find(b => b.id === id);
export const toolAdmins = (tool: string) => D.TOOLS.find(t => t.id === tool)?.admins ?? [];

/** A fresh, deterministic seed state. */
export function seedState(): State {
  const now = new Date(D.DEMO_START).getTime();
  const s: State = {
    version: STATE_VERSION, now, actorId: 'ravi', people: clone([...D.PEOPLE]), requests: [], keys: [], incidents: [], findings: [],
    notifications: [], audit: [], reviews: [], bundleLabels: {},
    sim: { network: 'ok', slackDown: false, notifyFail: false, toolDown: {}, approvalServiceDown: false, staleInventory: false, revocationFail: false },
    seq: { req: 2400, key: 1000, inc: 5000, ntf: 0, audit: 0, find: 0, rev: 0 }, clientIds: {}, lastSweep: D.LAUNCH_DATE,
  };
  for (const k of TABLE_A) {
    const ov = D.KEY_OVERLAY[k.id];
    s.keys.push({
      id: k.id, tool: k.tool, name: k.name, permissions: k.permissions, level: k.level, createdBy: k.createdBy, creatorStatus: k.creatorStatus,
      team: k.team, created: k.created, lastUsed: k.lastUsed, purpose: k.purpose, dependsOn: k.dependsOn, flags: k.flags, env: k.env,
      sheetRisk: k.sheetRisk, criticality: k.criticality, proposedAction: k.proposedAction, sensitive: k.sensitive, orgWide: k.orgWide,
      admin: k.admin, write: k.write, capability: k.capability, purposeTag: k.purposeTag, last4: k.last4,
      ownerId: nameToId(k.ownerName), backupId: ov?.backupId ?? null, endDate: ov?.endDate ?? null, expiresAt: null,
      legacy: !ov?.endDate, state: 'active', emergency: false, seededNote: ov?.note ?? null, pendingTransfer: null,
      ownershipUnresolved: !k.ownerName, provisionalOwnerId: null, compromised: false, issuedFromRequest: null,
    });
  }
  return s;
}

export type Engine = ReturnType<typeof createEngine>;

export function createEngine(initial?: State) {
  let s: State = initial ?? seedState();
  const fresh = !initial;
  if (initial) s.audit = s.audit.map(e => Object.freeze({ ...e, data: Object.freeze(e.data) }) as AuditEntry);
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach(f => f());
  const nowIso = () => new Date(s.now).toISOString();
  const name = (id: string | null | undefined) => id === 'system' ? 'Kestrel Access (automatic)' : P.person(s.people, id)?.name ?? (id || 'Unassigned');

  function audit(type: string, ref: string, summary: string, data: unknown = {}) {
    s.audit.push(Object.freeze({ seq: ++s.seq.audit, at: nowIso(), actorId: SYSTEM_EVENTS.has(type) ? 'system' : s.actorId, type, ref, summary, data: Object.freeze(clone(data)) }));
  }
  function notify(to: (string | null | undefined)[], subject: string, ref: string) {
    const recipients = [...new Set(to.filter((x): x is string => !!x))];
    if (!recipients.length) return;
    const n = { id: 'N-' + (++s.seq.ntf), at: nowIso(), to: recipients, ref, subject, channel: s.sim.slackDown ? 'Email (Slack unavailable)' : 'Slack', status: (s.sim.notifyFail ? 'failed' : 'sent') as 'sent' | 'failed', attempts: 1 };
    s.notifications.push(n);
    if (n.status === 'failed') audit('notification_failed', ref, `Notification failed (simulated): "${subject}". The underlying action was saved; only the message failed.`, { to: recipients });
  }

  const key = (id: string | null | undefined) => s.keys.find(k => k.id === id);
  const req = (id: string | null | undefined) => s.requests.find(r => r.id === id);
  const need = <T,>(x: T | undefined | null, what: string): T => { if (!x) throw new PolicyError(`${what} not found.`); return x; };
  const isSecurity = (id: string) => D.SECURITY_TEAM.includes(id);
  const isIncidentCommander = (id: string) => D.INCIDENT_COMMANDERS.includes(id) || isSecurity(id);
  const adminTools = (id: string) => D.TOOLS.filter(t => t.admins.includes(id)).map(t => t.id);
  const activeStage = (r: AccessRequest) => { const p = r.steps.filter(x => x.status === 'pending'); return p.length ? Math.min(...p.map(x => x.stage)) : null; };
  const stepFor = (r: AccessRequest, actorId: string): Step | null => { const st = activeStage(r); return r.steps.find(x => x.assignee === actorId && x.status === 'pending' && x.stage === st) ?? null; };
  function notifyStage(r: AccessRequest) {
    const st = activeStage(r); if (st == null) return;
    notify(r.steps.filter(x => x.stage === st && x.status === 'pending').map(x => x.assignee), `Decision needed: ${r.id} (${r.tool}, ${r.level})`, r.id);
  }
  const finding = (f: Omit<Finding, 'id'>) => { s.findings.push({ id: 'F-' + (++s.seq.find), ...f }); };

  // ---------- launch baseline (only on a fresh seed) ----------
  if (fresh) {
    const launch = new Date(D.LAUNCH_DATE + 'T10:00:00+05:30').getTime(); const realNow = s.now; s.now = launch; s.actorId = 'system';
    audit('baseline', 'registry', `Launch baseline: ${TABLE_A.length} existing keys imported from the inventory (Table A). They enter the legacy queue in risk waves, never all at once.`);
    for (const k of s.keys) {
      const wave = k.dependsOn && !k.ownerId ? 1 : k.admin && !k.ownerId ? 2 : null;
      const dormant = k.lastUsed && (launch - new Date(k.lastUsed).getTime()) / 864e5 > P.POLICY.dormantDays;
      if (wave) finding({ queue: 'legacy', wave, keyId: k.id, finding: wave === 1 ? 'Critical dependency, no owner' : 'Admin access, no owner', accountableId: toolAdmins(k.tool)[0] ?? 'ravi', action: wave === 1 ? 'Assign an owner. Never disable automatically.' : k.proposedAction, status: 'open', due: null });
      if (dormant) {
        flagDormant(k);
        if (!wave && !k.ownerId) finding({ queue: 'legacy', wave: 3, keyId: k.id, finding: 'Dormant over 90 days, no owner', accountableId: toolAdmins(k.tool)[0] ?? 'ravi', action: k.proposedAction, status: 'open', due: null });
      }
    }
    s.now = realNow;
    // Seed requests that make hard cases visible from the start.
    s.actorId = 'neha';
    submitRequest({ clientId: 'seed-neha-1', requesterId: 'neha', ownerId: 'neha', backupId: 'marcus', bundleId: 'gh-read-repos', env: 'prod', endDate: '2027-04-04', criticality: 'Normal',
      purpose: 'Docs build pipeline needs to clone the docs repo nightly', duplicateOverride: { keyId: 'K-023', reason: 'K-023 is a write key owned by DevRel; this pipeline only needs read' } });
    s.actorId = 'karan';
    submitRequest({ clientId: 'seed-karan-1', requesterId: 'karan', ownerId: 'karan', backupId: 'ananya', bundleId: 'dd-metrics', env: 'prod', endDate: '2027-04-04', criticality: 'Normal', purpose: 'Send automated test-run timings to Datadog dashboards' });
    s.actorId = 'ravi';
  }

  // ---------- visibility ----------
  function visibleRequests(actorId: string) {
    return s.requests.filter(r => actorId === 'ravi' || r.requesterId === actorId || r.ownerId === actorId || r.steps.some(st => st.assignee === actorId) || r.oncallId === actorId
      || (isSecurity(actorId) && (r.level === 'high' || r.emergency || r.steps.some(st => st.role === 'security')))
      || P.isInReportingLine(s.people, actorId, r.requesterId) || adminTools(actorId).includes(r.tool));
  }
  const canSeeJustification = (r: AccessRequest, actorId: string) => r.requesterId === actorId || r.ownerId === actorId || r.steps.some(st => st.assignee === actorId)
    || r.oncallId === actorId || isSecurity(actorId) || P.isInReportingLine(s.people, actorId, r.requesterId) || adminTools(actorId).includes(r.tool);
  function visibleKeys(actorId: string) {
    if (isSecurity(actorId) || actorId === 'ravi') return s.keys;
    const tools = adminTools(actorId);
    return s.keys.filter(k => k.dormant?.routedTo.includes(actorId) || k.ownerId === actorId || k.backupId === actorId || k.provisionalOwnerId === actorId || tools.includes(k.tool) || (!!k.ownerId && P.isInReportingLine(s.people, actorId, k.ownerId)));
  }

  // ---------- requests ----------
  interface Draft {
    clientId: string; requesterId: string; ownerId: string; backupId: string | null; bundleId: string; endDate: string | null; env: string; purpose: string;
    criticality: Criticality; purposeTag?: string | null; originalBundleId?: string; originalEndDate?: string | null;
    duplicateOverride?: { keyId: string; reason: string } | null; replacesKeyId?: string | null;
  }
  function submitRequest(draft: Draft): AccessRequest {
    const prior = req(s.clientIds[draft.clientId]);
    if (prior) { audit('duplicate_submission_ignored', prior.id, `A repeated submission with the same request ID was ignored; ${prior.id} already exists. No second request was created.`); emit(); return prior; }
    if (s.sim.network === 'lost') { s.sim.network = 'ok'; throw new NetworkError('The connection dropped before your request reached Kestrel. Nothing was saved. Your answers are still here: retry when ready.', 'lost'); }
    if (draft.requesterId !== s.actorId && !draft.clientId.startsWith('followup-')) throw new PolicyError('You can only submit requests as yourself.');
    const b = bundleById(draft.bundleId); if (!b) throw new PolicyError('Choose the access you need.');
    const oErr = P.validateOwner(s.people, draft.ownerId); if (oErr) throw new PolicyError(oErr);
    const bErr = P.validateBackup(s.people, draft.ownerId, draft.backupId); if (bErr) throw new PolicyError(bErr);
    const pErr = P.checkPurpose(draft.purpose, D.SECRET_PATTERN).find(x => x.level === 'error'); if (pErr) throw new PolicyError(pErr.text);
    const eErr = P.validateEndDate(draft.endDate, b, nowIso()); if (eErr) throw new PolicyError(eErr);
    const original = { bundleId: draft.originalBundleId || draft.bundleId, endDate: draft.originalEndDate !== undefined ? draft.originalEndDate : draft.endDate };
    const ob = need(bundleById(original.bundleId), 'Original bundle');
    const originalRisk = P.classify({ bundle: ob, endDate: original.endDate });
    const grant = { bundleId: b.id, endDate: draft.endDate };
    const risk = P.classify({ bundle: b, endDate: draft.endDate });
    const r: AccessRequest = {
      id: 'REQ-' + (++s.seq.req), clientId: draft.clientId, type: 'new', requesterId: draft.requesterId, ownerId: draft.ownerId, backupId: draft.backupId,
      tool: b.tool, env: draft.env, purpose: draft.purpose.trim(), purposeTag: draft.purposeTag || null, criticality: draft.criticality,
      original, originalRisk, grant, risk, level: risk.level, createdAt: nowIso(), state: 'in_review', steps: [],
      duplicateOverride: draft.duplicateOverride || null, keyId: null, emergency: false, issuanceAttempts: 0, replacesKeyId: draft.replacesKeyId || null,
    };
    s.requests.push(r); s.clientIds[draft.clientId] = r.id;
    audit('request_created', r.id, `${name(r.requesterId)} requested "${ob.name}" in ${r.tool} (owner ${name(r.ownerId)}, backup ${name(r.backupId)}, ${r.criticality.toLowerCase()} criticality).`, { original });
    audit('risk_classified', r.id, `Original request classified ${originalRisk.level.toUpperCase()} by central policy: ${originalRisk.reasons.map(x => x.text).join('; ')}.`, originalRisk);
    if (original.bundleId !== grant.bundleId || original.endDate !== grant.endDate)
      audit('permission_changed', r.id, `Requester accepted narrower access: "${b.name}", ends ${grant.endDate ?? 'never'}. Re-classified ${risk.level.toUpperCase()}. The original request and its risk are kept.`, { from: original, to: grant });
    if (draft.duplicateOverride) audit('duplicate_override', r.id, `Requester chose a new key although ${draft.duplicateOverride.keyId} exists: "${draft.duplicateOverride.reason}". A person decides; never auto-approved.`);
    if (risk.level === 'low' && !draft.duplicateOverride) {
      r.state = 'approved';
      audit('auto_approved', r.id, 'Pre-approved low-risk bundle: no human approval needed. Manager and tool admin are told.');
      notify([P.person(s.people, r.requesterId)?.managerId, ...toolAdmins(r.tool)], `${name(r.requesterId)} received a pre-approved ${r.tool} key`, r.id);
      issue(r);
    } else {
      r.steps = P.routeFor(risk.level === 'low' ? 'standard' : risk.level, { people: s.people, tools: D.TOOLS, securityTeam: D.SECURITY_TEAM, requesterId: r.requesterId, toolId: r.tool, at: nowIso() });
      audit('routed', r.id, `Routed for decision: ${r.steps.map(st => `${st.role.replace('_', ' ')} ${name(st.assignee)} (stage ${st.stage})${st.note ? ' — ' + st.note : ''}`).join('; ')}.`);
      notifyStage(r);
    }
    if (s.sim.network === 'timeout') { s.sim.network = 'ok'; emit(); throw new NetworkError('Kestrel may have received your request, but the confirmation was lost. Retrying is safe: the same request can only be created once.', 'timeout'); }
    emit(); return r;
  }

  function decide(reqId: string, decision: 'approve' | 'approve_less' | 'ask' | 'decline', opts: { comment?: string; newBundleId?: string; endDate?: string } = {}) {
    if (s.sim.approvalServiceDown) throw new NetworkError('The approval service is unavailable (simulated). Your decision was NOT saved and nothing changed. Try again when it recovers.', 'approval_down');
    const r = need(req(reqId), 'Request');
    const comment = (opts.comment || '').trim();
    if (r.type === 'takeover') return decideTakeover(reqId, decision === 'approve', comment);
    const step = stepFor(r, s.actorId);
    const can = P.canDecide(r, step, s.actorId); if (!can.ok) throw new PolicyError(can.why);
    if (r.state !== 'in_review' || !step) throw new PolicyError('This request is not waiting for a decision.');
    const role = step.role.replace('_', ' ');
    if (decision === 'decline') {
      if (comment.length < 5) throw new PolicyError('Record a rationale. The requester sees it, with what to do instead.');
      Object.assign(step, { status: 'declined', decidedBy: s.actorId, decidedAt: nowIso(), comment });
      moveReq(r, 'rejected');
      audit('rejected', r.id, `${name(s.actorId)} (${role}) rejected the request: "${comment}".`);
      const rk = r.type === 'renewal' ? key(r.keyId) : undefined;
      if (rk && rk.state === 'renewal_pending') {
        moveKey(rk, 'active');
        audit('renewal_rejected', rk.id, `Renewal of ${rk.id} rejected. Not extended: it keeps its end date (${rk.endDate}), then expiry rules apply.`);
      }
      notify([r.requesterId], `${r.id} was rejected: ${comment}`, r.id); emit(); return r;
    }
    if (decision === 'ask') {
      if (comment.length < 5) throw new PolicyError('Write the question for the requester.');
      moveReq(r, 'needs_info'); r.question = { by: s.actorId, text: comment, at: nowIso() };
      audit('clarification_requested', r.id, `${name(s.actorId)} (${role}) asked: "${comment}". Decision clock paused.`);
      notify([r.requesterId], `${r.id}: ${name(s.actorId)} asked a question`, r.id); emit(); return r;
    }
    const beforeLevel = r.level;
    const adjustRoute = () => {
      if (beforeLevel === 'high' && r.level !== 'high') {
        r.steps.filter(x => x.role === 'security' && x.stage === 2 && x.status === 'pending').forEach(x => { x.status = 'not_required'; x.comment = 'Final grant meets no High condition'; });
        audit('route_changed', r.id, 'Security step no longer required: the final grant meets no High condition. Security told for visibility.');
        notify([D.SECURITY_TEAM[0]], `${r.id} changed from High to ${r.level} (for visibility)`, r.id);
      }
      if (r.level === 'high' && !r.steps.some(x => x.role === 'security')) {
        r.steps.push({ role: 'security', assignee: P.pickSecurity(D.SECURITY_TEAM, s.people, r.requesterId, r.steps.map(x => x.assignee || '')).id, note: 'Added: the grant is High', question: 'Is the high-risk access justified?', stage: 2, status: 'pending', decidedBy: null, decidedAt: null, comment: '', assignedAt: nowIso() });
      }
    };
    const requestHadEnd = !!r.original?.endDate;
    if (decision === 'approve_less') {
      if (!P.canModifyScope(step.role)) throw new PolicyError('Only the tool admin or security can change the access granted. Managers confirm the work is real.');
      if (comment.length < 5) throw new PolicyError('Record why the access is being narrowed.');
      const nb = bundleById(opts.newBundleId); if (!nb || nb.tool !== r.tool) throw new PolicyError('Pick narrower access in the same tool.');
      // Re-classify on the new bundle first, then enforce that level's end-date maximum (High 30, Standard/Low 90).
      // The reduced grant always carries an end date, so the original "no end date" no longer applies to it.
      const cap = P.grantEndCapDays(nb, true);
      const current = r.grant?.endDate ?? null;
      const endDate = opts.endDate ?? (current && current <= P.addDays(nowIso(), cap) ? current : P.addDays(nowIso(), cap));
      const err = P.validateGrantEndDate(endDate, cap, nowIso()); if (err) throw new PolicyError(err);
      const before = clone(r.grant);
      r.grant = { bundleId: nb.id, endDate };
      r.risk = P.classify({ bundle: nb, endDate }); r.level = r.risk.level;
      audit('permission_changed', r.id, `${name(s.actorId)} narrowed the grant to "${nb.name}", ends ${endDate} (policy maximum ${cap} days for this grant): "${comment}". Central policy re-classified ${beforeLevel.toUpperCase()} → ${r.level.toUpperCase()}. Original request unchanged.`, { from: before, to: r.grant });
      adjustRoute();
    } else if (decision === 'approve' && r.type === 'new' && r.grant && (opts.endDate || !r.grant.endDate) && P.canModifyScope(step.role)) {
      // Tool admin or security sets (or shortens) the granted end date. Mandatory when the request had none.
      const b = need(bundleById(r.grant.bundleId), 'Bundle');
      const cap = P.grantEndCapDays(b, requestHadEnd);
      const err = P.validateGrantEndDate(opts.endDate, cap, nowIso()); if (err) throw new PolicyError(err);
      const before = clone(r.grant);
      r.grant = { ...r.grant, endDate: opts.endDate! };
      r.risk = P.classify({ bundle: b, endDate: r.grant.endDate }); r.level = r.risk.level;
      audit('permission_changed', r.id, `${name(s.actorId)} set the granted end date to ${r.grant.endDate} (maximum ${cap} days)${before?.endDate ? `, was ${before.endDate}` : '; the request had none'}. Central policy re-classified ${beforeLevel.toUpperCase()} → ${r.level.toUpperCase()}. The original request and its risk are kept.`, { from: before, to: r.grant });
      adjustRoute();
    }
    // Never issue without a finite end date, whoever approves last.
    const othersDone = r.steps.every(x => x === step || x.status !== 'pending');
    if (othersDone && r.type === 'new' && !r.grant?.endDate) throw new PolicyError('This grant has no end date. The tool admin or security must set a granted end date (at most 30 days) before the key can be issued.');
    Object.assign(step, { status: 'approved', decidedBy: s.actorId, decidedAt: nowIso(), comment });
    audit('approval_recorded', r.id, `${name(s.actorId)} approved as ${role}${comment ? `: "${comment}"` : ''}.`);
    if (r.steps.every(x => x.status !== 'pending')) {
      moveReq(r, 'approved'); audit('approved', r.id, `All required decisions recorded by independent approvers (${r.steps.filter(x => x.status === 'approved').map(x => name(x.decidedBy)).join(', ')}). Request approved.`);
      if (r.type === 'renewal') finishRenewal(r); else issue(r);
    } else notifyStage(r);
    emit(); return r;
  }
  function answerQuestion(reqId: string, text: string) {
    const r = need(req(reqId), 'Request');
    if (r.requesterId !== s.actorId) throw new PolicyError('Only the requester can answer.');
    if (text.trim().length < 3) throw new PolicyError('Write an answer.');
    moveReq(r, 'in_review'); r.answer = { text: text.trim(), at: nowIso() };
    r.steps.filter(x => x.status === 'pending').forEach(x => { x.assignedAt = nowIso(); });
    audit('clarification_provided', r.id, `${name(s.actorId)} answered: "${text.trim()}". Decision clock restarted.`);
    notify([r.question?.by], `${r.id}: the requester answered`, r.id); emit();
  }

  function issue(r: AccessRequest) {
    if (!r.emergency && !r.grant?.endDate) throw new PolicyError(`Refusing to issue ${r.id}: the grant has no finite end date.`);
    moveReq(r, 'issuing'); r.issuanceAttempts++;
    if (s.sim.toolDown[r.tool]) {
      moveReq(r, 'issuance_failed');
      audit('issuance_failed', r.id, `${r.tool} integration unavailable (simulated): approved but NOT issued (attempt ${r.issuanceAttempts}). Retrying is safe: one request can only create one key.`);
      notify([r.requesterId, 'ravi'], `${r.id} approved, but ${r.tool} did not issue the key yet`, r.id); return;
    }
    const b = need(bundleById(r.grant?.bundleId), 'Bundle');
    const k: ApiKey = {
      id: 'KEY-' + (++s.seq.key), tool: r.tool, name: `${b.id}-${r.ownerId}`, permissions: b.scopes, level: b.admin ? 'Admin' : b.write ? 'Write' : 'Read',
      createdBy: name(r.requesterId), creatorStatus: 'Active', team: P.person(s.people, r.ownerId)?.team ?? '', created: nowIso().slice(0, 10), lastUsed: null,
      purpose: r.purpose, dependsOn: '', flags: '', env: r.env, sheetRisk: '', criticality: r.criticality, proposedAction: '',
      sensitive: b.sensitive, orgWide: b.orgWide, admin: b.admin, write: b.write, capability: b.capability, purposeTag: r.purposeTag,
      last4: (r.id.replace(/\D/g, '') + 'q7').slice(-4), ownerId: r.ownerId, backupId: r.backupId, endDate: r.grant?.endDate ?? null,
      expiresAt: r.emergency ? new Date(s.now + P.POLICY.emergencyHours * 3600e3).toISOString() : null,
      legacy: false, state: 'active', emergency: r.emergency, seededNote: null, pendingTransfer: null, ownershipUnresolved: false, provisionalOwnerId: null,
      compromised: false, issuedFromRequest: r.id, bundleId: b.id,
    };
    s.keys.push(k); r.keyId = k.id; moveReq(r, 'issued');
    audit('issued', r.id, `${k.id} issued in ${r.tool} (simulated: no real credential was created). Only the last 4 characters are ever displayed.`, { keyId: k.id });
    audit('key_registered', k.id, `Registered ${k.id}: owner ${name(k.ownerId)}, backup ${name(k.backupId)}, ${k.emergency ? 'expires 24 hours after issue' : 'ends ' + k.endDate}.`);
    notify([r.requesterId, r.ownerId], `${k.id} is ready (${r.tool})`, r.id);
    if (r.replacesKeyId) audit('replacement_planned', r.replacesKeyId, `${k.id} replaces ${r.replacesKeyId}. Retire ${r.replacesKeyId} once ${k.id} works.`);
  }
  function retryIssuance(reqId: string) {
    const r = need(req(reqId), 'Request');
    if (r.state !== 'issuance_failed') throw new PolicyError('Nothing to retry.');
    audit('issuance_retry', r.id, `Retrying issuance for ${r.id} (attempt ${r.issuanceAttempts + 1}).`);
    issue(r); emit(); return r;
  }

  // ---------- duplicate path ----------
  function requestTakeover(o: { keyId: string; backupId: string | null; reason: string; clientId: string }) {
    const prior = req(s.clientIds[o.clientId]); if (prior) return prior;
    const k = need(key(o.keyId), 'Key');
    const bErr = P.validateBackup(s.people, s.actorId, o.backupId); if (bErr) throw new PolicyError(bErr);
    const pErr = P.checkPurpose(o.reason, D.SECRET_PATTERN).find(x => x.level === 'error'); if (pErr) throw new PolicyError(pErr.text);
    const a = P.pickToolAdmin(D.TOOLS, s.people, k.tool, s.actorId);
    const assignee = a.id ?? P.pickSecurity(D.SECURITY_TEAM, s.people, s.actorId).id;
    const r: AccessRequest = {
      id: 'REQ-' + (++s.seq.req), clientId: o.clientId, type: 'takeover', requesterId: s.actorId, ownerId: s.actorId, backupId: o.backupId, tool: k.tool, env: k.env,
      purpose: o.reason.trim(), purposeTag: k.purposeTag, criticality: k.criticality === 'Critical' ? 'Critical' : 'Normal', keyId: k.id, original: null, originalRisk: null, grant: null,
      risk: { level: 'standard', reasons: [{ code: 'takeover', text: 'Ownership change of an existing key' }], ignoredLabel: null }, level: 'standard', createdAt: nowIso(), state: 'takeover_pending',
      steps: [{ role: a.id ? 'tool_admin' : 'security', assignee, note: a.note, question: 'Confirm the new owner of this existing key', stage: 1, status: 'pending', decidedBy: null, decidedAt: null, comment: '', assignedAt: nowIso() }],
      duplicateOverride: null, emergency: false, issuanceAttempts: 0, replacesKeyId: null,
    };
    s.requests.push(r); s.clientIds[o.clientId] = r.id;
    audit('takeover_requested', r.id, `${name(s.actorId)} asked to take over ${k.id} instead of creating a duplicate. No new key will be issued.`, { keyId: k.id });
    audit('duplicate_avoided', k.id, `Duplicate avoided: ${name(s.actorId)} chose to reuse ${k.id} (${r.id}).`);
    notify([assignee], `Confirm ownership: ${name(s.actorId)} wants to take over ${k.id}`, r.id);
    emit(); return r;
  }
  function decideTakeover(reqId: string, approve: boolean, comment = '') {
    const r = need(req(reqId), 'Request'); const st = r.steps[0];
    const can = P.canDecide(r, st, s.actorId); if (!can.ok) throw new PolicyError(can.why);
    if (r.state !== 'takeover_pending') throw new PolicyError('This takeover is not waiting for a decision.');
    const k = need(key(r.keyId), 'Key');
    if (!approve) {
      if (comment.length < 5) throw new PolicyError('Record a rationale.');
      Object.assign(st, { status: 'declined', decidedBy: s.actorId, decidedAt: nowIso(), comment }); moveReq(r, 'rejected');
      audit('rejected', r.id, `${name(s.actorId)} rejected the takeover of ${k.id}: "${comment}".`); notify([r.requesterId], `${r.id} rejected`, r.id); emit(); return r;
    }
    Object.assign(st, { status: 'approved', decidedBy: s.actorId, decidedAt: nowIso(), comment });
    const prev = k.ownerId;
    k.ownerId = r.requesterId; k.backupId = r.backupId; k.ownershipUnresolved = false; k.provisionalOwnerId = null;
    moveReq(r, 'takeover_done');
    audit('ownership_transferred', k.id, `Ownership of ${k.id} confirmed by ${name(s.actorId)}: ${prev ? name(prev) : 'no owner'} → ${name(k.ownerId)}; backup ${name(k.backupId)}.${comment ? ` "${comment}"` : ''}`, { from: prev, to: k.ownerId });
    s.findings.filter(f => f.keyId === k.id && f.status === 'open').forEach(f => { f.status = 'resolved'; });
    notify([r.requesterId, r.backupId], `You now own ${k.id}`, r.id); emit(); return r;
  }

  // ---------- emergency ----------
  function submitEmergency(o: { incidentId: string; justification: string; bundleId: string; clientId: string; backupId: string | null }) {
    const prior = req(s.clientIds[o.clientId]); if (prior) return prior;
    if (s.sim.network === 'lost') { s.sim.network = 'ok'; throw new NetworkError('The connection dropped before your request reached Kestrel. Nothing was saved. Retry when ready.', 'lost'); }
    const inc = D.PRODUCTION_INCIDENTS.find(i => i.id === (o.incidentId || '').trim().toUpperCase());
    if (!inc) throw new PolicyError('Enter an incident reference that exists in the incident tool (for example INC-4471).');
    if (inc.status !== 'open') throw new PolicyError(`${inc.id} is ${inc.status}. Emergency access needs an open incident.`);
    if (!o.justification || o.justification.trim().length < 15) throw new PolicyError('Say what is broken and what the key will fix (at least 15 characters).');
    if (D.SECRET_PATTERN.test(o.justification)) throw new PolicyError('This looks like a secret. Never paste credentials into a request.');
    const b = bundleById(o.bundleId); if (!b || !b.emergencyEligible) throw new PolicyError('Emergency access is limited to predefined emergency bundles.');
    const bErr = P.validateBackup(s.people, s.actorId, o.backupId); if (bErr) throw new PolicyError(bErr);
    const oc = P.onCallFor(D.ON_CALL, s.people, s.actorId);
    const r: AccessRequest = {
      id: 'REQ-' + (++s.seq.req), clientId: o.clientId, type: 'emergency', requesterId: s.actorId, ownerId: s.actorId, backupId: o.backupId, tool: b.tool, env: 'prod',
      purpose: o.justification.trim(), purposeTag: null, criticality: 'Critical', incidentId: inc.id, severity: inc.severity,
      original: { bundleId: b.id, endDate: null }, originalRisk: null, grant: { bundleId: b.id, endDate: null },
      risk: { level: 'emergency', reasons: [{ code: 'incident', text: `Open incident ${inc.id} (${inc.severity})` }], ignoredLabel: null }, level: 'emergency',
      createdAt: nowIso(), state: 'emergency_pending', steps: [], oncallId: oc.id, oncallNote: oc.note, emergency: true, breakGlass: false,
      issuanceAttempts: 0, keyId: null, duplicateOverride: null, replacesKeyId: null,
    };
    s.requests.push(r); s.clientIds[o.clientId] = r.id;
    audit('emergency_requested', r.id, `${name(s.actorId)} requested emergency ${b.tool} access for ${inc.id} (${inc.severity}). On-call lead ${name(oc.id)} asked to approve.${oc.note ? ' ' + oc.note + '.' : ''}`, { incident: inc.id });
    notify([oc.id], `URGENT ${inc.id}: approve emergency ${b.tool} access for ${name(s.actorId)}`, r.id);
    notify([...D.SECURITY_TEAM], `Emergency access requested for ${inc.id} by ${name(s.actorId)}`, r.id);
    emit(); return r;
  }
  function oncallApprove(reqId: string) {
    if (s.sim.approvalServiceDown) throw new NetworkError('The approval service is unavailable (simulated). Nothing was saved. The requester can open restricted break-glass now.', 'approval_down');
    const r = need(req(reqId), 'Request');
    if (s.actorId === r.requesterId) throw new PolicyError("You can't approve your own emergency request.");
    if (s.actorId !== r.oncallId) throw new PolicyError('Only the assigned on-call lead can approve this.');
    if (!['emergency_pending', 'break_glass_available'].includes(r.state)) throw new PolicyError('Nothing to approve.');
    r.approvedBy = s.actorId;
    audit('emergency_approved', r.id, `On-call lead ${name(s.actorId)} approved in one tap for ${r.incidentId}.`);
    issueEmergency(r); return r;
  }
  function breakGlass(reqId: string) {
    const r = need(req(reqId), 'Request');
    if (s.actorId !== r.requesterId) throw new PolicyError('Only the requester can use break-glass.');
    if (r.state !== 'break_glass_available') throw new PolicyError(`Break-glass opens only after the on-call lead has not answered for ${P.POLICY.breakGlassAfterMin} minutes, or when the approval service is down.`);
    r.breakGlass = true;
    audit('emergency_override', r.id, `BREAK-GLASS used by ${name(s.actorId)} for ${r.incidentId}: restricted emergency bundle only, 24-hour expiry, security paged, independent review mandatory.`);
    notify([...D.SECURITY_TEAM], `PAGE: break-glass used by ${name(s.actorId)} for ${r.incidentId}`, r.id);
    issueEmergency(r); return r;
  }
  function openBreakGlassNow(reqId: string) {
    const r = need(req(reqId), 'Request');
    if (!s.sim.approvalServiceDown) throw new PolicyError('Break-glass opens early only when the approval service is down.');
    if (r.state === 'emergency_pending') { moveReq(r, 'break_glass_available'); audit('break_glass_available', r.id, 'Approval service unavailable: restricted break-glass opened early.'); emit(); }
  }
  function issueEmergency(r: AccessRequest) {
    issue(r);
    if (r.state !== 'issued') { emit(); return; }
    const k = need(key(r.keyId), 'Key');
    const fu = submitRequest({ clientId: 'followup-' + r.id, requesterId: r.requesterId, ownerId: r.ownerId, backupId: r.backupId, bundleId: need(r.grant, 'Grant').bundleId, env: 'prod', criticality: 'Critical',
      endDate: P.defaultEndDate('standard', nowIso()), purpose: `Permanent replacement for emergency key ${k.id} (${r.incidentId}). ${r.purpose}`, replacesKeyId: k.id });
    r.followUpId = fu.id;
    const rev: Review = { id: 'REV-' + (++s.seq.rev), kind: r.breakGlass ? 'break-glass' : 'emergency access', reqId: r.id, keyId: k.id, incidentId: r.incidentId, due: new Date(s.now + 2 * 864e5).toISOString(), status: 'open', reviewerRule: 'Security, independent of the requester and approver', notes: '' };
    s.reviews.push(rev);
    audit('review_required', r.id, `Mandatory review ${rev.id} created (due in 2 days), to be completed by security independently of the requester and approver. Permanent request ${fu.id} filed automatically.`);
    notify([...D.SECURITY_TEAM], `${k.id} emergency key issued for ${r.incidentId}; review ${rev.id} due`, r.id);
    emit();
  }
  function completeReview(revId: string, notes: string, outcome = 'Reviewed') {
    const rev = need(s.reviews.find(x => x.id === revId), 'Review');
    const r = rev.reqId ? req(rev.reqId) : undefined;
    const inc = rev.incidentId ? s.incidents.find(i => i.id === rev.incidentId) : undefined;
    if (!isSecurity(s.actorId)) throw new PolicyError('Reviews are completed by security.');
    if (r && (s.actorId === r.requesterId || s.actorId === r.approvedBy)) throw new PolicyError('The reviewer must be independent of the requester and the approver.');
    if (inc?.decision && inc.decision.by === s.actorId) throw new PolicyError('The post-incident review must be done by someone other than the person who authorized containment.');
    if (!notes || notes.trim().length < 10) throw new PolicyError('Write what happened and what follows (at least 10 characters).');
    Object.assign(rev, { status: 'done', notes: notes.trim(), outcome, by: s.actorId, at: nowIso() });
    audit('review_completed', rev.reqId || rev.keyId, `${rev.id} (${rev.kind}) completed by ${name(s.actorId)}: "${notes.trim()}".`);
    if (inc && key(inc.keyId)?.state === 'revoked_verified') { inc.status = 'closed'; audit('incident_closed', inc.keyId, `${inc.id} closed: revocation verified and independent review complete.`); }
    emit();
  }
  function requestExtension(keyId: string, reason: string) {
    const k = need(key(keyId), 'Key');
    if (!k.emergency) throw new PolicyError('Only emergency keys use extensions.');
    if (k.ownerId !== s.actorId) throw new PolicyError('Only the owner can ask for an extension.');
    if (!reason || reason.trim().length < 10) throw new PolicyError('Explain why the permanent key is not ready.');
    const a = P.pickToolAdmin(D.TOOLS, s.people, k.tool, s.actorId);
    k.extensionRequest = { by: s.actorId, reason: reason.trim(), at: nowIso(), status: 'pending', approverId: a.id };
    audit('extension_requested', k.id, `${name(s.actorId)} asked to extend emergency key ${k.id} by 24 hours: "${reason.trim()}". ${name(a.id)} decides. Nothing extends automatically.`);
    notify([a.id], `Extension requested for emergency key ${k.id}`, k.id); emit();
  }
  function decideExtension(keyId: string, approve: boolean) {
    const k = need(key(keyId), 'Key'); const x = k.extensionRequest;
    if (!x || x.status !== 'pending') throw new PolicyError('No extension is waiting.');
    if (s.actorId !== x.approverId || s.actorId === x.by) throw new PolicyError('Only the assigned tool admin can decide, never the person who asked.');
    x.status = approve ? 'approved' : 'declined';
    if (approve && k.expiresAt) k.expiresAt = new Date(new Date(k.expiresAt).getTime() + 24 * 3600e3).toISOString();
    audit(approve ? 'extension_approved' : 'extension_declined', k.id, `${name(s.actorId)} ${x.status} a 24-hour extension of ${k.id}.`); emit();
  }

  // ---------- renewal ----------
  function requestRenewal(keyId: string) {
    const k = need(key(keyId), 'Key');
    if (k.ownerId !== s.actorId && k.backupId !== s.actorId) throw new PolicyError('Only the owner or backup can request renewal.');
    if (k.emergency) throw new PolicyError('Emergency keys are not renewed. The permanent request replaces them.');
    if (!['active', 'renewal_overdue'].includes(k.state)) throw new PolicyError("This key can't be renewed in its current state.");
    const a = P.pickToolAdmin(D.TOOLS, s.people, k.tool, s.actorId);
    const level = P.classify({ bundle: k, endDate: '2099-01-01' }).level as Level;
    const assignee = a.id ?? P.pickSecurity(D.SECURITY_TEAM, s.people, s.actorId).id;
    const r: AccessRequest = {
      id: 'REQ-' + (++s.seq.req), clientId: `renew-${k.id}-${s.now}`, type: 'renewal', requesterId: s.actorId, ownerId: k.ownerId ?? s.actorId, backupId: k.backupId, tool: k.tool, env: k.env,
      purpose: `Renew ${k.id}: ${k.purpose}`, purposeTag: k.purposeTag, criticality: k.criticality === 'Critical' ? 'Critical' : 'Normal', keyId: k.id, original: null, originalRisk: null, grant: null,
      risk: { level, reasons: [{ code: 'renewal', text: 'Renewal of an existing key with the same access' }], ignoredLabel: null }, level, createdAt: nowIso(), state: 'in_review',
      steps: [{ role: a.id ? 'tool_admin' : 'security', assignee, note: a.note, question: 'Is this key still needed with the same access?', stage: 1, status: 'pending', decidedBy: null, decidedAt: null, comment: '', assignedAt: nowIso() }],
      duplicateOverride: null, emergency: false, issuanceAttempts: 0, replacesKeyId: null,
    };
    s.requests.push(r); moveKey(k, 'renewal_pending');
    audit('renewal_requested', k.id, `${name(s.actorId)} requested renewal of ${k.id} (${r.id}); ${name(assignee)} decides${a.note ? ' — ' + a.note : ''}. If the end date passes while pending, the key stays on for up to ${P.POLICY.renewalGraceDays} days.`);
    notify([assignee], `Renewal decision needed: ${k.id}`, r.id); emit(); return r;
  }
  function finishRenewal(r: AccessRequest) {
    const k = need(key(r.keyId), 'Key'); const from = k.endDate;
    const base = Math.max(s.now, new Date(k.endDate || nowIso()).getTime());
    k.endDate = P.defaultEndDate(r.level === 'high' ? 'high' : 'standard', base);
    moveKey(k, 'active'); moveReq(r, 'issuing'); moveReq(r, 'issued');
    audit('renewed', k.id, `${k.id} renewed: end date ${from} → ${k.endDate}. No new credential was issued (simulated).`);
    notify([k.ownerId, k.backupId], `${k.id} renewed until ${k.endDate}`, r.id);
  }

  // ---------- ownership ----------
  function setBackup(keyId: string, backupId: string) {
    const k = need(key(keyId), 'Key');
    if (k.ownerId !== s.actorId) throw new PolicyError('Only the owner can name the backup.');
    const e = P.validateBackup(s.people, k.ownerId, backupId); if (e) throw new PolicyError(e);
    const prev = k.backupId; k.backupId = backupId;
    audit('backup_changed', k.id, `${name(s.actorId)} set the backup of ${k.id}: ${prev ? name(prev) : 'none'} → ${name(backupId)}.`); notify([backupId], `You are now the backup owner of ${k.id}`, k.id); emit();
  }
  function proposeTransfer(keyId: string, toId: string) {
    const k = need(key(keyId), 'Key'); const isAdmin = adminTools(s.actorId).includes(k.tool);
    if (k.ownerId !== s.actorId && !isAdmin && !(k.dormant?.stage === 'admin_review' && k.dormant.routedTo.includes(s.actorId))) throw new PolicyError('Only the owner, the tool admin or the responsible manager can start a transfer.');
    if (!P.isActive(s.people, toId)) throw new PolicyError('The new owner must currently work at Kestrel.');
    if (toId === k.ownerId) throw new PolicyError('That person already owns this key.');
    if (k.pendingTransfer) throw new PolicyError('A transfer is already waiting.');
    k.pendingTransfer = { from: k.ownerId, to: toId, by: s.actorId, at: nowIso(), needsAdmin: (k.admin || k.sensitive || k.orgWide) && !isAdmin };
    audit('transfer_proposed', k.id, `${name(s.actorId)} proposed transferring ${k.id} to ${name(toId)}. Waiting for ${name(toId)} to accept${k.pendingTransfer.needsAdmin ? ' and the tool admin to confirm (high-risk key)' : ''}.`);
    notify([toId], `Accept ownership of ${k.id}?`, k.id); emit();
  }
  function completeTransfer(k: ApiKey) {
    const t = need(k.pendingTransfer ?? undefined, 'Transfer'); const prev = k.ownerId;
    k.ownerId = t.to; if (k.backupId === t.to) k.backupId = prev && P.isActive(s.people, prev) ? prev : null;
    k.pendingTransfer = null; k.ownershipUnresolved = false; k.provisionalOwnerId = null;
    audit('ownership_transferred', k.id, `Ownership of ${k.id}: ${prev ? name(prev) : 'no owner'} → ${name(k.ownerId)} (accepted by the new owner).`, { from: prev, to: k.ownerId }); emit();
  }
  function acceptTransfer(keyId: string) {
    const k = need(key(keyId), 'Key'); const t = k.pendingTransfer;
    if (!t) throw new PolicyError('No transfer is waiting.');
    if (t.to !== s.actorId) throw new PolicyError('Only the proposed new owner can accept.');
    if (t.needsAdmin && !t.adminConfirmed) { t.accepted = true; audit('transfer_accepted', k.id, `${name(s.actorId)} accepted ${k.id}; waiting for the tool admin to confirm (high-risk key).`); emit(); return; }
    completeTransfer(k);
  }
  function confirmTransferAsAdmin(keyId: string) {
    const k = need(key(keyId), 'Key'); const t = k.pendingTransfer;
    if (!t || !adminTools(s.actorId).includes(k.tool) || s.actorId === t.to) throw new PolicyError('Only an independent tool admin can confirm.');
    t.adminConfirmed = true;
    if (t.accepted) completeTransfer(k); else { audit('transfer_confirmed', k.id, `${name(s.actorId)} (tool admin) confirmed; waiting for ${name(t.to)} to accept.`); emit(); }
  }
  function personLeaves(personId: string) {
    const p = P.person(s.people, personId); if (!p || p.status !== 'active') throw new PolicyError('That person is not an active employee.');
    p.status = 'left';
    audit('leaver', personId, `HR leaver signal (simulated): ${p.name} has left Kestrel.`);
    for (const k of s.keys.filter(x => x.state !== 'revoked_verified')) {
      if (k.ownerId === personId) {
        if (k.backupId && P.isActive(s.people, k.backupId)) {
          const b = k.backupId; k.ownerId = b; k.backupId = null;
          audit('ownership_transferred', k.id, `${p.name} left: backup ${name(b)} became owner of ${k.id}. A new backup is now needed.`, { from: personId, to: b });
          notify([b], `You now own ${k.id} because ${p.name} left. Name a new backup.`, k.id);
        } else {
          k.ownerId = null; k.ownershipUnresolved = true; k.provisionalOwnerId = p.managerId;
          audit('ownership_unresolved', k.id, `${p.name} left and ${k.id} had no backup: ownership unresolved. Held provisionally by ${name(p.managerId)}; in the tool admin's queue. The key stays on.`);
          finding({ queue: k.legacy ? 'legacy' : 'bypass', wave: null, keyId: k.id, finding: 'Owner left with no backup', accountableId: toolAdmins(k.tool)[0] ?? 'ravi', action: 'Confirm a new owner. Do not disable while unresolved.', status: 'open', due: P.addDays(s.now, P.POLICY.findingDueDays) });
          notify([p.managerId], `${k.id} needs a new owner (${p.name} left)`, k.id);
        }
      } else if (k.backupId === personId) {
        k.backupId = null;
        audit('backup_left', k.id, `Backup ${p.name} left: ${k.id} has no backup. ${name(k.ownerId)} asked to name one.`); notify([k.ownerId], `Name a new backup for ${k.id}`, k.id);
      }
    }
    for (const k of s.keys.filter(x => x.state === 'dormant_owner_check' && x.dormant?.ownerId === personId)) {
      if (k.ownerId && P.isActive(s.people, k.ownerId)) {
        k.dormant!.ownerId = k.ownerId; k.dormant!.routedTo = [k.ownerId];
        audit('dormant_owner_asked', k.id, `${p.name} left before answering "Still needed?" for ${k.id}; the new owner ${name(k.ownerId)} is asked instead (same deadline).`);
        notify([k.ownerId], `Still needed? ${k.id} is now yours and has been unused for over ${P.POLICY.dormantDays} days`, k.id);
      } else {
        const admin = toolAdmins(k.tool)[0] ?? 'ravi'; const mgr = p.managerId ?? 'sam';
        Object.assign(k.dormant!, { stage: 'admin_review', ownerAnswer: 'no_valid_owner', routedTo: [admin, mgr] });
        moveKey(k, 'dormant_review');
        audit('dormant_routed_no_owner', k.id, `${p.name} left before answering "Still needed?" and ${k.id} has no backup: routed directly to ${name(admin)} (tool admin) and ${name(mgr)} (responsible manager). The key stays on.`);
        notify([admin, mgr], `Dormant key with no owner: decide on ${k.id}`, k.id);
      }
    }
    for (const f of s.findings) if (f.accountableId === personId && f.status === 'open') {
      const k = key(f.keyId); const next = (k ? toolAdmins(k.tool) : []).find(a => a !== personId && P.isActive(s.people, a)) ?? 'ravi';
      f.accountableId = next; audit('finding_reassigned', f.keyId, `${f.id}: ${p.name} left, so ${name(next)} is now accountable.`);
    }
    for (const r of s.requests) for (const st of r.steps) if (st.assignee === personId && st.status === 'pending') reassign(r, st, `${p.name} left`);
    emit();
  }

  // ---------- dormant review & revocation ----------
  /** Who answers for a key with no valid owner: the departed owner's manager, else the creator's manager, else the CTO. */
  function responsibleManager(k: ApiKey): string {
    const owner = P.person(s.people, k.ownerId ?? k.dormant?.ownerId);
    if (owner?.managerId) return owner.managerId;
    const creator = s.people.find(p => p.name === k.createdBy);
    return creator?.managerId ?? 'sam';
  }
  /** 90 days unused: ask the owner "Still needed?" (14 days to answer). No valid owner: straight to the tool admin and responsible manager. Never switched off. */
  function flagDormant(k: ApiKey) {
    const at = nowIso(); const admin = toolAdmins(k.tool)[0] ?? 'ravi';
    k.dormantSince = at.slice(0, 10);
    if (k.ownerId && P.isActive(s.people, k.ownerId)) {
      const due = new Date(s.now + P.POLICY.dormantOwnerResponseDays * 864e5).toISOString();
      k.dormant = { flaggedAt: at, lastUsed: k.lastUsed, stage: 'owner_check', ownerId: k.ownerId, ownerAskedAt: at, ownerDueAt: due, routedTo: [k.ownerId] };
      moveKey(k, 'dormant_owner_check');
      audit('dormant_owner_asked', k.id, `${k.id} unused since ${k.lastUsed ?? 'never'} (over ${P.POLICY.dormantDays} days). Owner ${name(k.ownerId)} asked "Still needed?" and has ${P.POLICY.dormantOwnerResponseDays} days to answer (by ${at.slice(0, 10) === due.slice(0, 10) ? due : due.slice(0, 10)}). The key stays on.`, { dueAt: due });
      notify([k.ownerId, k.backupId], `Still needed? ${k.id} (${k.tool}) has not been used since ${k.lastUsed ?? 'it was created'}`, k.id);
    } else {
      const mgr = responsibleManager(k);
      k.dormant = { flaggedAt: at, lastUsed: k.lastUsed, stage: 'admin_review', ownerId: k.ownerId, ownerAnswer: 'no_valid_owner', routedTo: [...new Set([admin, mgr])] };
      moveKey(k, 'dormant_review');
      audit('dormant_routed_no_owner', k.id, `${k.id} unused since ${k.lastUsed ?? 'never'} (over ${P.POLICY.dormantDays} days) and has no valid owner (${k.ownerId ? `${name(k.ownerId)} has left` : 'none recorded'}). Routed directly to ${name(admin)} (tool admin) for an explicit keep-or-revoke decision and to ${name(mgr)} (responsible manager). The key stays on.`, { routedTo: [admin, mgr] });
      notify([admin, mgr], `Dormant key with no owner: decide on ${k.id} (${k.tool})`, k.id);
    }
  }
  function escalateDormantToAdmin(k: ApiKey, why: 'not_needed' | 'no_response', note = '') {
    const d = need(k.dormant, 'Dormant case'); const admin = toolAdmins(k.tool)[0] ?? 'ravi';
    d.stage = 'admin_review'; d.ownerAnswer = why; d.answeredAt = nowIso(); if (note) d.ownerNote = note; d.routedTo = [...new Set([...d.routedTo, admin])];
    moveKey(k, 'dormant_review');
    if (why === 'not_needed') {
      audit('dormant_owner_released', k.id, `${name(s.actorId)} (owner) says ${k.id} is no longer needed${note ? `: "${note}"` : ''}. Routed to ${name(admin)} (tool admin) for a dependency assessment before any revocation. The key stays on until then.`);
      notify([admin], `Dependency assessment needed: owner no longer needs ${k.id}`, k.id);
    } else {
      audit('dormant_owner_no_response', k.id, `${name(d.ownerId)} did not answer "Still needed?" within ${P.POLICY.dormantOwnerResponseDays} days. Escalated to ${name(admin)} (tool admin) for an explicit keep-or-revoke decision. Not switched off.`);
      notify([admin, d.ownerId], `No answer from the owner: decide on dormant ${k.id}`, k.id);
    }
  }
  function confirmDormantNeeded(keyId: string, justification: string) {
    const k = need(key(keyId), 'Key');
    if (k.state !== 'dormant_owner_check' || !k.dormant) throw new PolicyError('This key is not waiting for its owner to confirm.');
    if (k.ownerId !== s.actorId) throw new PolicyError('Only the recorded owner can confirm the key is still needed.');
    const j = (justification || '').trim();
    if (j.length < 15) throw new PolicyError('Say what still uses this key and why (at least 15 characters).');
    if (D.SECRET_PATTERN.test(j)) throw new PolicyError('This looks like a secret. Never paste credentials.');
    Object.assign(k.dormant, { stage: 'closed', ownerAnswer: 'still_needed', ownerNote: j, answeredAt: nowIso(), outcome: 'kept_by_owner' });
    moveKey(k, 'active'); k.dormantSince = undefined;
    audit('dormant_attested', k.id, `${name(s.actorId)} (owner) attested that ${k.id} is still needed: "${j}". Attestation recorded; key back to Active. It is checked again if unused for another ${P.POLICY.dormantDays} days.`, { justification: j });
    emit();
  }
  function releaseDormant(keyId: string, note = '') {
    const k = need(key(keyId), 'Key');
    if (k.state !== 'dormant_owner_check' || !k.dormant) throw new PolicyError('This key is not waiting for its owner to answer.');
    if (k.ownerId !== s.actorId) throw new PolicyError('Only the recorded owner can answer.');
    escalateDormantToAdmin(k, 'not_needed', note.trim()); emit();
  }
  function keepDormant(keyId: string, reason: string) {
    const k = need(key(keyId), 'Key');
    if (!adminTools(s.actorId).includes(k.tool) && !isSecurity(s.actorId)) throw new PolicyError('Dormant keys are reviewed by their tool admin.');
    if (k.state === 'dormant_owner_check') throw new PolicyError('The owner has been asked "Still needed?" and has 14 days to answer. The tool admin decides after that, or as soon as the owner releases it.');
    if (k.ownerId === s.actorId) throw new PolicyError("You own this key, so keeping it needs an independent decision: another tool admin or security decides. You can still retire it.");
    if (k.state !== 'dormant_review') throw new PolicyError('This key is not in dormant review.');
    if (reason.trim().length < 10) throw new PolicyError('Record why the key is still needed (for example, a quarterly job).');
    if (k.dormant) Object.assign(k.dormant, { stage: 'closed', outcome: 'kept_by_admin' });
    moveKey(k, 'active'); k.dormantSince = undefined;
    audit('dormant_kept', k.id, `${name(s.actorId)} (${isSecurity(s.actorId) ? 'security' : 'tool admin'}) kept ${k.id} after dormant review: "${reason.trim()}".`); emit();
  }
  function planRevocation(keyId: string, o: { checkedUsage: boolean; acknowledged: boolean; note?: string }) {
    const k = need(key(keyId), 'Key'); const isAdmin = adminTools(s.actorId).includes(k.tool);
    if (k.ownerId !== s.actorId && !isAdmin) throw new PolicyError('Only the owner or the tool admin can plan a revocation.');
    if (k.state === 'dormant_review' && !isAdmin) throw new PolicyError('Dormant keys are decided by the tool admin.');
    if (k.state === 'dormant_owner_check') throw new PolicyError('Waiting for the owner to answer "Still needed?". If it is not needed, the owner releases it and the tool admin assesses dependencies.');
    if (!o.checkedUsage) throw new PolicyError('Dependency assessment required: confirm you checked recent usage and what calls this key.');
    if (k.dependsOn && !o.acknowledged) throw new PolicyError(`Something depends on this key (${k.dependsOn}). Confirm a replacement exists or the impact is accepted.`);
    if (k.dependsOn && !isAdmin) throw new PolicyError('A key with production dependencies is retired only by its tool admin.');
    const wasExpired = k.state === 'expired';
    if (k.dormant && k.state === 'dormant_review') Object.assign(k.dormant, { stage: 'closed', outcome: 'revocation' });
    moveKey(k, 'revocation_pending');
    k.revocation = { kind: wasExpired ? 'expiry' : k.dormantSince ? 'dormant' : 'planned', by: s.actorId, at: nowIso(), note: o.note || '', attempts: 0 };
    audit('revocation_decided', k.id, `Revocation of ${k.id} decided by ${name(s.actorId)}. Dependency assessment: usage checked${k.dependsOn ? `; dependency "${k.dependsOn}" acknowledged` : '; none recorded'}.${o.note ? ' ' + o.note : ''}`); emit();
  }
  function runRevocation(keyId: string) {
    const k = need(key(keyId), 'Key'); const isAdmin = adminTools(s.actorId).includes(k.tool);
    if (!isAdmin && !isSecurity(s.actorId) && !isIncidentCommander(s.actorId)) throw new PolicyError('The tool admin, security or the incident commander runs the revocation.');
    if (!['revocation_pending', 'containment', 'revocation_failed'].includes(k.state)) throw new PolicyError('No revocation is pending for this key.');
    k.revocation = k.revocation ?? { kind: 'planned', by: s.actorId, at: nowIso(), attempts: 0 }; k.revocation.attempts++;
    const inc = k.incidentId ? s.incidents.find(i => i.id === k.incidentId) : undefined;
    if (s.sim.toolDown[k.tool]) {
      moveKey(k, 'revocation_failed'); if (inc) inc.revocationStatus = 'failed';
      audit('revocation_failed', k.id, `Revocation attempt ${k.revocation.attempts} of ${k.id} failed: ${k.tool} integration unavailable (simulated). The key MAY STILL WORK.`);
      notify([...D.SECURITY_TEAM, ...toolAdmins(k.tool)], `Revocation of ${k.id} FAILED: key may still work`, k.id); emit(); return;
    }
    moveKey(k, 'revocation_sent'); if (inc) inc.revocationStatus = 'sent';
    audit('revocation_sent', k.id, `Revocation of ${k.id} sent to ${k.tool} (simulated; no real system changed). Not counted as off until verified.`); emit();
  }
  function verifyRevocation(keyId: string) {
    const k = need(key(keyId), 'Key'); const isAdmin = adminTools(s.actorId).includes(k.tool);
    if (!isAdmin && !isSecurity(s.actorId) && !isIncidentCommander(s.actorId)) throw new PolicyError('The tool admin, security or the incident commander verifies the revocation.');
    if (k.state !== 'revocation_sent') throw new PolicyError('Send the revocation before verifying it.');
    const inc = k.incidentId ? s.incidents.find(i => i.id === k.incidentId) : undefined;
    if (s.sim.revocationFail) {
      moveKey(k, 'revocation_failed'); if (inc) inc.revocationStatus = 'failed';
      audit('revocation_failed', k.id, `Verification of ${k.id} FAILED: the key still authenticates in ${k.tool} (simulated). Treat it as live.`);
      notify([...D.SECURITY_TEAM, ...toolAdmins(k.tool)], `Revocation of ${k.id} not verified: key still works`, k.id); emit(); return;
    }
    moveKey(k, 'revoked_verified'); k.revokedAt = nowIso(); if (inc) inc.revocationStatus = 'verified';
    audit('revoked_verified', k.id, `${k.id} revoked and verified: ${k.tool} confirms the key no longer authenticates (simulated check).`);
    if (inc && inc.reviewId && s.reviews.find(r => r.id === inc.reviewId)?.status === 'done') { inc.status = 'closed'; audit('incident_closed', k.id, `${inc.id} closed.`); }
    emit();
  }
  function retryRevocation(keyId: string) {
    const k = need(key(keyId), 'Key'); if (k.state !== 'revocation_failed') throw new PolicyError('Nothing to retry.');
    audit('revocation_retry', k.id, `Retrying revocation of ${k.id}.`); runRevocation(keyId);
  }

  // ---------- compromised keys ----------
  function reportCompromise(keyId: string, o: { source: string; severity: string; reference?: string }) {
    const k = need(key(keyId), 'Key');
    if (k.state === 'revoked_verified') throw new PolicyError('This key is already revoked and verified.');
    if (k.compromised) throw new PolicyError(`${k.id} already has an open incident.`);
    if (!o.source || o.source.trim().length < 5) throw new PolicyError('Say where or how the key was exposed.');
    if (D.SECRET_PATTERN.test(o.source)) throw new PolicyError('Do not paste the secret itself. Describe where it was found.');
    const deps = [k.dependsOn, ...(k.flags ? [] : [])].filter(Boolean).flatMap(d => d.split(/;|,/)).map(x => x.trim()).filter(Boolean);
    const inc: SecurityIncident = {
      id: 'SEC-' + (++s.seq.inc), reference: (o.reference || '').trim() || 'SEC-' + s.seq.inc, keyId: k.id, source: o.source.trim(), severity: o.severity, reportedBy: s.actorId, at: nowIso(), status: 'open',
      decision: null, revocationStatus: 'not started', impacts: (deps.length ? deps : ['No dependency recorded: confirm with usage logs']).map(n => ({ name: n, status: 'impact unknown' })), reviewId: null,
    };
    s.incidents.push(inc); k.compromised = true; k.incidentId = inc.id;
    audit('incident_reported', k.id, `${name(s.actorId)} reported ${k.id} as compromised (${o.severity}, ref ${inc.reference}): "${inc.source}". Incident ${inc.id} opened.`);
    notify([...D.SECURITY_TEAM, k.ownerId, k.backupId, ...toolAdmins(k.tool)], `${o.severity}: ${k.id} reported compromised (${inc.id})`, inc.id); emit(); return inc;
  }
  function authorizeContainment(incId: string, rationale: string, acknowledgedDependencies: boolean) {
    const inc = need(s.incidents.find(i => i.id === incId), 'Incident'); const k = need(key(inc.keyId), 'Key');
    if (!isIncidentCommander(s.actorId)) throw new PolicyError('Only security or an authorized incident commander can authorize emergency revocation.');
    if (inc.decision) throw new PolicyError('Containment is already authorized.');
    if (!rationale || rationale.trim().length < 15) throw new PolicyError('Record the decision rationale (at least 15 characters).');
    const deps = inc.impacts.map(x => x.name);
    if (k.dependsOn && !acknowledgedDependencies) throw new PolicyError('Review and acknowledge the affected dependencies first. They inform the decision; they cannot veto it.');
    inc.decision = { by: s.actorId, at: nowIso(), rationale: rationale.trim(), dependencies: deps, dependencyNote: k.dependsOn ? `Production dependency "${k.dependsOn}" will be affected. It informed this decision but cannot veto containment of a compromised key.` : 'No recorded dependency.' };
    if (k.state !== 'containment') { moveKey(k, 'containment'); }
    k.revocation = { kind: 'emergency containment', by: s.actorId, at: nowIso(), attempts: 0 };
    inc.revocationStatus = 'authorized'; inc.impacts.forEach(x => { if (x.status === 'impact unknown') x.status = 'impacted'; });
    audit('emergency_override', k.id, `EMERGENCY REVOCATION of ${k.id} authorized by ${name(s.actorId)} (${inc.id}) despite dependencies: ${deps.join('; ')}. Rationale: "${rationale.trim()}".`, { dependencies: deps });
    const rev: Review = { id: 'REV-' + (++s.seq.rev), kind: 'post-incident', incidentId: inc.id, keyId: k.id, due: new Date(s.now + 5 * 864e5).toISOString(), status: 'open', reviewerRule: 'Security, independent of the person who authorized containment', notes: '' };
    s.reviews.push(rev); inc.reviewId = rev.id;
    audit('review_required', inc.id, `Independent post-incident review ${rev.id} created (due in 5 days).`);
    notify([k.ownerId, k.backupId, ...D.SECURITY_TEAM, 'sam'], `${k.id} is being revoked now (${inc.id}). Expect impact: ${k.dependsOn || 'unknown'}`, inc.id); emit();
  }
  function updateImpact(incId: string, idx: number, status: 'replacement requested' | 'restored') {
    const inc = need(s.incidents.find(i => i.id === incId), 'Incident');
    if (!isIncidentCommander(s.actorId)) throw new PolicyError('Security or the incident commander tracks impact.');
    const item = need(inc.impacts[idx], 'Impact'); item.status = status;
    audit('impact_updated', inc.keyId, `${inc.id}: downstream "${item.name}" → ${status}.`); emit();
  }
  function completeIncidentReview(incId: string, notes: string) {
    const inc = need(s.incidents.find(i => i.id === incId), 'Incident');
    if (!inc.reviewId) throw new PolicyError('Authorize containment first.');
    completeReview(inc.reviewId, notes, 'Post-incident review');
  }

  // ---------- governance ----------
  function setBundleLabel(bundleId: string, label: string) {
    const b = need(bundleById(bundleId), 'Bundle');
    if (!adminTools(s.actorId).includes(b.tool)) throw new PolicyError(`Only a ${b.tool} admin can edit this bundle's catalog label.`);
    const before = s.bundleLabels[bundleId] ?? b.catalogLabel ?? '';
    s.bundleLabels[bundleId] = label.trim();
    const lvl = P.classify({ bundle: { ...b, catalogLabel: label }, endDate: '2099-01-01' }).level;
    audit('bundle_label_changed', bundleId, `${name(s.actorId)} changed the catalog label of "${b.name}" from "${before}" to "${label.trim()}". Central risk unchanged: ${lvl.toUpperCase()} (labels are never used by policy).`); emit();
  }
  function runReconciliation() {
    s.lastSweep = nowIso().slice(0, 10);
    if (!s.findings.some(f => f.queue === 'bypass' && f.keyId === 'K-NEW-JIRA')) {
      finding({ queue: 'bypass', wave: null, keyId: 'K-NEW-JIRA', foundKey: { tool: 'Jira', name: 'karan-qa-token', created: '2027-01-02', createdBy: 'Karan Malhotra', permissions: 'Admin (personal token)' },
        finding: 'Created after launch outside the request process', accountableId: 'karan', action: 'Register it with a pre-filled request, or retire it. Not disabled automatically.', status: 'open', due: P.addDays(s.now, P.POLICY.findingDueDays), stale: false });
      notify(['karan'], 'A key you created outside the request process was found', 'reconciliation');
    }
    let newlyDormant = 0;
    for (const k of s.keys) if (k.state === 'active' && !k.emergency && k.lastUsed && (s.now - new Date(k.lastUsed).getTime()) / 864e5 > P.POLICY.dormantDays && !(k.dormant?.outcome?.startsWith('kept') && k.dormant.answeredAt && (s.now - new Date(k.dormant.answeredAt).getTime()) / 864e5 < P.POLICY.dormantDays)) { flagDormant(k); newlyDormant++; }
    if (s.sim.staleInventory) s.findings.filter(f => key(f.keyId)?.tool === 'Salesforce' && f.status === 'open').forEach(f => { f.stale = true; });
    audit('reconciliation', 'registry', `Monthly reconciliation (simulated) compared each tool's key list with the registry: 1 post-launch bypass key, ${newlyDormant} newly dormant.${s.sim.staleInventory ? ' Salesforce inventory is stale (last synced 9 days ago): its findings are flagged and not acted on.' : ''} Nothing was disabled.`); emit();
  }

  // ---------- clock ----------
  function reassign(r: AccessRequest, st: Step, why: string) {
    const from = st.assignee; const ex = [from, ...r.steps.filter(x => x !== st).map(x => x.assignee)].filter((x): x is string => !!x);
    let next: string | null = null;
    if (st.role === 'manager') next = P.pickManager(s.people, r.requesterId, ex).id;
    if (st.role === 'tool_admin') next = P.pickToolAdmin(D.TOOLS, s.people, r.tool, r.requesterId, ex).id ?? P.pickSecurity(D.SECURITY_TEAM, s.people, r.requesterId, ex).id;
    if (st.role === 'security') next = P.pickSecurity(D.SECURITY_TEAM, s.people, r.requesterId, ex).id;
    if (!next || next === from) { st.escalatedToSecurityList = true; audit('escalated', r.id, `No backup approver for the ${st.role.replace('_', ' ')} step: on security's stuck-requests list.`); return; }
    st.assignee = next; st.assignedAt = nowIso(); st.escalatedFrom = from ?? undefined;
    audit('escalated', r.id, `${why}: ${st.role.replace('_', ' ')} decision moved from ${name(from)} to backup approver ${name(next)}. Requester told.`);
    notify([next, r.requesterId], `${r.id}: escalated to ${name(next)}`, r.id);
  }
  function advance(minutes: number) {
    s.now += minutes * 60e3;
    audit('clock', 'simulation', `Simulated clock advanced by ${minutes >= 60 ? minutes / 60 + ' hours' : minutes + ' minutes'}.`);
    for (const r of s.requests) {
      if (r.state === 'in_review') {
        const st = activeStage(r);
        for (const step of r.steps.filter(x => x.status === 'pending' && x.stage === st)) {
          const waited = P.workingHoursBetween(new Date(step.assignedAt).getTime(), s.now); // working hours, Mon–Fri 09:00–17:00 IST
          if (waited >= P.POLICY.escalateAfterHours && !step.escalatedFrom) reassign(r, step, `No answer in ${P.POLICY.escalateAfterHours} working hours`);
          else if (waited >= P.POLICY.securityListAfterHours && !step.escalatedToSecurityList) { step.escalatedToSecurityList = true; audit('escalated', r.id, `Waiting over ${P.POLICY.securityListAfterHours} working hours (one working day): on security's stuck-requests list.`); }
        }
      }
      if (r.state === 'emergency_pending' && (s.now - new Date(r.createdAt).getTime()) / 60e3 >= P.POLICY.breakGlassAfterMin) {
        moveReq(r, 'break_glass_available');
        audit('break_glass_available', r.id, `On-call lead did not answer in ${P.POLICY.breakGlassAfterMin} minutes: restricted break-glass is now available to the requester.`);
        notify([r.requesterId], `${r.id}: break-glass is now available`, r.id);
      }
    }
    for (const k of s.keys) {
      if (k.state === 'dormant_owner_check' && k.dormant?.ownerDueAt && s.now > new Date(k.dormant.ownerDueAt).getTime()) escalateDormantToAdmin(k, 'no_response');
      if (k.emergency && k.expiresAt && k.state === 'active' && s.now >= new Date(k.expiresAt).getTime()) {
        moveKey(k, 'expired');
        audit('expired', k.id, `Emergency key ${k.id} reached its 24-hour limit: EXPIRED. Expired is not revoked: the tool admin must revoke and verify it. It was not extended automatically.`);
        notify([k.ownerId, ...toolAdmins(k.tool), ...D.SECURITY_TEAM], `${k.id} emergency access expired: revoke and verify`, k.id);
      }
      if (!k.emergency && k.endDate) {
        const end = new Date(k.endDate + 'T23:59:59+05:30').getTime();
        if (k.state === 'active' && !k.reminderSent && s.now <= end && end - s.now <= P.POLICY.renewalReminderDays * 864e5) {
          k.reminderSent = true;
          audit('renewal_reminder', k.id, `${k.id} ends ${k.endDate}: renewal reminder sent to the owner and backup (${P.POLICY.renewalReminderDays}-day notice). Nothing is extended automatically.`);
          notify([k.ownerId, k.backupId], `${k.id} ends ${k.endDate}: renew it or let it end`, k.id);
        }
        if (k.state === 'active' && s.now > end) {
          if (k.dependsOn || k.criticality === 'Critical') { moveKey(k, 'renewal_overdue'); audit('renewal_overdue', k.id, `${k.id} passed its end date with no renewal. It is critical, so it is NOT switched off: "renewal overdue". Grace: ${P.POLICY.renewalGraceDays} days of reminders, then the decision is escalated.`); notify([k.ownerId, ...toolAdmins(k.tool)], `${k.id} passed its end date: renew or plan revocation`, k.id); }
          else { moveKey(k, 'expired'); audit('expired', k.id, `${k.id} passed its end date with no renewal: EXPIRED. It may still authenticate until revocation is verified.`); notify([k.ownerId, ...toolAdmins(k.tool)], `${k.id} expired: revoke and verify`, k.id); }
        }
        if (k.state === 'renewal_pending' && s.now > end && !k.graceNoted) { k.graceNoted = true; audit('grace', k.id, `${k.id} reached its end date while renewal is pending: stays on for up to ${P.POLICY.renewalGraceDays} days while the decision is made.`); }
        if (k.state === 'renewal_overdue' && s.now > end + P.POLICY.renewalGraceDays * 864e5 && !k.graceEscalated) {
          // No renewal was requested at all: after the grace the decision is escalated; the key still stays on.
          k.graceEscalated = true;
          const admin = toolAdmins(k.tool)[0] ?? 'ravi'; const mgr = P.person(s.people, k.ownerId)?.managerId ?? null;
          audit('renewal_grace_expired', k.id, `${k.id} is still unrenewed ${P.POLICY.renewalGraceDays} days after its end date. It stays on (critical). Escalated to security's list; ${name(admin)} (tool admin) is accountable for renew-or-revoke; owner${mgr ? ' and manager' : ''} told.`, { accountable: admin });
          notify([admin, k.ownerId, mgr, ...D.SECURITY_TEAM], `${k.id} renewal overdue past grace: decision needed`, k.id);
        }
        if (k.state === 'renewal_pending' && s.now > end + P.POLICY.renewalGraceDays * 864e5 && !k.graceEscalated) {
          k.graceEscalated = true;
          const admin = toolAdmins(k.tool)[0] ?? 'ravi'; const mgr = P.person(s.people, k.ownerId)?.managerId ?? null;
          const renewal = s.requests.find(r => r.type === 'renewal' && r.keyId === k.id && r.state === 'in_review');
          renewal?.steps.filter(x => x.status === 'pending').forEach(x => { x.escalatedToSecurityList = true; });
          if (k.dependsOn || k.criticality === 'Critical') {
            moveKey(k, 'renewal_overdue');
            audit('renewal_grace_expired', k.id, `Renewal of ${k.id} still undecided ${P.POLICY.renewalGraceDays} days after its end date. It is critical, so it is NOT switched off: now "renewal overdue". Escalated: ${renewal ? `${renewal.id} is on security's stuck-requests list; ` : ''}${name(admin)} (tool admin) is accountable for a decision; ${name(k.ownerId)} (owner)${mgr ? ` and ${name(mgr)} (manager)` : ''} told.`, { accountable: admin });
          } else {
            moveKey(k, 'expired');
            audit('renewal_grace_expired', k.id, `Renewal of ${k.id} still undecided ${P.POLICY.renewalGraceDays} days after its end date: grace over, now EXPIRED (not revoked; it may still authenticate). Escalated: ${renewal ? `${renewal.id} is on security's stuck-requests list; ` : ''}${name(admin)} (tool admin) must decide renewal or revoke and verify; owner${mgr ? ' and manager' : ''} told.`, { accountable: admin });
          }
          notify([admin, k.ownerId, mgr, ...D.SECURITY_TEAM.slice(0, 1)], `Renewal grace over for ${k.id}: decision needed`, k.id);
        }
      }
    }
    emit();
  }
  function setSim<K extends keyof SimSettings>(k: K, v: SimSettings[K]) {
    if (k === 'toolDown') s.sim.toolDown = { ...s.sim.toolDown, ...(v as Record<string, boolean>) }; else s.sim[k] = v;
    audit('simulation', 'simulation', `Simulation control changed: ${String(k)} = ${JSON.stringify(v)}.`); emit();
  }
  function retryNotification(id: string) {
    const n = need(s.notifications.find(x => x.id === id), 'Notification'); if (n.status !== 'failed') return;
    n.attempts++; n.channel = s.sim.slackDown ? 'Email (Slack unavailable)' : 'Slack'; n.status = s.sim.notifyFail ? 'failed' : 'sent';
    audit('notification_retry', n.ref, `Notification retry ${n.status === 'sent' ? 'succeeded' : 'failed again'} (attempt ${n.attempts}): "${n.subject}".`); emit();
  }

  return {
    get s() { return s; },
    replace(next: State) { s = next; emit(); },
    subscribe(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; },
    name, nowIso, key, req, isSecurity, isIncidentCommander, adminTools, activeStage, stepFor, visibleRequests, visibleKeys, canSeeJustification,
    setActor(id: string) { s.actorId = id; emit(); },
    submitRequest, decide, answerQuestion, retryIssuance, requestTakeover, decideTakeover, submitEmergency, oncallApprove, breakGlass, openBreakGlassNow,
    completeReview, requestExtension, decideExtension, requestRenewal, setBackup, proposeTransfer, acceptTransfer, confirmTransferAsAdmin, personLeaves,
    keepDormant, confirmDormantNeeded, releaseDormant, planRevocation, runRevocation, verifyRevocation, retryRevocation, reportCompromise, authorizeContainment, updateImpact, completeIncidentReview,
    setBundleLabel, runReconciliation, advance, setSim, retryNotification,
  };
}
