import { KeyRound } from 'lucide-react';
import * as React from 'react';
import { Link } from 'react-router-dom';
import { NetworkError, PolicyError } from '@/domain/engine';
import type { AccessRequest, AuditEntry, KeyState, Level, RequestState, Step } from '@/domain/types';
import { Badge, type Tone } from '@/components/ui/primitives';
import { toast } from '@/components/ui/toast';
import { useEngine } from '@/state/store';
import { cn, fmtDateTime } from '@/lib/utils';

export const LEVEL_LABEL: Record<Level, string> = { low: 'Low', standard: 'Standard', high: 'High', emergency: 'Emergency' };
const LEVEL_TONE: Record<Level, Tone> = { low: 'green', standard: 'blue', high: 'red', emergency: 'amber' };
export function RiskBadge({ level, className }: { level: Level; className?: string }) {
  return <Badge tone={LEVEL_TONE[level]} dot className={className} data-testid="risk-badge">{LEVEL_LABEL[level]} risk</Badge>;
}

export const KEY_STATE: Record<KeyState, { label: string; tone: Tone; help: string }> = {
  active: { label: 'Active', tone: 'green', help: 'Working and within its end date.' },
  renewal_pending: { label: 'Renewal pending', tone: 'blue', help: 'Renewal requested. If the end date passes while pending, the key stays on for up to 5 days.' },
  renewal_overdue: { label: 'Renewal overdue', tone: 'amber', help: 'Past its end date with no renewal. It is critical, so it is not switched off; the tool admin decides within 5 working days.' },
  expired: { label: 'Expired, not revoked', tone: 'amber', help: 'The end date passed. Expired does not mean revoked: the key may still authenticate until revocation is verified.' },
  dormant_owner_check: { label: 'Dormant: owner asked', tone: 'violet', help: 'No recorded use in over 90 days. The owner has been asked "Still needed?" and has 14 days to answer. Not switched off automatically.' },
  dormant_review: { label: 'Dormant: admin review', tone: 'violet', help: 'Unused for over 90 days and the owner released it, did not answer in 14 days, or there is no valid owner. The tool admin makes an explicit keep-or-revoke decision. Not switched off automatically.' },
  revocation_pending: { label: 'Revocation pending', tone: 'amber', help: 'A revocation has been decided but not yet sent to the tool. The key still works.' },
  containment: { label: 'Emergency containment', tone: 'red', help: 'Emergency revocation authorized for a compromised key. Send and verify the revocation.' },
  revocation_sent: { label: 'Revocation sent, unverified', tone: 'amber', help: 'The tool accepted the revocation request. It is not counted as off until verification confirms the key no longer authenticates.' },
  revocation_failed: { label: 'Revocation failed', tone: 'red', help: 'The tool did not confirm revocation. Treat the key as still working and retry.' },
  revoked_verified: { label: 'Revoked and verified', tone: 'slate', help: 'Off. The tool confirmed the key no longer authenticates.' },
};
export function KeyStateBadge({ state }: { state: KeyState }) { const s = KEY_STATE[state]; return <Badge tone={s.tone} title={s.help} data-testid="key-state">{s.label}</Badge>; }

export const REQ_STATE: Record<RequestState, { label: string; tone: Tone }> = {
  in_review: { label: 'Awaiting approval', tone: 'blue' }, needs_info: { label: 'Clarification requested', tone: 'amber' }, approved: { label: 'Approved', tone: 'green' },
  issuing: { label: 'Issuing', tone: 'blue' }, issuance_failed: { label: 'Approved, not issued', tone: 'red' }, issued: { label: 'Issued', tone: 'green' },
  rejected: { label: 'Rejected', tone: 'red' }, emergency_pending: { label: 'Awaiting on-call lead', tone: 'amber' }, break_glass_available: { label: 'Break-glass available', tone: 'red' },
  takeover_pending: { label: 'Awaiting tool admin', tone: 'blue' }, takeover_done: { label: 'Ownership transferred', tone: 'green' },
};
export function RequestStateBadge({ state }: { state: RequestState }) { const s = REQ_STATE[state]; return <Badge tone={s.tone} data-testid="request-state">{s.label}</Badge>; }

export const ROLE_LABEL = { manager: 'Manager', tool_admin: 'Tool admin', security: 'Security' } as const;
export const REQUEST_TYPE_LABEL = { new: 'New key', takeover: 'Ownership takeover', renewal: 'Renewal', emergency: 'Emergency access' } as const;

export function SecretMask({ last4 }: { last4: string }) {
  return <span className="inline-flex items-center gap-1.5 rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[12px] text-ink-2" title="Secret values are never stored or displayed"><KeyRound className="size-3 text-muted" />••••••••{last4}</span>;
}

export function PersonName({ id, withTitle }: { id: string | null | undefined; withTitle?: boolean }) {
  const e = useEngine();
  if (!id) return <span className="text-muted">None</span>;
  const p = e.s.people.find(x => x.id === id);
  return <span>{e.name(id)}{withTitle && p && <span className="text-muted">, {p.title}</span>}{p?.status === 'left' && <Badge tone="amber" className="ml-1.5">Left</Badge>}</span>;
}

