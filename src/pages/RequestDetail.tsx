import { AlertTriangle, Ban, Check, HelpCircle, KeyRound, Minimize2, RefreshCw, Siren, X } from 'lucide-react';
import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import * as P from '@/domain/policy';
import * as D from '@/domain/seed';
import type { AccessRequest, Classification, Grant } from '@/domain/types';
import { ApprovalChain, AuditList, PersonName, REQUEST_TYPE_LABEL, RequestStateBadge, RiskBadge, ROLE_LABEL, useRunner } from '@/components/app/domain';
import { Button } from '@/components/ui/button';
import { Badge, Callout, Card, CardBody, CardHeader, Empty, Field, Input, Kv, PageHeader, Select, Textarea } from '@/components/ui/primitives';
import { useEngine } from '@/state/store';
import { fmtDate, fmtDateTime, fmtDuration } from '@/lib/utils';

function GrantCard({ title, grant, risk, tone, testid }: { title: string; grant: Grant | null; risk: Classification | null; tone?: string; testid: string }) {
  const b = grant ? D.BUNDLES.find(x => x.id === grant.bundleId) : null;
  return (
    <div className={`rounded-lg border p-3.5 ${tone ?? 'border-line'}`} data-testid={testid}>
      <div className="text-[12px] font-semibold uppercase tracking-wide text-muted">{title}</div>
      {b ? (
        <>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[14px] font-medium">{b.name}{risk && <RiskBadge level={risk.level} />}</div>
          <div className="mt-0.5 font-mono text-[11.5px] text-ink-2">{b.scopes}</div>
          <div className="mt-1.5 text-[12.5px]">End date: {grant!.endDate ? fmtDate(grant!.endDate) : <span className="font-medium text-rose-700">none</span>}</div>
          {risk && <ul className="mt-1.5 list-disc pl-4 text-[12.5px] text-muted">{risk.reasons.map(r => <li key={r.code}>{r.text}</li>)}</ul>}
        </>
      ) : <div className="mt-1 text-[13px] text-muted">Not applicable</div>}
    </div>
  );
}

