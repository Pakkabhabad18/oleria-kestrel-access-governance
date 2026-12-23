import { Lock, RefreshCw } from 'lucide-react';
import * as React from 'react';
import { Link } from 'react-router-dom';
import * as P from '@/domain/policy';
import * as D from '@/domain/seed';
import { TABLE_A } from '@/domain/tableA';
import { RiskBadge, useRunner } from '@/components/app/domain';
import { Button } from '@/components/ui/button';
import { Badge, Callout, Card, CardBody, CardHeader, Input, Kv, PageHeader, Table } from '@/components/ui/primitives';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useEngine } from '@/state/store';
import { fmtDate } from '@/lib/utils';

function Locked() { return <Badge tone="neutral"><Lock className="size-3" />Central policy, read-only</Badge>; }

function BundleRow({ id }: { id: string }) {
  const e = useEngine(); const { run } = useRunner();
  const b = D.BUNDLES.find(x => x.id === id)!; const label = e.s.bundleLabels[b.id] ?? b.catalogLabel ?? '';
  const [val, setVal] = React.useState(label);
  const lv = P.classify({ bundle: b, endDate: '2099-01-01' }).level; const mine = e.adminTools(e.s.actorId).includes(b.tool);
  return (
    <tr data-testid={`bundle-row-${b.id}`}>
      <td><div className="font-medium">{b.name}</div><div className="font-mono text-[11.5px] text-muted">{b.scopes}</div></td>
      <td>{b.tool}</td>
      <td><RiskBadge level={lv} /><div className="mt-1 text-[11.5px] text-muted">{[b.admin && 'admin', b.sensitive && 'sensitive', b.orgWide && 'org-wide', b.write && 'write'].filter(Boolean).join(', ') || 'read-only'}</div></td>
      <td>{b.preapproved ? <Badge tone="green">Pre-approved</Badge> : b.emergencyEligible ? <Badge tone="amber">Emergency eligible</Badge> : '—'}</td>
      <td className="min-w-[220px]">{mine ? <div className="flex gap-1.5"><Input aria-label={`Catalog label for ${b.name}`} value={val} onChange={ev => setVal(ev.target.value)} className="h-8" data-testid={`label-${b.id}`} /><Button size="sm" onClick={() => run(() => e.setBundleLabel(b.id, val), { title: 'Label saved', body: `Risk is still ${lv.toUpperCase()}: labels never change central policy.` })} data-testid={`save-label-${b.id}`}>Save</Button></div> : <span className="text-[13px]">{label || <span className="text-muted">—</span>}</span>}</td>
    </tr>
  );
}

