import { AlertOctagon, ArrowLeftRight, CalendarClock, CheckCircle2, CircleSlash, Info, RefreshCw, Send, ShieldCheck, UserPlus } from 'lucide-react';
import * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { classify } from '@/domain/policy';
import type { ApiKey, KeyState } from '@/domain/types';
import { ActionDialog } from '@/components/app/ActionDialog';
import { AuditList, KEY_STATE, KeyStateBadge, PersonName, RefLink, RiskBadge, SecretMask, useRunner } from '@/components/app/domain';
import { accessLevel, expiryOf } from '@/components/app/keyMeta';
import { Button } from '@/components/ui/button';
import { Badge, Callout, Card, CardBody, CardHeader, Empty, Field, Input, Kv, PageHeader, Select, Textarea } from '@/components/ui/primitives';
import { useEngine } from '@/state/store';
import { cn, daysBetween, fmtDate, fmtDateTime } from '@/lib/utils';

const MAP: { id: KeyState; also?: KeyState[] }[] = [
  { id: 'active' }, { id: 'renewal_pending' }, { id: 'renewal_overdue' }, { id: 'dormant_owner_check' }, { id: 'dormant_review' }, { id: 'expired' },
  { id: 'revocation_pending', also: ['containment', 'revocation_sent', 'revocation_failed'] }, { id: 'revoked_verified' },
];

function LifecycleMap({ k }: { k: ApiKey }) {
  return (
    <div>
      <ol className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 xl:grid-cols-8" aria-label="Lifecycle states">
        {MAP.map(m => {
          const here = k.state === m.id || m.also?.includes(k.state);
          return (
            <li key={m.id} aria-current={here ? 'step' : undefined} className={cn('rounded-md border px-2.5 py-2 text-[12px]', here ? 'border-accent bg-accent-soft font-semibold text-accent' : 'border-line text-muted')}>
              {m.id === 'revocation_pending' ? 'Revocation in progress' : KEY_STATE[m.id].label}
              {here && m.also?.includes(k.state) && <div className="mt-0.5 font-normal">{KEY_STATE[k.state].label}</div>}
            </li>
          );
        })}
      </ol>
      <p className="mt-2.5 text-[12.5px] text-muted"><Info className="mr-1 inline size-3.5" />{KEY_STATE[k.state].help}</p>
    </div>
  );
}

const ANSWER: Record<string, string> = {
  still_needed: 'Owner confirmed it is still needed', not_needed: 'Owner says it is no longer needed: dependency assessment by the tool admin',
  no_response: 'Owner did not answer within 14 days: escalated to the tool admin', no_valid_owner: 'No valid owner: routed to the tool admin and the responsible manager',
};
function DormantPanel({ k }: { k: ApiKey }) {
  const e = useEngine(); const { run } = useRunner(); const me = e.s.actorId; const d = k.dormant!;
  const [why, setWhy] = React.useState(''); const [note, setNote] = React.useState('');
  const unused = k.lastUsed ? daysBetween(e.s.now, k.lastUsed) : null;
  if (k.state === 'dormant_owner_check') {
    const left = d.ownerDueAt ? Math.ceil((new Date(d.ownerDueAt).getTime() - e.s.now) / 864e5) : null;
    return (
      <div className="space-y-2.5" data-testid="dormant-panel">
        <Callout tone="info" title={`Still needed? Unused for ${unused ?? 'over 90'} days`}>
          {e.name(d.ownerId)} (owner) was asked on {fmtDate(d.ownerAskedAt)} and has until <b>{fmtDate(d.ownerDueAt)}</b>{left !== null && left >= 0 ? ` (${left} day${left === 1 ? '' : 's'} left)` : ''} to answer. With no answer it goes to the {k.tool} admin. The key stays on meanwhile.
        </Callout>
        {k.ownerId === me ? (
          <div className="flex flex-wrap gap-2">
            <ActionDialog testid="attest" title="Yes, it is still needed" description="Your answer is recorded as an attestation in the audit trail and the key returns to Active." confirmLabel="Confirm still needed"
              trigger={open => <Button size="sm" variant="primary" onClick={open} data-testid="dormant-still-needed"><CheckCircle2 />Yes, still needed</Button>}
              onConfirm={() => run(() => e.confirmDormantNeeded(k.id, why), { title: 'Attestation recorded', body: 'The key is Active again.' }).ok}>
              <Field label="What still uses this key, and why?" htmlFor="att" required><Textarea id="att" value={why} onChange={ev => setWhy(ev.target.value)} placeholder="For example: the quarterly finance reconciliation job runs in March" data-testid="dormant-justification" /></Field>
            </ActionDialog>
            <ActionDialog testid="release" title="No longer needed" description={`The ${k.tool} admin checks dependencies before anything is revoked. Nothing is switched off now.`} confirmLabel="Send to tool admin"
              trigger={open => <Button size="sm" onClick={open} data-testid="dormant-not-needed"><CircleSlash />No longer needed</Button>}
              onConfirm={() => run(() => e.releaseDormant(k.id, note), { title: 'Sent to the tool admin', body: 'Dependency assessment requested.' }).ok}>
              <Field label="Anything the admin should know? (optional)" htmlFor="rel"><Textarea id="rel" value={note} onChange={ev => setNote(ev.target.value)} placeholder="For example: replaced by KEY-1007 in November" /></Field>
            </ActionDialog>
          </div>
        ) : <p className="text-[12.5px] text-muted">Waiting for {e.name(d.ownerId)}. Switch to the owner to answer.</p>}
      </div>
    );
  }
  return (
    <Callout tone="info" title="Dormant: tool admin decides" >
      {d.ownerAnswer ? ANSWER[d.ownerAnswer] : 'Unused for over 90 days'}{d.ownerNote ? `: “${d.ownerNote}”` : ''}. Routed to {d.routedTo.map(x => e.name(x)).join(' and ')}. The admin makes an explicit keep or revoke decision after checking dependencies; nothing is switched off automatically.
    </Callout>
  );
}

