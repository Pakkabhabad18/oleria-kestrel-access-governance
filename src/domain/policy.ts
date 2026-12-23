// Central policy. Pure functions with no state and no UI.
// Risk is computed only from a grant's access attributes and end date. Nothing a bundle
// admin types (such as a catalog label) is read here, so bundle config can't override it.
import type { AccessRequest, ApiKey, Bundle, Classification, Level, Person, Reason, Role, Step, Tool, WorkbookKey } from './types';

export const POLICY = Object.freeze({
  endDays: Object.freeze({ low: 90, standard: 90, high: 30 } as const),
  emergencyHours: 24,
  breakGlassAfterMin: 15,
  /** Approval escalation counts working hours on the business calendar below. */
  escalateAfterHours: 4,
  securityListAfterHours: 8, // one working day
  workday: Object.freeze({ startHour: 9, endHour: 17, days: 'Monday to Friday', timeZone: 'IST (UTC+05:30)' }),
  dormantOwnerResponseDays: 14,
  renewalReminderDays: 14,
  renewalGraceDays: 5,
  dormantDays: 90,
  findingDueDays: 14,
});

type AccessAttrs = Pick<Bundle, 'admin' | 'sensitive' | 'orgWide' | 'write'> & Partial<Pick<Bundle, 'preapproved' | 'catalogLabel'>>;
interface GrantInput { bundle: AccessAttrs; endDate: string | null }

export const HIGH_RULES = Object.freeze([
  Object.freeze({ code: 'admin', text: 'Administrator privileges', test: (g: GrantInput) => !!g.bundle.admin }),
  Object.freeze({ code: 'sensitive', text: 'Sensitive data (finance, HR or customer data)', test: (g: GrantInput) => !!g.bundle.sensitive }),
  Object.freeze({ code: 'org', text: 'Organization-wide scope', test: (g: GrantInput) => !!g.bundle.orgWide }),
  Object.freeze({ code: 'noend', text: 'No end date', test: (g: GrantInput) => !g.endDate }),
]);

export function classify(grant: GrantInput): Classification {
  const b = grant.bundle;
  const reasons: Reason[] = HIGH_RULES.filter(r => r.test(grant)).map(r => ({ code: r.code, text: r.text }));
  const ignoredLabel = b.catalogLabel || null; // displayed, never used
  if (reasons.length) return { level: 'high', reasons, ignoredLabel };
  if (b.preapproved && !b.write) return { level: 'low', reasons: [{ code: 'preapproved', text: 'Pre-approved read-only bundle on non-sensitive data, with an end date' }], ignoredLabel };
  return { level: 'standard', reasons: [{ code: b.write ? 'write' : 'custom', text: b.write ? 'Can write or change data' : 'Read access outside a pre-approved bundle' }], ignoredLabel };
}

/** Classification of an existing key against today's rules. */
export const classifyKey = (k: Pick<ApiKey, 'admin' | 'sensitive' | 'orgWide' | 'write' | 'endDate' | 'expiresAt'>) =>
  classify({ bundle: { admin: k.admin, sensitive: k.sensitive, orgWide: k.orgWide, write: k.write }, endDate: k.endDate || k.expiresAt });

export function maxEndDays(level: Level): number { return level === 'high' ? POLICY.endDays.high : POLICY.endDays.standard; }

export function addDays(fromIso: string | number, days: number): string {
  const d = new Date(fromIso); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10);
}
export function defaultEndDate(level: Exclude<Level, 'emergency'>, fromIso: string | number): string { return addDays(fromIso, POLICY.endDays[level]); }

/** Working hours between two instants on the business calendar: Monday to Friday, 09:00–17:00 IST.
 * Public holidays are not modelled. The emergency break-glass timer does NOT use this; it counts elapsed minutes. */
export const IST_OFFSET_MS = 5.5 * 3600e3;
export function workingHoursBetween(startMs: number, endMs: number): number {
  if (endMs <= startMs) return 0;
  const a = startMs + IST_OFFSET_MS, b = endMs + IST_OFFSET_MS; // shifted so UTC fields read as IST wall-clock time
  let total = 0;
  for (let day = Math.floor(a / 864e5) * 864e5; day < b; day += 864e5) {
    const dow = new Date(day).getUTCDay(); if (dow === 0 || dow === 6) continue;
    const open = day + POLICY.workday.startHour * 3600e3, close = day + POLICY.workday.endHour * 3600e3;
    total += Math.max(0, Math.min(close, b) - Math.max(open, a));
  }
  return total / 3600e3;
}

/** Longest end date an approver may grant. Risk is re-classified on the granted bundle first (High: 30 days,
 * Standard/Low: 90). A request submitted with no end date and approved as requested is capped at the High
 * maximum (30 days); when an approver reduces the access, the reduced grant is re-classified and capped by its level. */
