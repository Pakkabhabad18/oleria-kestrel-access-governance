import { Download, Search } from 'lucide-react';
import * as React from 'react';
import { RefLink } from '@/components/app/domain';
import { Button } from '@/components/ui/button';
import { Card, Input, PageHeader, Select, Table } from '@/components/ui/primitives';
import { useEngine } from '@/state/store';
import { fmtDateTime } from '@/lib/utils';

const GROUPS: Record<string, string[]> = {
  'Creation': ['request_created', 'key_registered', 'issued', 'baseline', 'auto_approved', 'routed', 'risk_classified'],
  'Permission changes': ['permission_changed', 'bundle_label_changed', 'route_changed'],
  'Approvals': ['approval_recorded', 'approved', 'emergency_approved', 'clarification_requested', 'clarification_provided', 'escalated'],
  'Rejections': ['rejected'],
  'Ownership': ['ownership_transferred', 'transfer_proposed', 'transfer_accepted', 'transfer_confirmed', 'backup_changed', 'ownership_unresolved', 'takeover_requested', 'duplicate_avoided', 'leaver', 'backup_left'],
  'Renewal and expiry': ['renewal_requested', 'renewed', 'renewal_overdue', 'expired', 'grace', 'extension_requested', 'extension_approved', 'extension_declined', 'dormant_flagged', 'dormant_kept'],
  'Incidents': ['incident_reported', 'impact_updated', 'incident_closed', 'review_required', 'review_completed', 'emergency_requested', 'break_glass_available'],
  'Emergency overrides': ['emergency_override'],
  'Revocation': ['revocation_decided', 'revocation_sent', 'revoked_verified'],
  'Failures and retries': ['revocation_failed', 'revocation_retry', 'issuance_failed', 'issuance_retry', 'notification_retry', 'duplicate_submission_ignored', 'notification_failed'],
  'Reconciliation': ['reconciliation'],
  'Simulation': ['clock', 'simulation'],
};

export default function Audit() {
  const e = useEngine(); const [q, setQ] = React.useState(''); const [g, setG] = React.useState(''); const [actor, setActor] = React.useState('');
  const rows = e.s.audit.filter(a => (!g || GROUPS[g].includes(a.type)) && (!actor || a.actorId === actor) && (!q || `${a.ref} ${a.summary} ${a.type}`.toLowerCase().includes(q.toLowerCase()))).slice().reverse();
  const actors = [...new Set(e.s.audit.map(a => a.actorId))];
  const exportCsv = () => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const csv = ['seq,time_ist,actor,type,ref,summary', ...rows.map(a => [a.seq, esc(fmtDateTime(a.at)), esc(e.name(a.actorId)), a.type, a.ref, esc(a.summary)].join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); const el = document.createElement('a'); el.href = url; el.download = 'kestrel-audit.csv'; el.click(); URL.revokeObjectURL(url);
  };
  return (
    <>
      <PageHeader title="Audit history" description="Append-only: entries are frozen when written and can't be edited or deleted, by anyone. System actions are recorded as Kestrel Access (automatic)." actions={<Button onClick={exportCsv}><Download />Export CSV</Button>} />
      <Card>
        <div className="flex flex-wrap gap-2 border-b border-line p-3">
          <div className="relative min-w-[220px] flex-1"><Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" /><Input className="pl-8" aria-label="Search audit" placeholder="Search by key, request or text" value={q} onChange={ev => setQ(ev.target.value)} data-testid="audit-search" /></div>
          <Select className="w-auto" aria-label="Event type" value={g} onChange={ev => setG(ev.target.value)} data-testid="audit-type"><option value="">All event types</option>{Object.keys(GROUPS).map(x => <option key={x}>{x}</option>)}</Select>
          <Select className="w-auto" aria-label="Actor" value={actor} onChange={ev => setActor(ev.target.value)}><option value="">Anyone</option>{actors.map(a => <option key={a} value={a}>{e.name(a)}</option>)}</Select>
        </div>
        <div className="px-3 py-2 text-[12.5px] text-muted" data-testid="audit-count">{rows.length} of {e.s.audit.length} events</div>
        <Table>
          <thead><tr><th>#</th><th>Time (IST)</th><th>Actor</th><th>Event</th><th>Subject</th><th>Summary</th></tr></thead>
          <tbody>{rows.slice(0, 300).map(a => (
            <tr key={a.seq}><td className="tabular-nums text-muted">{a.seq}</td><td className="whitespace-nowrap">{fmtDateTime(a.at)}</td><td className="whitespace-nowrap">{e.name(a.actorId)}</td><td className="font-mono text-[12px]">{a.type}</td><td><RefLink id={a.ref} /></td><td className="min-w-[320px]">{a.summary}</td></tr>
          ))}</tbody>
        </Table>
        {rows.length > 300 && <p className="p-3 text-[12.5px] text-muted">Showing the latest 300. Export CSV for all {rows.length}.</p>}
      </Card>
    </>
  );
}