export default function Governance() {
  const e = useEngine(); const { run } = useRunner(); const s = e.s;
  const f = P.workbookFacts(TABLE_A);
  const highByRule = TABLE_A.filter(k => k.admin || k.sensitive || k.orgWide).length;
  const legacy = s.findings.filter(x => x.queue === 'legacy'); const bypass = s.findings.filter(x => x.queue === 'bypass');
  const FindingTable = ({ rows, empty }: { rows: typeof legacy; empty: string }) => rows.length === 0 ? <p className="px-4 py-6 text-[13px] text-muted">{empty}</p> : (
    <Table>
      <thead><tr><th>Key</th><th>Wave</th><th>Finding</th><th>Accountable</th><th>Recommended action</th><th>Due</th><th>Status</th></tr></thead>
      <tbody>{rows.map(x => (
        <tr key={x.id}>
          <td>{x.foundKey ? <><span className="font-mono">{x.keyId}</span><div className="text-[12px] text-muted">{x.foundKey.tool} · {x.foundKey.name} · by {x.foundKey.createdBy}</div></> : <Link className="font-mono text-accent" to={`/keys/${x.keyId}`}>{x.keyId}</Link>}</td>
          <td>{x.wave ?? '—'}</td><td className="max-w-[260px]">{x.finding}{x.stale && <div><Badge tone="amber">Stale inventory: not acted on</Badge></div>}</td><td>{e.name(x.accountableId)}</td><td className="max-w-[260px] text-[12.5px]">{x.action}</td><td className="whitespace-nowrap">{x.due ? fmtDate(x.due) : '—'}</td><td><Badge tone={x.status === 'open' ? 'amber' : 'green'}>{x.status}</Badge></td>
        </tr>))}</tbody>
    </Table>
  );
  return (
    <>
      <PageHeader title="Governance and policy" description="Central rules apply to every tool. Bundle admins curate their catalog and labels, but can never change how risk is classified." />
      <Tabs defaultValue="rules">
        <TabsList>
          <TabsTrigger value="rules">Risk rules</TabsTrigger><TabsTrigger value="bundles">Bundles</TabsTrigger><TabsTrigger value="lifecycle">Expiry and lifecycle</TabsTrigger>
          <TabsTrigger value="emergency">Emergency policy</TabsTrigger><TabsTrigger value="recon" data-testid="tab-recon">Reconciliation and queues</TabsTrigger><TabsTrigger value="evidence">Routing evidence</TabsTrigger>
        </TabsList>
        <TabsContent value="rules" className="space-y-5">
          <Card>
            <CardHeader title="Risk classification" description="Applied to what is actually granted. The original request and its risk are always kept." action={<Locked />} />
            <CardBody className="grid gap-4 md:grid-cols-3 text-[13px]">
              <div><div className="mb-1.5 flex items-center gap-2"><RiskBadge level="high" /></div><p>Any one of:</p><ul className="mt-1 list-disc pl-4">{P.HIGH_RULES.map(r => <li key={r.code}>{r.text}</li>)}</ul><p className="mt-2 text-muted">Manager + tool admin, then security. End date at most {P.POLICY.endDays.high} days.</p></div>
              <div><div className="mb-1.5"><RiskBadge level="standard" /></div><p>Anything that can write, or read outside a pre-approved bundle, with no High condition.</p><p className="mt-2 text-muted">Manager and tool admin in parallel. End date at most {P.POLICY.endDays.standard} days.</p></div>
              <div><div className="mb-1.5"><RiskBadge level="low" /></div><p>A pre-approved, read-only bundle on non-sensitive data, with an end date.</p><p className="mt-2 text-muted">Issued instantly; manager and tool admin told. End date at most {P.POLICY.endDays.low} days.</p></div>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Guardrails" action={<Locked />} />
            <CardBody><ul className="grid gap-2 text-[13px] md:grid-cols-2">
              {['No one approves their own request. Routing skips the requester and anyone already deciding; with no independent approver, it escalates to security.', 'Central policy overrides bundle configuration. Labels are display text only.', 'Both the original request and the final grant are kept, each with its own risk.', 'No automatic extension. Expired is not revoked: revocation must be verified.', 'Critical keys and keys with unresolved dependencies are never switched off automatically.', 'Dormant keys go to the tool admin for a decision; nothing is suspended automatically.', 'Emergency fallback only for predefined emergency bundles, always independently reviewed.', 'Emergency revocation needs authorization, a rationale, verification and an independent review.', 'Secrets are never stored or shown; text that looks like a credential is blocked.'].map((t, i) => <li key={i} className="flex gap-2"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" />{t}</li>)}
            </ul></CardBody>
          </Card>
        </TabsContent>
        <TabsContent value="bundles">
          <Card>
            <CardHeader title="Catalog bundles" description={e.adminTools(s.actorId).length ? `You administer ${e.adminTools(s.actorId).join(', ')}: you can edit catalog labels for those bundles. Risk stays as central policy computes it.` : 'Tool admins edit their own bundle labels. Switch to Neha Kapoor (GitHub admin) to try relabelling the admin bundle.'} />
            <Table><thead><tr><th>Bundle</th><th>Tool</th><th>Central risk</th><th>Route</th><th>Catalog label (bundle admin)</th></tr></thead><tbody>{D.BUNDLES.map(b => <BundleRow key={b.id} id={b.id} />)}</tbody></Table>
          </Card>
        </TabsContent>
        <TabsContent value="lifecycle">
          <Card>
            <CardHeader title="Expiry, renewal and dormancy" action={<Locked />} />
            <CardBody><Kv items={[
              ['Maximum end date', `Low and Standard ${P.POLICY.endDays.standard} days; High ${P.POLICY.endDays.high} days; Emergency ${P.POLICY.emergencyHours} hours`],
              ['Renewal reminder', `${P.POLICY.renewalReminderDays} days before the end date, to owner and backup`],
              ['Renewal grace', `If renewal is pending at the end date, the key stays on for up to ${P.POLICY.renewalGraceDays} days`],
              ['At the end date with no renewal', '5-day grace with reminders. After the grace: critical or production-dependent keys become "Renewal overdue" and stay on; the renewal decision is escalated to the security list and the owner, manager and tool admin are notified. Other keys: "Expired, not revoked" until revocation is verified. A critical production key is never switched off silently.'],
              ['Automatic extension', 'Never'],
              ['Dormant: owner first', `No use for ${P.POLICY.dormantDays} days: the owner is asked "Still needed?" and has ${P.POLICY.dormantOwnerResponseDays} calendar days to answer. Yes needs a justification, is recorded as an attestation and returns the key to Active.`],
              ['Dormant: tool admin decides', `Owner says not needed: the tool admin checks dependencies, then keeps it or plans revocation. No answer in ${P.POLICY.dormantOwnerResponseDays} days: escalated to the tool admin for an explicit keep or revoke decision. No valid owner (or the owner left): straight to the tool admin and the responsible manager. An owner who is also the only admin can't keep their own key; security decides. Never switched off automatically; every step is in the audit trail.`],
              ['Owner leaves', 'Backup becomes owner. With no backup: ownership unresolved, held by their manager, key stays on, tool admin finds an owner.'],
              ['Escalation', `No answer in ${P.POLICY.escalateAfterHours} working hours: backup approver. Over ${P.POLICY.securityListAfterHours} working hours (one working day): security's stuck-requests list. Working hours: ${P.POLICY.workday.days}, ${P.POLICY.workday.startHour}:00–${P.POLICY.workday.endHour}:00 ${P.POLICY.workday.timeZone}; no public-holiday calendar in this demo. The ${P.POLICY.breakGlassAfterMin}-minute emergency timer counts elapsed minutes.`],
            ]} /></CardBody>
          </Card>
        </TabsContent>
        <TabsContent value="emergency">
          <Card>
            <CardHeader title="Emergency access and emergency revocation" action={<Locked />} />
            <CardBody><Kv items={[
              ['Eligible bundles', D.BUNDLES.filter(b => b.emergencyEligible).map(b => `${b.tool}: ${b.name}`).join('; ')],
              ['Requires', 'An open incident reference from the incident tool, a justification and a backup'],
              ['Approval', `One tap by the on-call lead (${e.name(D.ON_CALL.primary)}, or ${e.name(D.ON_CALL.secondary)} if the requester is primary). Security notified at once.`],
              ['Timeout', `No answer in ${P.POLICY.breakGlassAfterMin} minutes, or approval service down: restricted break-glass for the requester, security paged`],
              ['Lifetime', `${P.POLICY.emergencyHours} hours. A permanent request is filed automatically. Extension only by a tool admin, 24 hours at a time.`],
              ['Review', 'Mandatory, by security, independent of requester and approver, due in 2 days'],
              ['Emergency revocation', `Security or an incident commander (${D.INCIDENT_COMMANDERS.map(x => e.name(x)).join(', ')}) may revoke despite production dependencies, recording the rationale and affected dependencies. Then send, verify and an independent post-incident review.`],
            ]} /></CardBody>
          </Card>
        </TabsContent>
        <TabsContent value="recon" className="space-y-5">
          <Callout tone="info" title="Two separate queues" action={<Button size="sm" onClick={() => run(() => e.runReconciliation(), { title: 'Reconciliation finished', body: 'Findings were queued. Nothing was disabled.', simulated: true })} data-testid="run-recon"><RefreshCw />Run monthly reconciliation</Button>}>
            Legacy remediation works through the {TABLE_A.length} pre-launch keys in risk waves (1: critical with no owner, 2: admin with no owner, 3: dormant with no owner); the full 600 are never queued at once. The bypass queue holds keys created outside the request process after launch. Last run: {fmtDate(s.lastSweep)}.
          </Callout>
          <Card><CardHeader title={`Post-launch bypass queue (${bypass.length})`} description="Keys found in a tool that were never requested here. A person contacts the creator; nothing is disabled automatically." /><FindingTable rows={bypass} empty="No bypass keys found yet. Run the monthly reconciliation." /></Card>
          <Card><CardHeader title={`Legacy remediation queue (${legacy.length})`} description="Risk-prioritised waves from the launch baseline." /><FindingTable rows={legacy.slice().sort((a, b) => (a.wave ?? 9) - (b.wave ?? 9))} empty="No legacy findings." /></Card>
        </TabsContent>
        <TabsContent value="evidence">
          <Card>
            <CardHeader title="How many requests will reach security?" description="Evidence from the 35-key workbook sample (Table A), as of 21 Dec 2026." />
            <CardBody className="space-y-3 text-[13px]">
              <Table>
                <thead><tr><th>Definition</th><th>Keys</th><th>Share</th><th>At 40 new keys a month</th></tr></thead>
                <tbody>
                  <tr><td>High by access, workbook risk column: admin or sensitive data</td><td>{f.highAccess} of {f.n}</td><td>{f.highAccessPct}%</td><td>about {Math.round(40 * f.highAccess / f.n)}</td></tr>
                  <tr><td>High by access, central rule: admin, sensitive data or org-wide (adds K-009, K-014)</td><td>{highByRule} of {f.n}</td><td>{Math.round(highByRule / f.n * 100)}%</td><td>about {Math.round(40 * highByRule / f.n)}</td></tr>
                  <tr><td>High by current policy, as legacy keys stand today (none has an end date)</td><td>{f.n} of {f.n}</td><td>100%</td><td>Not a forecast: every issued key gets an end date</td></tr>
                </tbody>
              </Table>
              <p><b>Projected High request volume</b> is the last column of the two "by access" rows: about {Math.round(40 * f.highAccess / f.n)}–{Math.round(40 * highByRule / f.n)} a month, an illustrative estimate for new requests that have an end date. An "under 10%" security share is not supported by this sample. Least-privilege recommendations should narrow some of these before they reach security. Proposal: measure the High share and the narrowing rate for two months after launch, then set the target. <Badge tone="violet">Illustrative</Badge></p>
              <p className="text-muted">Assumption: new requests resemble existing keys. The sample is mock data of 35 keys, not the 600 discovered.</p>
            </CardBody>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}