export default function KeyDetail() {
  const { id = '' } = useParams(); const e = useEngine(); const nav = useNavigate(); const { run } = useRunner();
  const k = e.key(id);
  const me = e.s.actorId;
  const [backup, setBackup] = React.useState(''); const [to, setTo] = React.useState('');
  const [rev, setRev] = React.useState({ checked: false, ack: false, note: '' });
  const [keep, setKeep] = React.useState(''); const [ext, setExt] = React.useState('');
  const [rep, setRep] = React.useState({ source: '', severity: 'SEV-1', reference: '' });
  if (!k) return <Empty title={`Key ${id} not found`}><Link className="text-accent underline" to="/keys">Back to inventory</Link></Empty>;
  const visible = e.visibleKeys(me).some(x => x.id === k.id);
  if (!visible) return <Empty title="You can't see this key">Keys are visible to their owner, backup, tool admins, the owner's managers, security and IT. Switch persona to continue.</Empty>;
  const isAdmin = e.adminTools(me).includes(k.tool); const isOwner = k.ownerId === me; const canRun = isAdmin || e.isSecurity(me) || e.isIncidentCommander(me);
  const access = classify({ bundle: { admin: k.admin, sensitive: k.sensitive, orgWide: k.orgWide, write: k.write }, endDate: '2099-01-01' });
  const policy = classify({ bundle: { admin: k.admin, sensitive: k.sensitive, orgWide: k.orgWide, write: k.write }, endDate: expiryOf(k) });
  const active = e.s.people.filter(p => p.status === 'active');
  const reqIds = new Set(e.s.requests.filter(r => r.keyId === k.id || r.replacesKeyId === k.id).map(r => r.id));
  const events = e.s.audit.filter(a => a.ref === k.id || (a.data as { keyId?: string } | null)?.keyId === k.id || (k.issuedFromRequest && a.ref === k.issuedFromRequest) || (k.incidentId && a.ref === k.incidentId) || reqIds.has(a.ref)).slice().reverse();
  const inc = k.incidentId ? e.s.incidents.find(i => i.id === k.incidentId) : undefined;
  const unused = k.lastUsed ? daysBetween(e.s.now, k.lastUsed) : null;
  const pt = k.pendingTransfer;
  const live = k.state !== 'revoked_verified';
  return (
    <>
      <PageHeader eyebrow={<Link to="/keys" className="hover:underline">API key inventory</Link>}
        title={<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{k.id}</span><span className="font-normal text-ink-2">{k.name}</span></span>}
        description={<span className="flex flex-wrap items-center gap-2"><KeyStateBadge state={k.state} /><RiskBadge level={accessLevel(k)} />{k.criticality === 'Critical' && <Badge tone="violet">Critical</Badge>}{k.emergency && <Badge tone="amber">Emergency key</Badge>}{k.legacy && <Badge>Legacy (pre-launch)</Badge>}<SecretMask last4={k.last4} /></span>}
        actions={live && !k.compromised ? (
          <ActionDialog testid="report" title={`Report ${k.id} as compromised`} description="Opens a security incident. Security and the owner are paged. Do not paste the secret itself." confirmLabel="Open incident" confirmVariant="danger"
            trigger={open => <Button variant="dangerOutline" onClick={open} data-testid="report-compromise"><AlertOctagon />Report compromised key</Button>}
            onConfirm={() => { const r = run(() => e.reportCompromise(k.id, rep), { title: 'Security incident opened', body: 'Security, the owner and tool admins were notified.' }); if (r.ok && r.value) nav(`/incidents/${r.value.id}`); return r.ok; }}>
            <Field label="Where or how was it exposed?" htmlFor="rep-src" required><Textarea id="rep-src" value={rep.source} onChange={ev => setRep({ ...rep, source: ev.target.value })} placeholder="For example: found in a public GitHub gist by secret scanning" data-testid="rep-source" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Severity" htmlFor="rep-sev"><Select id="rep-sev" value={rep.severity} onChange={ev => setRep({ ...rep, severity: ev.target.value })}><option>SEV-1</option><option>SEV-2</option><option>SEV-3</option></Select></Field>
              <Field label="Incident reference" htmlFor="rep-ref" hint="Optional. Generated if empty."><Input id="rep-ref" value={rep.reference} onChange={ev => setRep({ ...rep, reference: ev.target.value })} placeholder="IR-2027-001" data-testid="rep-ref" /></Field>
            </div>
          </ActionDialog>
        ) : null} />

      {inc && <Callout tone={inc.status === 'open' ? 'danger' : 'neutral'} className="mb-4" title={`Security incident ${inc.id} (${inc.severity}) ${inc.status}`} action={<Button size="sm" onClick={() => nav(`/incidents/${inc.id}`)}>Open incident</Button>}>Containment: {inc.revocationStatus}.</Callout>}
      {k.state === 'expired' && <Callout tone="warn" className="mb-4" title="Expired is not revoked">The end date has passed, but the credential may still authenticate in {k.tool}. The tool admin must revoke it and verify that it no longer works.</Callout>}
      {k.state === 'revocation_failed' && <Callout tone="danger" className="mb-4" title="Revocation failed: treat this key as live">{k.tool} did not confirm the revocation (attempt {k.revocation?.attempts}). Nothing is shown as off until verification succeeds.</Callout>}
      {k.state === 'renewal_overdue' && <Callout tone="warn" className="mb-4" title="Renewal overdue: still on">This key is critical or has production dependencies, so it was not switched off at its end date. The tool admin decides within 5 working days.</Callout>}
      {k.ownershipUnresolved && k.provisionalOwnerId && <Callout tone="warn" className="mb-4" title="Ownership unresolved">The owner left with no backup. It is held provisionally by {e.name(k.provisionalOwnerId)} and stays on while the tool admin finds an owner.</Callout>}
      {!k.ownerId && !k.provisionalOwnerId && live && <Callout tone="warn" className="mb-4" title="No owner on record">{k.legacy ? 'This pre-launch key never had a recorded owner. ' : ''}It stays on. {e.s.findings.find(f => f.keyId === k.id && f.status === 'open') ? `It is in the ${e.s.findings.find(f => f.keyId === k.id && f.status === 'open')!.queue} queue (accountable: ${e.name(e.s.findings.find(f => f.keyId === k.id && f.status === 'open')!.accountableId)}).` : 'The tool admin is asked to find an owner.'} Someone who uses it can take it over from Request access.</Callout>}
      {k.seededNote && <Callout tone="neutral" className="mb-4" title="Demo adjustment">{k.seededNote}</Callout>}

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card><CardHeader title="Lifecycle" description="Where this key is now. Every move is recorded in the audit trail." /><CardBody><LifecycleMap k={k} /></CardBody></Card>
          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <Kv items={[
                ['Tool', `${k.tool} · ${k.env}`], ['Permissions', k.permissions],
                ['Access risk', <span className="space-y-1"><RiskBadge level={access.level} /> <span className="text-[12.5px] text-muted">{access.reasons.map(r => r.text).join('; ')}</span></span>],
                ['Risk by current policy', <span><RiskBadge level={policy.level} /> <span className="text-[12.5px] text-muted">{policy.reasons.map(r => r.text).join('; ')}</span></span>],
                ['Purpose', k.purpose || <span className="text-amber-800">Unknown</span>],
                ['Depends on it', k.dependsOn || <span className="text-muted">None recorded</span>],
                ['Business criticality', k.criticality],
                ['Created', `${fmtDate(k.created)} by ${k.createdBy}${k.creatorStatus && !/^active/i.test(k.creatorStatus) ? ` · ${k.creatorStatus}` : ''}`],
                ['Last used', k.lastUsed ? `${fmtDate(k.lastUsed)}${unused !== null ? ` · ${unused} days ago` : ''}` : 'Never'],
                [k.emergency ? 'Expires' : 'End date', expiryOf(k) ? (k.emergency ? fmtDateTime(expiryOf(k)) : fmtDate(expiryOf(k))) : <span className="text-amber-800">None (High by policy until one is set)</span>],
                ['Team', k.team],
                ...(k.dormant ? [['Dormant check', `${fmtDate(k.dormant.flaggedAt)}: ${k.dormant.ownerAnswer ? ANSWER[k.dormant.ownerAnswer] : 'owner asked "Still needed?"'}${k.dormant.outcome ? ` · outcome: ${k.dormant.outcome.replace(/_/g, ' ')}` : ''}`]] as [string, React.ReactNode][] : []),
                ...(k.issuedFromRequest ? [['Issued from', <RefLink id={k.issuedFromRequest} />] as [string, React.ReactNode]] : []),
                ...(k.legacy ? [['Workbook proposal', k.proposedAction]] as [string, React.ReactNode][] : []),
                ['Secret', <span className="text-[12.5px] text-muted">Never stored or shown in this product. Only the last 4 characters identify the key.</span>],
              ]} />
            </CardBody>
          </Card>
          <Card><CardHeader title="Audit trail" description="Append-only. Entries can't be edited or removed." /><CardBody>{k.legacy && <p className="mb-3 text-[12.5px] text-muted">Imported from the tool inventory at the launch baseline ({fmtDate('2026-12-28')}). Earlier history is not available.</p>}<AuditList entries={events} /></CardBody></Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Ownership" />
            <CardBody className="space-y-3">
              <Kv items={[['Owner', k.ownerId ? <PersonName id={k.ownerId} withTitle /> : <Badge tone="amber">No owner</Badge>], ['Backup', k.backupId ? <PersonName id={k.backupId} withTitle /> : <Badge tone="amber">No backup</Badge>], ['Tool admins', e.s.people.filter(p => e.adminTools(p.id).includes(k.tool)).map(p => p.name).join(', ')]]} />
              {pt && (
                <Callout tone="info" title={`Transfer to ${e.name(pt.to)} waiting`}>
                  Proposed by {e.name(pt.by)} {fmtDateTime(pt.at)}. {pt.accepted ? 'Accepted. ' : 'Waiting for the new owner to accept. '}{pt.needsAdmin ? (pt.adminConfirmed ? 'Tool admin confirmed.' : 'High-risk key: the tool admin must also confirm.') : ''}
                  <div className="mt-2 flex gap-2">
                    {pt.to === me && !pt.accepted && <Button size="sm" variant="primary" data-testid="accept-transfer" onClick={() => run(() => e.acceptTransfer(k.id), { title: 'Ownership accepted' })}>Accept ownership</Button>}
                    {pt.needsAdmin && !pt.adminConfirmed && isAdmin && pt.to !== me && <Button size="sm" variant="primary" data-testid="confirm-transfer" onClick={() => run(() => e.confirmTransferAsAdmin(k.id), { title: 'Transfer confirmed' })}>Confirm as tool admin</Button>}
                  </div>
                </Callout>
              )}
              {live && (
                <div className="flex flex-wrap gap-2">
                  {isOwner && (
                    <ActionDialog testid="backup" title="Name a backup owner" description="The backup takes over if the owner leaves. They must be a different, active person." confirmLabel="Save backup"
                      trigger={open => <Button size="sm" onClick={open} data-testid="set-backup"><UserPlus />{k.backupId ? 'Change backup' : 'Name backup'}</Button>}
                      onConfirm={() => run(() => e.setBackup(k.id, backup), { title: 'Backup saved' }).ok}>
                      <Field label="Backup owner" htmlFor="bk"><Select id="bk" value={backup} onChange={ev => setBackup(ev.target.value)}><option value="">Choose a person</option>{active.filter(p => p.id !== k.ownerId).map(p => <option key={p.id} value={p.id}>{p.name} · {p.title}</option>)}</Select></Field>
                    </ActionDialog>
                  )}
                  {(isOwner || isAdmin || (k.dormant?.stage === 'admin_review' && k.dormant.routedTo.includes(me))) && !pt && (
                    <ActionDialog testid="transfer" title={`Transfer ownership of ${k.id}`} description="The new owner must accept. For high-risk keys the tool admin confirms too. Nothing changes until then." confirmLabel="Propose transfer"
                      trigger={open => <Button size="sm" onClick={open} data-testid="transfer"><ArrowLeftRight />Transfer ownership</Button>}
                      onConfirm={() => run(() => e.proposeTransfer(k.id, to), { title: 'Transfer proposed', body: `${e.name(to)} was asked to accept.` }).ok}>
                      <Field label="New owner" htmlFor="to"><Select id="to" value={to} onChange={ev => setTo(ev.target.value)} data-testid="transfer-to"><option value="">Choose a person</option>{active.filter(p => p.id !== k.ownerId).map(p => <option key={p.id} value={p.id}>{p.name} · {p.title}</option>)}</Select></Field>
                    </ActionDialog>
                  )}
                </div>
              )}
            </CardBody>
          </Card>

          {live && (
            <Card>
              <CardHeader title="Lifecycle actions" description={isAdmin ? `You are a ${k.tool} admin.` : isOwner ? 'You own this key.' : canRun ? 'Security / incident command.' : 'View only for your role.'} />
              <CardBody className="space-y-3">
                {k.dormant && ['dormant_owner_check', 'dormant_review'].includes(k.state) && <DormantPanel k={k} />}
                {k.state === 'dormant_review' && isAdmin && isOwner && <p className="text-[12.5px] text-muted">You own this key, so keeping it needs an independent decision by another {k.tool} admin or security. You can still retire it.</p>}
                {k.state === 'dormant_review' && (isAdmin || e.isSecurity(me)) && !isOwner && (
                  <ActionDialog testid="keep" title="Keep this key" description="Record why it is still needed. It returns to Active." confirmLabel="Keep key"
                    trigger={open => <Button size="sm" onClick={open} data-testid="keep-dormant"><CheckCircle2 />Keep (still needed)</Button>}
                    onConfirm={() => run(() => e.keepDormant(k.id, keep), { title: 'Kept after dormant review' }).ok}>
                    <Field label="Reason" htmlFor="keep"><Textarea id="keep" value={keep} onChange={ev => setKeep(ev.target.value)} placeholder="For example: quarterly finance export runs in March" data-testid="keep-reason" /></Field>
                  </ActionDialog>
                )}
                {(isOwner || k.backupId === me) && !k.emergency && ['active', 'renewal_overdue'].includes(k.state) && (
                  <Button size="sm" data-testid="request-renewal" onClick={() => { const r = run(() => e.requestRenewal(k.id), { title: 'Renewal requested', body: 'The tool admin decides. The key stays on meanwhile.' }); if (r.ok && r.value) nav(`/requests/${r.value.id}`); }}><CalendarClock />Request renewal</Button>
                )}
                {k.emergency && isOwner && k.state === 'active' && !k.extensionRequest && (
                  <ActionDialog testid="ext" title="Ask for a 24-hour extension" description="Nothing extends automatically. The tool admin decides." confirmLabel="Ask"
                    trigger={open => <Button size="sm" onClick={open}><CalendarClock />Ask for extension</Button>}
                    onConfirm={() => run(() => e.requestExtension(k.id, ext), { title: 'Extension requested' }).ok}>
                    <Field label="Why is the permanent key not ready?" htmlFor="ext"><Textarea id="ext" value={ext} onChange={ev => setExt(ev.target.value)} /></Field>
                  </ActionDialog>
                )}
                {k.extensionRequest?.status === 'pending' && (
                  <Callout tone="info" title="Extension requested">{e.name(k.extensionRequest.by)}: “{k.extensionRequest.reason}”. {e.name(k.extensionRequest.approverId)} decides.
                    {k.extensionRequest.approverId === me && <div className="mt-2 flex gap-2"><Button size="sm" variant="primary" onClick={() => run(() => e.decideExtension(k.id, true), { title: 'Extended 24 hours' })}>Approve</Button><Button size="sm" onClick={() => run(() => e.decideExtension(k.id, false), { title: 'Extension declined' })}>Decline</Button></div>}
                  </Callout>
                )}
                {(isOwner || isAdmin) && ['active', 'renewal_overdue', 'renewal_pending', 'expired', 'dormant_review'].includes(k.state) && !(k.state === 'dormant_review' && !isAdmin) && (
                  <ActionDialog testid="plan" title={`Plan revocation of ${k.id}`} description="A planned revocation needs a dependency assessment. Critical keys with unresolved dependencies are never switched off automatically." confirmLabel="Decide revocation" confirmVariant="danger"
                    trigger={open => <Button size="sm" variant="dangerOutline" onClick={open} data-testid="plan-revocation"><CircleSlash />Plan revocation</Button>}
                    onConfirm={() => run(() => e.planRevocation(k.id, { checkedUsage: rev.checked, acknowledged: rev.ack, note: rev.note }), { title: 'Revocation decided', body: 'Next: send it to the tool, then verify.' }).ok}>
                    <Callout tone={k.dependsOn ? 'warn' : 'neutral'} title={k.dependsOn ? 'Production dependency recorded' : 'No dependency recorded'}>{k.dependsOn || 'Check usage logs before turning anything off.'}{k.dependsOn && !isAdmin ? ' Only the tool admin can retire a key with production dependencies.' : ''}</Callout>
                    <label className="flex items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 size-4" checked={rev.checked} onChange={ev => setRev({ ...rev, checked: ev.target.checked })} data-testid="rev-checked" />I checked recent usage and what calls this key.</label>
                    {k.dependsOn && <label className="flex items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 size-4" checked={rev.ack} onChange={ev => setRev({ ...rev, ack: ev.target.checked })} data-testid="rev-ack" />A replacement exists, or the impact on "{k.dependsOn}" is accepted.</label>}
                    <Field label="Note (optional)" htmlFor="rev-note"><Input id="rev-note" value={rev.note} onChange={ev => setRev({ ...rev, note: ev.target.value })} /></Field>
                  </ActionDialog>
                )}
                {['revocation_pending', 'containment'].includes(k.state) && (canRun
                  ? <Button size="sm" variant="danger" data-testid="run-revocation" onClick={() => run(() => e.runRevocation(k.id), { title: 'Revocation step finished', simulated: true })}><Send />Send revocation to {k.tool}</Button>
                  : <p className="text-[13px] text-muted">Waiting for the {k.tool} admin to send the revocation.</p>)}
                {k.state === 'revocation_sent' && (canRun
                  ? <Button size="sm" variant="primary" data-testid="verify-revocation" onClick={() => run(() => e.verifyRevocation(k.id), { title: 'Verification finished', simulated: true })}><ShieldCheck />Verify it no longer authenticates</Button>
                  : <p className="text-[13px] text-muted">Sent. Waiting for verification by the tool admin or security.</p>)}
                {k.state === 'revocation_failed' && canRun && <Button size="sm" variant="danger" data-testid="retry-revocation" onClick={() => run(() => e.retryRevocation(k.id), { title: 'Retry finished', simulated: true })}><RefreshCw />Retry revocation</Button>}
                <p className="text-[12px] text-muted">Revocation in this demo is simulated: no real credential or external system is changed.</p>
              </CardBody>
            </Card>
          )}
          {!live && <Callout tone="neutral" title={`Revoked and verified ${fmtDateTime(k.revokedAt)}`}>{k.tool} confirmed the key no longer authenticates (simulated). The record and audit trail are kept.</Callout>}
        </div>
      </div>
    </>
  );
}
