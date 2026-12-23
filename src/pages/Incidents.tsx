import { AlertOctagon, Check, CircleDashed, Send, ShieldCheck } from 'lucide-react';
import * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AuditList, KeyStateBadge, PersonName, useRunner } from '@/components/app/domain';
import { Button } from '@/components/ui/button';
import { Badge, Callout, Card, CardBody, CardHeader, Empty, Field, Kv, PageHeader, Table, Textarea } from '@/components/ui/primitives';
import { useEngine } from '@/state/store';
import { cn, fmtDateTime } from '@/lib/utils';
import * as D from '@/domain/seed';

export function IncidentList() {
  const e = useEngine(); const nav = useNavigate();
  const incs = e.s.incidents.slice().reverse();
  return (
    <>
      <PageHeader title="Incident center" description="Compromised or leaked keys. Security or an authorized incident commander can revoke immediately, even when production depends on the key; the dependency informs the decision but can't veto it."
        actions={<Button variant="dangerOutline" onClick={() => nav('/keys')}><AlertOctagon />Report from a key</Button>} />
      <Card>
        {incs.length === 0 ? <Empty icon={<AlertOctagon />} title="No security incidents">Open a key and choose "Report compromised key". Try K-003 (release signing, production dependency) as Aditi Joshi.</Empty> : (
          <Table>
            <thead><tr><th>Incident</th><th>Key</th><th>Severity</th><th>Reported</th><th>Containment</th><th>Review</th><th>Status</th></tr></thead>
            <tbody>{incs.map(i => { const rv = e.s.reviews.find(r => r.id === i.reviewId); return (
              <tr key={i.id} className="cursor-pointer hover:bg-canvas/70" onClick={() => nav(`/incidents/${i.id}`)}>
                <td><Link className="font-mono font-medium text-accent" to={`/incidents/${i.id}`}>{i.id}</Link><div className="text-[12px] text-muted">Ref {i.reference}</div></td>
                <td className="font-mono">{i.keyId}</td><td><Badge tone={i.severity === 'SEV-1' ? 'red' : 'amber'}>{i.severity}</Badge></td><td>{fmtDateTime(i.at)} · {e.name(i.reportedBy)}</td>
                <td>{i.revocationStatus}</td><td>{rv ? (rv.status === 'done' ? 'Done' : 'Open') : 'Not created'}</td><td><Badge tone={i.status === 'open' ? 'red' : 'neutral'}>{i.status}</Badge></td>
              </tr>); })}</tbody>
          </Table>
        )}
      </Card>
    </>
  );
}