function DecisionPanel({ r }: { r: AccessRequest }) {
  const e = useEngine(); const { run } = useRunner(); const me = e.s.actorId;
  const [comment, setComment] = React.useState(''); const [narrowTo, setNarrowTo] = React.useState('');
  const [grantEnd, setGrantEnd] = React.useState('');
  const [view, setView] = React.useState<'web' | 'slack'>('web');
  const step = e.stepFor(r, me);
  if (r.type === 'takeover') {
    if (r.state !== 'takeover_pending' || r.steps[0]?.assignee !== me) return null;
    return (
      <Card className="border-accent ring-1 ring-accent/30">
        <CardHeader title="Your decision: confirm the new owner" description={`${e.name(r.requesterId)} wants to own ${r.keyId}. No new key is created.`} />
        <CardBody className="space-y-3">
          <Field label="Comment (required to reject)" htmlFor="tk-c"><Textarea id="tk-c" value={comment} onChange={ev => setComment(ev.target.value)} /></Field>
          <div className="flex flex-wrap gap-2"><Button variant="primary" data-testid="decide-approve" onClick={() => run(() => e.decide(r.id, 'approve', { comment }), { title: 'Ownership confirmed', body: `${e.name(r.requesterId)} now owns ${r.keyId}.` })}><Check />Confirm owner</Button><Button variant="dangerOutline" onClick={() => run(() => e.decide(r.id, 'decline', { comment }), { title: 'Takeover rejected' })}><X />Reject</Button></div>
        </CardBody>
      </Card>
    );
  }
  if (r.state !== 'in_review') return null;
  if (r.requesterId === me) return <Callout tone="neutral" icon={<Ban />} title="You can't approve your own request" >It was routed to independent approvers{r.steps.some(s => s.note) ? `: ${r.steps.filter(s => s.note).map(s => s.note).join('; ')}` : ''}.</Callout>;
  if (!step) {
    const assigned = r.steps.find(x => x.assignee === me && x.status === 'pending');
    if (assigned) return <Callout tone="neutral" title="Your step opens after stage 1">Security decides once the manager and tool admin have approved.</Callout>;
    return null;
  }
  const canNarrow = P.canModifyScope(step.role) && r.grant;
  const current = r.grant ? D.BUNDLES.find(b => b.id === r.grant!.bundleId) : null;
  const options = D.BUNDLES.filter(b => b.tool === r.tool && b.id !== current?.id && !b.emergencyEligible);
  const narrowB = D.BUNDLES.find(b => b.id === narrowTo);
  const requestHadEnd = !!r.original?.endDate;
  const capDays = narrowB ? P.grantEndCapDays(narrowB, true) : current ? P.grantEndCapDays(current, requestHadEnd) : P.POLICY.endDays.high;
  const narrowRisk = narrowB ? P.classify({ bundle: narrowB, endDate: grantEnd || r.grant?.endDate || P.addDays(e.nowIso(), capDays) }) : null;
  const needsEnd = canNarrow && r.type === 'new' && !r.grant?.endDate;
  const endOpt = grantEnd ? { endDate: grantEnd } : {};
  // One set of actions for both views: the web panel and the simulated Slack card call exactly the same engine method.
  const act = {
    approve: () => run(() => e.decide(r.id, 'approve', { comment, ...(canNarrow ? endOpt : {}) }), { title: 'Approval recorded' }),
    narrow: () => run(() => e.decide(r.id, 'approve_less', { comment, newBundleId: narrowTo, ...endOpt }), { title: 'Approved with less access', body: 'Original request kept on record.' }),
    ask: () => run(() => e.decide(r.id, 'ask', { comment }), { title: 'Question sent', body: 'The decision clock is paused until the requester answers.' }),
    reject: () => run(() => e.decide(r.id, 'decline', { comment }), { title: 'Request rejected' }),
  };
  const narrowField = canNarrow && (
    <Field label="Approve with less access (optional)" htmlFor="narrow" hint="Tool admins and security can reduce access. The original request is kept; central policy re-classifies the grant.">
      <Select id="narrow" value={narrowTo} onChange={ev => setNarrowTo(ev.target.value)} data-testid="narrow-to"><option value="">Keep the requested access</option>{options.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
      {narrowRisk && <div className="mt-1.5 flex items-center gap-2 text-[12.5px]">Grant would be <RiskBadge level={narrowRisk.level} /> {narrowRisk.reasons.map(x => x.text).join('; ')}</div>}
    </Field>
  );
  const endField = canNarrow && r.type === 'new' && (
    <Field label={needsEnd ? 'Granted end date (required)' : 'Granted end date (optional change)'} htmlFor="grant-end"
      hint={needsEnd ? `The request has no end date. It stays on record as High, but the key is never issued without one: at most ${capDays} days.` : `At most ${capDays} days for this access level. Leave empty to keep ${fmtDate(r.grant?.endDate)}.`}>
      <Input id="grant-end" type="date" value={grantEnd} min={P.addDays(e.nowIso(), 1)} max={P.addDays(e.nowIso(), capDays)} onChange={ev => setGrantEnd(ev.target.value)} data-testid="grant-end" />
    </Field>
  );
  const viewToggle = (
    <div className="inline-flex rounded-md border border-line p-0.5 text-[12.5px]" role="tablist" aria-label="Where to decide">
      {(['web', 'slack'] as const).map(v => <button key={v} role="tab" aria-selected={view === v} data-testid={`view-${v}`} onClick={() => setView(v)} className={`rounded px-2.5 py-1 font-medium ${view === v ? 'bg-accent-soft text-accent' : 'text-ink-2'}`}>{v === 'web' ? 'Web' : 'Slack (simulated)'}</button>)}
    </div>
  );
  if (view === 'slack') {
    const reqB = r.original ? D.BUNDLES.find(b => b.id === r.original!.bundleId) : current;
    const shownB = narrowB ?? current;
    const finalRisk = narrowRisk ?? r.risk;
    const end = grantEnd || r.grant?.endDate;
    return (
      <Card className="border-accent ring-1 ring-accent/30" data-testid="decision-panel">
        <CardHeader title={`Your decision as ${ROLE_LABEL[step.role].toLowerCase()}`} description="The same decision, as it would arrive in Slack." action={viewToggle} />
        <CardBody className="space-y-3">
          {e.s.sim.approvalServiceDown && <Callout tone="danger">Approval service unavailable (simulated). Your decision will not be saved.</Callout>}
          <div className="rounded-lg border border-line bg-white p-3.5 font-[system-ui] text-[13.5px] shadow-sm" data-testid="slack-card">
            <div className="mb-2 flex items-center gap-2"><span className="grid size-8 place-items-center rounded bg-teal-700 text-[12px] font-bold text-white">K</span><div><b>Kestrel Access</b> <span className="rounded bg-zinc-100 px-1 text-[10.5px] text-zinc-500">APP</span><div className="text-[11.5px] text-zinc-500">#access-approvals · to {e.name(me)}</div></div></div>
            <p className="mb-2"><b>{e.name(r.requesterId)}</b> requests a <b>{r.tool}</b> key: “{r.purpose}”</p>
            <table className="mb-2 w-full text-[12.5px]"><tbody>
              <tr><td className="w-40 py-0.5 text-zinc-500">Requested</td><td>{reqB?.name ?? '—'} <span className="text-zinc-500">({reqB?.scopes})</span> · <RiskBadge level={(r.originalRisk ?? r.risk).level} /></td></tr>
              <tr><td className="py-0.5 text-zinc-500">{narrowB ? 'You propose' : 'Grant'}</td><td>{shownB?.name ?? '—'} · <RiskBadge level={finalRisk.level} /> <span className="text-zinc-500">{finalRisk.reasons.map(x => x.text).join('; ')}</span></td></tr>
              <tr><td className="py-0.5 text-zinc-500">Owner · backup</td><td>{e.name(r.ownerId)} · {e.name(r.backupId)}</td></tr>
              <tr><td className="py-0.5 text-zinc-500">Ends</td><td>{end ? fmtDate(end) : <span className="text-amber-700">No end date requested: you must set one (max {capDays} days)</span>}</td></tr>
              <tr><td className="py-0.5 text-zinc-500">Your question</td><td>{step.question}</td></tr>
            </tbody></table>
            <div className="space-y-2">
              {narrowField}
              {endField}
              <Field label="Reason (required to narrow, ask or reject)" htmlFor="rat-slack"><Textarea id="rat-slack" value={comment} onChange={ev => setComment(ev.target.value)} data-testid="rationale" rows={2} /></Field>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {narrowTo
                ? <button className="rounded border border-teal-700 bg-teal-700 px-3 py-1 font-semibold text-white" data-testid="decide-narrow" onClick={act.narrow}>Approve with less access</button>
                : <button className="rounded border border-teal-700 bg-teal-700 px-3 py-1 font-semibold text-white" data-testid="decide-approve" onClick={act.approve}>Approve</button>}
              <button className="rounded border border-zinc-300 px-3 py-1 font-semibold" data-testid="decide-ask" onClick={act.ask}>Ask a question</button>
              <button className="rounded border border-rose-300 px-3 py-1 font-semibold text-rose-700" data-testid="decide-reject" onClick={act.reject}>Reject</button>
              <Link className="ml-auto self-center text-[12px] text-sky-700 hover:underline" to={`/requests/${r.id}`} onClick={() => setView('web')}>Open full request</Link>
            </div>
          </div>
          <Callout tone="info" title="Simulated Slack">This card is drawn inside the web app and calls the same decision engine as the web panel; no Slack workspace is involved. A real integration needs a Slack app with interactive messages, verified request signatures, Slack users mapped to company identities (SSO), and the buttons calling the same server-side decision API with an idempotency key.</Callout>
        </CardBody>
      </Card>
    );
  }
  return (
    <Card className="border-accent ring-1 ring-accent/30" data-testid="decision-panel">
      <CardHeader title={`Your decision as ${ROLE_LABEL[step.role].toLowerCase()}`} description={step.question} action={viewToggle} />
      <CardBody className="space-y-3">
        {e.s.sim.approvalServiceDown && <Callout tone="danger">Approval service unavailable (simulated). Your decision will not be saved.</Callout>}
        <Field label="Rationale" htmlFor="rat" hint="Required to reject, ask a question or narrow access. Recorded in the audit trail."><Textarea id="rat" value={comment} onChange={ev => setComment(ev.target.value)} data-testid="rationale" /></Field>
        {narrowField}
        {endField}
        {!canNarrow && step.role === 'manager' && <p className="text-[12.5px] text-muted">Managers confirm the work is real. Changing the access level is the tool admin's call.</p>}
        <div className="flex flex-wrap gap-2">
          {narrowTo
            ? <Button variant="primary" data-testid="decide-narrow" onClick={act.narrow}><Minimize2 />Approve with less access</Button>
            : <Button variant="primary" data-testid="decide-approve" onClick={act.approve}><Check />Approve</Button>}
          <Button data-testid="decide-ask" onClick={act.ask}><HelpCircle />Ask a question</Button>
          <Button variant="dangerOutline" data-testid="decide-reject" onClick={act.reject}><X />Reject</Button>
        </div>
      </CardBody>
    </Card>
  );
}

function EmergencyPanel({ r }: { r: AccessRequest }) {
  const e = useEngine(); const { run } = useRunner(); const me = e.s.actorId;
  if (!['emergency_pending', 'break_glass_available'].includes(r.state)) return null;
  const waited = e.s.now - new Date(r.createdAt).getTime(); const left = P.POLICY.breakGlassAfterMin * 60e3 - waited;
  return (
    <Card className="border-rose-300 ring-1 ring-rose-200" data-testid="emergency-panel">
      <CardHeader title={<span className="flex items-center gap-2"><Siren className="size-4 text-rose-600" />Emergency: {r.incidentId} ({r.severity})</span>} description={`Waiting ${fmtDuration(waited)} for ${e.name(r.oncallId)} (on-call lead).`} />
      <CardBody className="space-y-3 text-[13px]">
        {r.state === 'emergency_pending' && <p>{left > 0 ? `Restricted break-glass opens in ${fmtDuration(left)} if there is no answer.` : 'Break-glass is due.'} Security has been notified.</p>}
        {r.oncallId === me && <Button variant="primary" size="lg" data-testid="oncall-approve" onClick={() => run(() => e.oncallApprove(r.id), { title: 'Emergency access approved', body: '24-hour key issued; security review created.', simulated: true })}><Check />Approve emergency access (one tap)</Button>}
        {r.requesterId === me && r.state === 'break_glass_available' && (
          <Callout tone="danger" title="Break-glass available" action={<Button variant="danger" data-testid="break-glass" onClick={() => run(() => e.breakGlass(r.id), { title: 'Break-glass used', body: 'Restricted bundle, 24-hour expiry. Security was paged and will review.', simulated: true })}>Use break-glass</Button>}>
            The on-call lead did not answer in {P.POLICY.breakGlassAfterMin} minutes. Break-glass grants only the predefined emergency bundle, pages security and is always reviewed.
          </Callout>
        )}
        {r.requesterId === me && r.state === 'emergency_pending' && e.s.sim.approvalServiceDown && <Button variant="dangerOutline" onClick={() => run(() => e.openBreakGlassNow(r.id), { title: 'Break-glass opened early' })}>Approval service down: open break-glass now</Button>}
        {r.requesterId === me && r.state === 'emergency_pending' && !e.s.sim.approvalServiceDown && <p className="text-[12.5px] text-muted">Tip for the demo: open Simulation and advance the clock 15 minutes to see break-glass.</p>}
      </CardBody>
    </Card>
  );
}

export default function RequestDetail() {
  const { id = '' } = useParams(); const e = useEngine(); const { run } = useRunner(); const me = e.s.actorId;
  const [answer, setAnswer] = React.useState(''); const [notes, setNotes] = React.useState('');
  const r = e.req(id);
  if (!r) return <Empty title={`Request ${id} not found`}><Link className="text-accent underline" to="/requests">Back to requests</Link></Empty>;
  if (!e.visibleRequests(me).some(x => x.id === r.id)) return <Empty title="You can't see this request">Requests are visible to the requester, owner, approvers, managers in the reporting line, tool admins and security. Switch persona.</Empty>;
  const k = r.keyId ? e.key(r.keyId) : undefined;
  const narrowed = r.original && r.grant && (r.original.bundleId !== r.grant.bundleId || r.original.endDate !== r.grant.endDate);
  const reviews = e.s.reviews.filter(x => x.reqId === r.id);
  const notifs = e.s.notifications.filter(n => n.ref === r.id).slice().reverse();
  const events = e.s.audit.filter(a => a.ref === r.id || (k && a.ref === k.id && a.type === 'key_registered')).slice().reverse();
  const canSee = e.canSeeJustification(r, me);
  return (
    <>
      <PageHeader eyebrow={<Link to="/requests" className="hover:underline">Requests</Link>}
        title={<span className="flex flex-wrap items-center gap-2"><span className="font-mono">{r.id}</span><span className="font-normal text-ink-2">{REQUEST_TYPE_LABEL[r.type]} · {r.tool}</span></span>}
        description={<span className="flex flex-wrap items-center gap-2"><RequestStateBadge state={r.state} /><RiskBadge level={r.level} />{r.breakGlass && <Badge tone="red">Break-glass</Badge>}<span className="text-[12.5px]">Requested by {e.name(r.requesterId)} · {fmtDateTime(r.createdAt)}</span></span>} />

      <div className="space-y-3">
        {r.state === 'issued' && k && <Callout tone="success" icon={<KeyRound />} title={`${k.id} issued`} action={<Button size="sm" asChild><Link to={`/keys/${k.id}`}>Open key</Link></Button>}>{k.emergency ? `Emergency key: expires ${fmtDateTime(k.expiresAt)}. Nothing extends automatically.` : `Owner ${e.name(k.ownerId)}, backup ${e.name(k.backupId)}, ends ${fmtDate(k.endDate)}.`} The secret is shown once to the owner in the real tool and never stored here (simulated).</Callout>}
        {r.state === 'issued' && r.type === 'renewal' && <Callout tone="success" title="Renewed">The same key continues with a new end date. No new credential was issued.</Callout>}
        {r.state === 'takeover_done' && <Callout tone="success" title={`Ownership of ${r.keyId} transferred`} action={<Button size="sm" asChild><Link to={`/keys/${r.keyId}`}>Open key</Link></Button>}>Duplicate avoided: no new key was created.</Callout>}
        {r.state === 'issuance_failed' && <Callout tone="danger" icon={<AlertTriangle />} title="Approved, but not issued" action={(r.requesterId === me || me === 'ravi' || e.adminTools(me).includes(r.tool)) && <Button size="sm" variant="danger" data-testid="retry-issuance" onClick={() => run(() => e.retryIssuance(r.id), { title: 'Issuance retried', simulated: true })}><RefreshCw />Retry issuing</Button>}>{r.tool} integration was unavailable (attempt {r.issuanceAttempts}). The approval stands; retrying is safe and can't create two keys.</Callout>}
        {r.state === 'rejected' && <Callout tone="danger" title="Rejected">{r.steps.find(s => s.status === 'declined')?.comment}</Callout>}
        {r.state === 'needs_info' && r.question && (
          <Callout tone="warn" title={`${e.name(r.question.by)} asked a question`}>
            “{r.question.text}”
            {r.requesterId === me && <div className="mt-2 space-y-2"><Textarea aria-label="Your answer" value={answer} onChange={ev => setAnswer(ev.target.value)} data-testid="answer" /><Button size="sm" variant="primary" data-testid="send-answer" onClick={() => run(() => e.answerQuestion(r.id, answer), { title: 'Answer sent', body: 'The decision clock restarted.' })}>Send answer</Button></div>}
          </Callout>
        )}
        {r.followUpId && <Callout tone="info" title="Permanent replacement filed automatically">Request <Link className="font-mono text-accent underline" to={`/requests/${r.followUpId}`}>{r.followUpId}</Link> follows the normal route and replaces the emergency key before it expires.</Callout>}
        {r.replacesKeyId && <Callout tone="neutral">Replaces emergency key <Link className="font-mono text-accent underline" to={`/keys/${r.replacesKeyId}`}>{r.replacesKeyId}</Link>.</Callout>}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="space-y-5">
          <EmergencyPanel r={r} />
          <DecisionPanel r={r} />
          {r.type !== 'takeover' && r.type !== 'renewal' && (
            <Card>
              <CardHeader title="Requested and granted access" description={narrowed ? 'Access was reduced. The original request and its risk are kept unchanged.' : 'Granted access matches the request.'} />
              <CardBody className="grid gap-3 md:grid-cols-2">
                <GrantCard testid="original-grant" title="Original request" grant={r.original} risk={r.originalRisk} />
                <GrantCard testid="final-grant" title={r.state === 'issued' ? 'Granted' : 'Grant under review'} grant={r.grant} risk={r.risk} tone={narrowed ? 'border-accent bg-accent-soft/40' : undefined} />
              </CardBody>
            </Card>
          )}
          <Card><CardHeader title="Audit timeline" description="Append-only." /><CardBody><AuditList entries={events} /></CardBody></Card>
        </div>
        <div className="space-y-5">
          <Card><CardHeader title="Approval chain" description={r.emergency ? 'Emergency route' : r.steps.length ? 'Stage 1 runs in parallel; stage 2 (security) follows for High risk.' : undefined} /><CardBody><ApprovalChain r={r} /></CardBody></Card>
          <Card>
            <CardHeader title="Request details" />
            <CardBody>
              <Kv items={[
                ['Requester', <PersonName id={r.requesterId} withTitle />], ['Owner', <PersonName id={r.ownerId} />], ['Backup', <PersonName id={r.backupId} />],
                ['Tool', `${r.tool} · ${r.env}`], ['Criticality', r.criticality],
                ['Justification', canSee ? r.purpose : <span className="text-muted">Visible to the requester, approvers, managers, tool admins and security.</span>],
                ...(r.purposeTag ? [['Job', D.PURPOSE_TAGS[r.purposeTag] ?? r.purposeTag]] as [string, React.ReactNode][] : []),
                ...(r.duplicateOverride ? [['Duplicate override', `${r.duplicateOverride.keyId} exists: “${r.duplicateOverride.reason}”`]] as [string, React.ReactNode][] : []),
                ...(r.answer ? [['Requester answer', `“${r.answer.text}”`]] as [string, React.ReactNode][] : []),
                ...(k ? [['Key', <Link className="font-mono text-accent underline" to={`/keys/${k.id}`}>{k.id}</Link>]] as [string, React.ReactNode][] : r.keyId ? [['Key', <Link className="font-mono text-accent underline" to={`/keys/${r.keyId}`}>{r.keyId}</Link>]] as [string, React.ReactNode][] : []),
              ]} />
            </CardBody>
          </Card>
          {reviews.map(rv => (
            <Card key={rv.id} data-testid={`review-${rv.id}`}>
              <CardHeader title={`Mandatory review ${rv.id}`} description={`${rv.kind} · due ${fmtDateTime(rv.due)} · ${rv.reviewerRule}`} action={<Badge tone={rv.status === 'done' ? 'green' : 'amber'}>{rv.status === 'done' ? 'Done' : 'Open'}</Badge>} />
              <CardBody className="space-y-2 text-[13px]">
                {rv.status === 'done' ? <p>{e.name(rv.by)}, {fmtDateTime(rv.at)}: “{rv.notes}”</p> : e.isSecurity(me) ? (
                  <>
                    <Textarea aria-label="Review notes" value={notes} onChange={ev => setNotes(ev.target.value)} placeholder="What happened, was the access appropriate, and what follows" data-testid="review-notes" />
                    <Button size="sm" variant="primary" data-testid="complete-review" onClick={() => run(() => e.completeReview(rv.id, notes), { title: 'Review completed' })}>Complete review</Button>
                  </>
                ) : <p className="text-muted">Waiting for security. Switch to Aditi Joshi to complete it.</p>}
              </CardBody>
            </Card>
          ))}
          <Card>
            <CardHeader title="Notifications" description={e.s.sim.slackDown ? 'Slack is down: sent by email.' : 'Slack, with email fallback (simulated).'} />
            <CardBody>
              {notifs.length === 0 ? <p className="text-[13px] text-muted">None.</p> : (
                <ul className="space-y-2 text-[12.5px]">{notifs.slice(0, 8).map(n => (
                  <li key={n.id} className="flex items-start justify-between gap-2" data-testid={`notif-${n.status}`}>
                    <span><span className="text-muted">{fmtDateTime(n.at)} · {n.channel} · to {n.to.map(t => e.name(t)).join(', ')}</span><br />{n.subject}</span>
                    {n.status === 'failed' ? <Button size="sm" variant="dangerOutline" onClick={() => run(() => e.retryNotification(n.id))} data-testid="retry-notification">Failed: retry</Button> : <Badge tone="green">Sent</Badge>}
                  </li>))}</ul>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