export function AuditList({ entries, compact, linkRefs }: { entries: AuditEntry[]; compact?: boolean; linkRefs?: boolean }) {
  const e = useEngine();
  if (!entries.length) return <p className="text-[13px] text-muted">No events yet.</p>;
  return (
    <ol className="relative space-y-3 border-l border-line pl-4">
      {entries.map(a => (
        <li key={a.seq} className="relative">
          <span className={cn('absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-panel', a.type.includes('fail') || a.type === 'rejected' ? 'bg-rose-500' : a.type.includes('override') || a.type.includes('break') ? 'bg-amber-500' : a.actorId === 'system' ? 'bg-slate-400' : 'bg-accent')} aria-hidden />
          <div className="text-[12px] text-muted">{fmtDateTime(a.at)} · {e.name(a.actorId)}{!compact && <> · <span className="font-mono">{a.type}</span></>}{linkRefs && a.ref && <> · <RefLink id={a.ref} /></>}</div>
          <div className="text-[13px] leading-snug text-ink">{a.summary}</div>
        </li>
      ))}
    </ol>
  );
}
export function RefLink({ id }: { id: string }) {
  if (/^REQ-/.test(id)) return <Link className="font-mono text-accent hover:underline" to={`/requests/${id}`}>{id}</Link>;
  if (/^(K|KEY)-\d/.test(id)) return <Link className="font-mono text-accent hover:underline" to={`/keys/${id}`}>{id}</Link>;
  if (/^SEC-/.test(id)) return <Link className="font-mono text-accent hover:underline" to={`/incidents/${id}`}>{id}</Link>;
  return <span className="font-mono">{id}</span>;
}

export function ApprovalChain({ r }: { r: AccessRequest }) {
  const e = useEngine();
  const stage = e.activeStage(r);
  if (r.emergency) {
    return (
      <ol className="space-y-2 text-[13px]">
        <li className="flex items-center justify-between gap-2"><span>On-call lead: <PersonName id={r.oncallId} /></span>{r.approvedBy ? <Badge tone="green">Approved</Badge> : r.breakGlass ? <Badge tone="red">No answer: break-glass used</Badge> : <Badge tone="amber">Waiting</Badge>}</li>
        {r.oncallNote && <li className="text-[12px] text-muted">{r.oncallNote}</li>}
      </ol>
    );
  }
  if (!r.steps.length) return <p className="text-[13px] text-muted">Pre-approved bundle: no human decision needed. Manager and tool admin were told.</p>;
  return (
    <ol className="space-y-2.5">
      {r.steps.map((st: Step, i) => {
        const waiting = st.status === 'pending' && st.stage !== stage;
        return (
          <li key={i} className="rounded-md border border-line px-3 py-2.5" data-testid={`step-${st.role}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[13px]"><span className="font-medium">{ROLE_LABEL[st.role]}</span> · <PersonName id={st.assignee} /> <span className="text-muted">· stage {st.stage}</span></div>
              <Badge tone={st.status === 'approved' ? 'green' : st.status === 'declined' ? 'red' : st.status === 'not_required' ? 'neutral' : waiting ? 'neutral' : 'amber'}>{st.status === 'not_required' ? 'Not required' : st.status === 'pending' ? (waiting ? 'After stage 1' : 'Pending') : st.status === 'declined' ? 'Rejected' : 'Approved'}</Badge>
            </div>
            <div className="mt-1 text-[12.5px] text-muted">{st.question}{st.decidedAt && ` · decided ${fmtDateTime(st.decidedAt)}`}</div>
            {st.note && <div className="mt-1 text-[12.5px] text-ink-2">{st.note}</div>}
            {st.escalatedFrom && <div className="mt-1 text-[12.5px] text-amber-800">Escalated from {e.name(st.escalatedFrom)}: no answer in 4 working hours.</div>}
            {st.comment && <div className="mt-1.5 rounded bg-canvas px-2 py-1.5 text-[12.5px]">Rationale: “{st.comment}”</div>}
          </li>
        );
      })}
    </ol>
  );
}

/** Runs an engine action. Shows a toast and never reports success when the action failed. */
export function useRunner() {
  const [error, setError] = React.useState<string | null>(null);
  const run = React.useCallback(<T,>(fn: () => T, ok?: { title: string; body?: string; simulated?: boolean }): { ok: boolean; value?: T } => {
    try {
      const value = fn(); setError(null);
      if (ok) toast('success', ok.title, [ok.body, ok.simulated ? 'Simulated: no real credential or external system was changed.' : null].filter(Boolean).join(' '));
      return { ok: true, value };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      if (err instanceof NetworkError) toast('warn', 'Not completed', msg);
      else if (err instanceof PolicyError) toast('error', 'Not allowed', msg);
      else { console.error(err); toast('error', 'Something went wrong', msg); }
      return { ok: false };
    }
  }, []);
  return { run, error, setError };
}