export function grantEndCapDays(bundle: AccessAttrs, requestHadEndDate: boolean): number {
  const byAccess = classify({ bundle, endDate: '2099-12-31' }).level;
  const cap = maxEndDays(byAccess);
  return requestHadEndDate ? cap : Math.min(cap, POLICY.endDays.high);
}
/** A granted end date is mandatory before issuance: finite, in the future, within the cap. */
export function validateGrantEndDate(endDate: string | null | undefined, capDays: number, nowIso: string): string | null {
  if (!endDate) return `A granted end date is required before this key can be issued (at most ${capDays} days).`;
  if (endDate <= nowIso.slice(0, 10)) return 'The granted end date must be in the future.';
  const max = addDays(nowIso, capDays);
  if (endDate > max) return `The granted end date can be at most ${capDays} days away (until ${max}).`;
  return null;
}

/** At submission an end date may be missing (the request is then High); if present it must be within policy.
 * Issuance separately requires a finite granted end date (validateGrantEndDate). */
export function validateEndDate(endDate: string | null, bundle: AccessAttrs, nowIso: string): string | null {
  if (!endDate) return null; // allowed, but classify() makes it High
  const today = nowIso.slice(0, 10);
  if (endDate <= today) return 'The end date must be in the future.';
  const lvl = classify({ bundle, endDate }).level;
  const max = addDays(nowIso, maxEndDays(lvl));
  if (endDate > max) return `Policy allows at most ${maxEndDays(lvl)} days for ${lvl === 'high' ? 'High' : 'Low and Standard'} access (until ${max}).`;
  return null;
}

// ---------- people ----------
export const person = (people: readonly Person[], id: string | null | undefined) => people.find(p => p.id === id) || null;
export const isActive = (people: readonly Person[], id: string | null | undefined) => person(people, id)?.status === 'active';
export function isInReportingLine(people: readonly Person[], managerId: string, personId: string | null): boolean {
  let p = person(people, personId); const seen = new Set<string>();
  while (p && p.managerId && !seen.has(p.id)) { seen.add(p.id); if (p.managerId === managerId) return true; p = person(people, p.managerId); }
  return false;
}

// ---------- approvers: never the requester, never one person twice ----------
export interface Assignee { id: string | null; note: string }
export function pickManager(people: readonly Person[], requesterId: string, exclude: string[] = []): Assignee {
  const r = person(people, requesterId); let m = r && person(people, r.managerId);
  while (m && (m.id === requesterId || exclude.includes(m.id) || m.status !== 'active')) m = person(people, m.managerId);
  return m ? { id: m.id, note: m.id === r?.managerId ? '' : 'Next manager up (direct manager unavailable or already deciding)' } : { id: null, note: 'No manager available' };
}
export function pickToolAdmin(tools: readonly Tool[], people: readonly Person[], toolId: string, requesterId: string, exclude: string[] = []): Assignee {
  const admins = (tools.find(x => x.id === toolId)?.admins || []).filter(a => isActive(people, a));
  const eligible = admins.filter(a => a !== requesterId && !exclude.includes(a));
  if (eligible.length) {
    const self = admins.includes(requesterId);
    const skipped = admins.some(a => exclude.includes(a) && a !== requesterId);
    return { id: eligible[0], note: self ? 'Requester is a tool admin, so the other admin decides' : skipped ? 'The primary tool admin already holds another decision on this request, so the other admin decides' : eligible[0] !== admins[0] ? 'Backup tool admin' : '' };
  }
  return { id: null, note: 'No independent tool admin: escalated to security under policy' };
}
export function pickSecurity(team: readonly string[], people: readonly Person[], requesterId: string, exclude: string[] = []): Assignee {
  const id = team.find(s => s !== requesterId && !exclude.includes(s) && isActive(people, s));
  return id ? { id, note: '' } : { id: null, note: 'No independent security reviewer' };
}

interface RouteCtx { people: readonly Person[]; tools: readonly Tool[]; securityTeam: readonly string[]; requesterId: string; toolId: string; at: string }
export function routeFor(level: Level, ctx: RouteCtx): Step[] {
  if (level === 'low' || level === 'emergency') return [];
  const mk = (role: Role, p: Assignee, question: string, stage: number): Step => ({ role, assignee: p.id, note: p.note, question, stage, status: 'pending', decidedBy: null, decidedAt: null, comment: '', assignedAt: ctx.at });
  const steps: Step[] = [];
  const m = pickManager(ctx.people, ctx.requesterId);
  steps.push(mk('manager', m, 'Is this real work for your team?', 1));
  const taken = () => steps.map(s => s.assignee).filter((x): x is string => !!x);
  const a = pickToolAdmin(ctx.tools, ctx.people, ctx.toolId, ctx.requesterId, taken());
  if (a.id) steps.push(mk('tool_admin', a, 'Is this the right access for the job?', 1));
  else steps.push(mk('security', { id: pickSecurity(ctx.securityTeam, ctx.people, ctx.requesterId, taken()).id, note: a.note }, 'Approve access in place of an independent tool admin', 1));
  if (level === 'high') steps.push(mk('security', pickSecurity(ctx.securityTeam, ctx.people, ctx.requesterId, taken()), 'Is the high-risk access justified?', 2));
  return steps;
}