export function IncidentDetail() {
  const { id = '' } = useParams(); const e = useEngine(); const { run } = useRunner(); const me = e.s.actorId;
  const [rationale, setRationale] = React.useState(''); const [ack, setAck] = React.useState(false); const [notes, setNotes] = React.useState('');
  const inc = e.s.incidents.find(i => i.id === id);
  if (!inc) return <Empty title={`Incident ${id} not found`}><Link className="text-accent underline" to="/incidents">Back to incidents</Link></Empty>;
  const k = e.key(inc.keyId)!; const rv = e.s.reviews.find(r => r.id === inc.reviewId);
  const canCommand = e.isIncidentCommander(me);
  const canRun = canCommand || e.isSecurity(me) || e.adminTools(me).includes(k.tool);
  const steps = [
    { label: 'Reported', done: true },
    { label: 'Containment authorized', done: !!inc.decision },
    { label: 'Revocation sent', done: ['sent', 'verified'].includes(inc.revocationStatus) },
    { label: 'Revocation verified', done: inc.revocationStatus === 'verified' },
    { label: 'Independent review', done: rv?.status === 'done' },
  ];
  const events = e.s.audit.filter(a => a.ref === inc.id || (a.ref === k.id && new Date(a.at).getTime() >= new Date(inc.at).getTime())).slice().reverse();
  return (
    <>
      <PageHeader eyebrow={<Link to="/incidents" className="hover:underline">Incident center</Link>} title={<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{inc.id}</span><span className="font-normal text-ink-2">Compromised key {k.id}</span></span>}
        description={<span className="flex flex-wrap items-center gap-2"><Badge tone={inc.severity === 'SEV-1' ? 'red' : 'amber'}>{inc.severity}</Badge><Badge tone={inc.status === 'open' ? 'red' : 'neutral'}>{inc.status === 'open' ? 'Open' : 'Closed'}</Badge><span className="text-[12.5px]">Reference {inc.reference} · reported by {e.name(inc.reportedBy)} {fmtDateTime(inc.at)}</span></span>} />
      <ol className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="Incident progress">
        {steps.map((s, i) => <li key={i} className={cn('flex items-center gap-2 rounded-md border px-3 py-2 text-[12.5px]', s.done ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-line bg-panel text-muted')}>{s.done ? <Check className="size-3.5" /> : <CircleDashed className="size-3.5" />}{s.label}</li>)}
      </ol>
      {inc.revocationStatus === 'failed' && <Callout tone="danger" className="mb-4" title="Revocation failed: the key may still work">{k.tool} did not confirm. Retry below; nothing is reported as contained until verification passes.</Callout>}
      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="1. Containment decision" description="Security or an authorized incident commander decides. Dependencies inform the decision; they can't veto it." />
            <CardBody className="space-y-3">
              {inc.decision ? (
                <Kv items={[['Authorized by', <PersonName id={inc.decision.by} withTitle />], ['When', fmtDateTime(inc.decision.at)], ['Rationale', `“${inc.decision.rationale}”`], ['Dependencies acknowledged', inc.decision.dependencies.join('; ')], ['Note', inc.decision.dependencyNote]]} />
              ) : canCommand ? (
                <>
                  {k.dependsOn && <Callout tone="warn" title="Production depends on this key">{k.dependsOn}. Revoking will break it until a replacement key is issued.</Callout>}
                  <Field label="Decision rationale" htmlFor="rat" required><Textarea id="rat" value={rationale} onChange={ev => setRationale(ev.target.value)} placeholder="For example: key exposed publicly and can sign releases; risk of malicious release outweighs a pause in deploys" data-testid="containment-rationale" /></Field>
                  {k.dependsOn && <label className="flex items-start gap-2 text-[13px]"><input type="checkbox" className="mt-0.5 size-4" checked={ack} onChange={ev => setAck(ev.target.checked)} data-testid="ack-deps" />I reviewed the affected dependencies listed on the right and accept the impact.</label>}
                  <Button variant="danger" data-testid="authorize-containment" onClick={() => run(() => e.authorizeContainment(inc.id, rationale, ack), { title: 'Emergency revocation authorized', body: 'Owner, backup, security and the CTO were notified. Next: send and verify.' })}>Authorize emergency revocation</Button>
                </>
              ) : <Callout tone="neutral" title="Waiting for security or the incident commander">Authorized: {[...D.SECURITY_TEAM, ...D.INCIDENT_COMMANDERS].filter((v, i, a) => a.indexOf(v) === i).map(x => e.name(x)).join(', ')}. Switch persona to continue.</Callout>}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="2. Revoke and verify" description="Simulated: no real credential or external system is changed." action={<KeyStateBadge state={k.state} />} />
            <CardBody className="flex flex-wrap gap-2">
              {!inc.decision && <p className="text-[13px] text-muted">Authorize containment first.</p>}
              {inc.decision && ['containment', 'revocation_pending'].includes(k.state) && canRun && <Button variant="danger" data-testid="inc-send" onClick={() => run(() => e.runRevocation(k.id), { title: 'Revocation step finished', simulated: true })}><Send />Send revocation to {k.tool}</Button>}
              {k.state === 'revocation_sent' && canRun && <Button variant="primary" data-testid="inc-verify" onClick={() => run(() => e.verifyRevocation(k.id), { title: 'Verification finished', simulated: true })}><ShieldCheck />Verify the key no longer authenticates</Button>}
              {k.state === 'revocation_failed' && canRun && <Button variant="danger" data-testid="inc-retry" onClick={() => run(() => e.retryRevocation(k.id), { title: 'Retry finished', simulated: true })}>Retry revocation</Button>}
              {k.state === 'revoked_verified' && <Callout tone="success" className="w-full" title="Revoked and verified">{k.tool} confirms the key no longer authenticates (simulated check).</Callout>}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="3. Independent post-incident review" description="Completed by security, by someone other than the person who authorized containment." />
            <CardBody className="space-y-2 text-[13px]">
              {!rv ? <p className="text-muted">Created when containment is authorized.</p> : rv.status === 'done' ? <p>{e.name(rv.by)}, {fmtDateTime(rv.at)}: “{rv.notes}”</p> : e.isSecurity(me) && inc.decision?.by !== me ? (
                <><Textarea aria-label="Review notes" value={notes} onChange={ev => setNotes(ev.target.value)} placeholder="Root cause, whether the response was right, and follow-ups" data-testid="inc-review-notes" /><Button size="sm" variant="primary" data-testid="inc-complete-review" onClick={() => run(() => e.completeIncidentReview(inc.id, notes), { title: 'Post-incident review completed' })}>Complete review</Button></>
              ) : <p className="text-muted">Due {fmtDateTime(rv.due)}. {inc.decision?.by === me ? 'You authorized containment, so someone else in security must review.' : 'Switch to a security persona who did not authorize containment.'}</p>}
            </CardBody>
          </Card>
          <Card><CardHeader title="Incident timeline" /><CardBody><AuditList entries={events} /></CardBody></Card>
        </div>
        <div className="space-y-5">
          <Card>
            <CardHeader title="Key" action={<Button size="sm" asChild><Link to={`/keys/${k.id}`}>Open key</Link></Button>} />
            <CardBody><Kv items={[['Key', `${k.id} · ${k.name}`], ['Tool', `${k.tool} · ${k.env}`], ['Permissions', k.permissions], ['Owner', <PersonName id={k.ownerId} />], ['Backup', <PersonName id={k.backupId} />], ['Exposure', inc.source]]} /></CardBody>
          </Card>
          <Card>
            <CardHeader title="Affected integrations and downstream impact" description="From the registry's dependency record. Track each one until restored." />
            <CardBody className="space-y-2">
              {inc.impacts.map((im, i) => (
                <div key={i} className="rounded-md border border-line px-3 py-2 text-[13px]" data-testid={`impact-${i}`}>
                  <div className="flex items-center justify-between gap-2"><span className="font-medium">{im.name}</span><Badge tone={im.status === 'restored' ? 'green' : im.status === 'impacted' ? 'red' : im.status === 'replacement requested' ? 'blue' : 'neutral'}>{im.status}</Badge></div>
                  {canCommand && inc.decision && im.status !== 'restored' && (
                    <div className="mt-1.5 flex gap-2">
                      {im.status !== 'replacement requested' && <Button size="sm" variant="ghost" onClick={() => run(() => e.updateImpact(inc.id, i, 'replacement requested'))}>Replacement requested</Button>}
                      <Button size="sm" variant="ghost" onClick={() => run(() => e.updateImpact(inc.id, i, 'restored'))} data-testid={`restore-${i}`}>Mark restored</Button>
                    </div>
                  )}
                </div>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