export function onCallFor(onCall: { primary: string; secondary: string }, people: readonly Person[], requesterId: string): Assignee {
  if (onCall.primary !== requesterId && isActive(people, onCall.primary)) return { id: onCall.primary, note: '' };
  if (onCall.secondary !== requesterId && isActive(people, onCall.secondary)) return { id: onCall.secondary, note: 'Requester is the primary on-call lead, so the secondary decides' };
  return { id: null, note: 'No independent on-call lead' };
}

export function canDecide(r: Pick<AccessRequest, 'requesterId'>, step: Step | null, actorId: string): { ok: true } | { ok: false; why: string } {
  if (actorId === r.requesterId) return { ok: false, why: "You can't approve your own request. It has been routed to an independent approver." };
  if (!step) return { ok: false, why: 'No decision is waiting for you on this request.' };
  if (step.assignee !== actorId) return { ok: false, why: 'This decision is assigned to someone else.' };
  if (step.status !== 'pending') return { ok: false, why: 'This step has already been decided.' };
  return { ok: true };
}
/** Managers confirm the need; only tool admins and security change the access granted. */
export const canModifyScope = (role: Role) => role === 'tool_admin' || role === 'security';

// ---------- validation ----------
export function validateBackup(people: readonly Person[], ownerId: string | null, backupId: string | null | undefined): string | null {
  if (!backupId) return 'A backup owner is required. They take over if the owner leaves or is unreachable.';
  if (backupId === ownerId) return 'The backup must be a different person from the owner.';
  if (!isActive(people, backupId)) return 'The backup must be someone who currently works at Kestrel.';
  return null;
}
export function validateOwner(people: readonly Person[], ownerId: string | null | undefined): string | null {
  if (!ownerId) return 'Name the owner who answers for this key.';
  if (!isActive(people, ownerId)) return 'The owner must currently work at Kestrel.';
  return null;
}
export interface Issue { level: 'error' | 'warn'; text: string }
export function checkPurpose(text: string, secretPattern: RegExp): Issue[] {
  const out: Issue[] = []; const t = (text || '').trim();
  if (t.length < 15) out.push({ level: 'error', text: 'Say which system will use the key and what it does (at least 15 characters).' });
  if (/^test(ing)?\.?$/i.test(t)) out.push({ level: 'error', text: '"Testing" on its own is not a purpose.' });
  if (secretPattern.test(t)) out.push({ level: 'error', text: 'This looks like a secret or credential. Remove it: never paste keys into a request.' });
  if (/@[a-z0-9.-]+\.[a-z]{2,}/i.test(t)) out.push({ level: 'warn', text: 'Avoid personal data such as email addresses. Describe the system, not the data.' });
  return out;
}

// ---------- duplicates ----------
export type DuplicateKind = 'same_job' | 'same_access' | 'yours';
export interface Duplicate { key: ApiKey; kind: DuplicateKind; text: string }
export function findDuplicates(bundle: Bundle, purposeTag: string | null, keys: readonly ApiKey[], requesterId: string): Duplicate[] {
  const live = keys.filter(k => k.state !== 'revoked_verified' && k.tool === bundle.tool);
  const out: Duplicate[] = [];
  for (const k of live) {
    if (k.capability && k.capability === bundle.capability) {
      if (purposeTag && k.purposeTag === purposeTag) out.push({ key: k, kind: 'same_job', text: 'Already does this exact job' });
      else out.push({ key: k, kind: 'same_access', text: k.ownerId === requesterId ? 'Same access, for a different job you own' : 'Same access, different job' });
    } else if (k.ownerId === requesterId) out.push({ key: k, kind: 'yours', text: 'Another key you own in this tool' });
  }
  const rank: Record<DuplicateKind, number> = { same_job: 0, same_access: 1, yours: 2 };
  return out.sort((a, b) => rank[a.kind] - rank[b.kind]);
}

// ---------- evidence from the workbook ----------
export function workbookFacts(t: readonly WorkbookKey[], asOf = '2026-12-21') {
  const n = t.length; const c = (f: (k: WorkbookKey) => boolean) => t.filter(f).length;
  const pct = (x: number) => Math.round((x / n) * 100);
  const highAccess = c(k => k.sheetRisk === 'high');
  return {
    n, highAccess, highAccessPct: pct(highAccess),
    noOwner: c(k => !k.ownerName), owned: c(k => !!k.ownerName), purposeUnknown: c(k => /unknown/i.test(k.purpose)),
    creatorLeft: c(k => /^Left/i.test(k.creatorStatus)), admin: c(k => k.admin), adminNoOwner: c(k => k.admin && !k.ownerName),
    critical: c(k => k.criticality === 'Critical'), criticalNoOwner: c(k => k.criticality === 'Critical' && !k.ownerName),
    noEndDate: n, // the workbook's expiry column is "None" for every key
    unused6m: c(k => !!k.lastUsed && (new Date(asOf).getTime() - new Date(k.lastUsed).getTime()) / 864e5 > 182),
    pct,
  };
}
