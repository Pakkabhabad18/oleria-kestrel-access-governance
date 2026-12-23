import { AlertTriangle, ArrowRight, CheckCircle2, Copy, Lightbulb, ShieldAlert, Siren, Sparkles } from 'lucide-react';
import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import * as P from '@/domain/policy';
import * as D from '@/domain/seed';
import type { Bundle, Criticality } from '@/domain/types';
import { ActionDialog } from '@/components/app/ActionDialog';
import { PersonName, RiskBadge, ROLE_LABEL, useRunner } from '@/components/app/domain';
import { Button } from '@/components/ui/button';
import { Badge, Callout, Card, CardBody, CardHeader, Field, Input, PageHeader, Select, Textarea } from '@/components/ui/primitives';
import { useEngine } from '@/state/store';
import { cn, fmtDate } from '@/lib/utils';

const newClientId = () => 'c-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const TOOLS = [...new Set(D.BUNDLES.map(b => b.tool))];

export default function NewRequest() {
  const [sp] = useSearchParams();
  return sp.get('mode') === 'emergency' ? <EmergencyForm /> : <StandardForm />;
}

function useActivePeople() { const e = useEngine(); return e.s.people.filter(p => p.status === 'active'); }

function StandardForm() {
  const e = useEngine(); const nav = useNavigate(); const [sp] = useSearchParams(); const { run, error, setError } = useRunner();
  const me = e.s.actorId; const people = useActivePeople();
  const nowIso = e.nowIso();
  const [tool, setTool] = React.useState(sp.get('tool') && TOOLS.includes(sp.get('tool')!) ? sp.get('tool')! : '');
  const [bundleId, setBundleId] = React.useState('');
  const [original, setOriginal] = React.useState<{ bundleId: string; endDate: string | null } | null>(null);
  const [purposeTag, setPurposeTag] = React.useState('');
  const [purpose, setPurpose] = React.useState('');
  const [ownerId, setOwnerId] = React.useState(me);
  const [backupId, setBackupId] = React.useState('');
  const [noEnd, setNoEnd] = React.useState(false);
  const [endDate, setEndDate] = React.useState('');
  const [env, setEnv] = React.useState('prod');
  const [criticality, setCriticality] = React.useState<Criticality>('Normal');
  const [override, setOverride] = React.useState('');
  const [tk, setTk] = React.useState({ backupId: '', reason: '' });
  const [touched, setTouched] = React.useState(false);
  const clientId = React.useRef(newClientId());
  React.useEffect(() => { setOwnerId(me); }, [me]);

  const bundles = D.BUNDLES.filter(b => b.tool === tool && !b.emergencyEligible);
  const bundle = D.BUNDLES.find(b => b.id === bundleId);
  const label = (b: Bundle) => e.s.bundleLabels[b.id] ?? b.catalogLabel;
  const effectiveEnd = noEnd ? null : (endDate || null);
  const risk = bundle ? P.classify({ bundle: { ...bundle, catalogLabel: label(bundle) }, endDate: effectiveEnd }) : null;
  const maxDays = risk ? P.maxEndDays(risk.level === 'high' ? 'high' : 'standard') : 90;
  const maxDate = P.addDays(nowIso, maxDays);
  React.useEffect(() => { if (bundle && !endDate && !noEnd) setEndDate(P.defaultEndDate(P.classify({ bundle, endDate: '2099-01-01' }).level === 'high' ? 'high' : 'standard', nowIso)); }, [bundle?.id]); // eslint-disable-line
  const endErr = bundle ? P.validateEndDate(effectiveEnd, bundle, nowIso) : null;
  const purposeIssues = P.checkPurpose(purpose, D.SECRET_PATTERN);
  const backupErr = P.validateBackup(e.s.people, ownerId, backupId || null);
  const ownerErr = P.validateOwner(e.s.people, ownerId);
  const dups = bundle ? P.findDuplicates(bundle, purposeTag || null, e.s.keys, me) : [];
  const takeoverable = dups.find(d => d.kind === 'same_job');
  const narrower = (bundle?.narrower ?? []).map(id => D.BUNDLES.find(b => b.id === id)!).filter(Boolean);
  const route = risk && risk.level !== 'low' ? P.routeFor(risk.level, { people: e.s.people, tools: D.TOOLS, securityTeam: D.SECURITY_TEAM, requesterId: me, toolId: tool, at: nowIso }) : [];
  const origBundle = original ? D.BUNDLES.find(b => b.id === original.bundleId) : null;
  const origRisk = origBundle ? P.classify({ bundle: origBundle, endDate: original!.endDate }) : null;
  const needsOverride = dups.some(d => d.kind === 'same_job') && risk?.level === 'low';
  const errors = { tool: !tool ? 'Choose a tool.' : null, bundle: !bundle ? 'Choose the access you need.' : null, purpose: purposeIssues.find(x => x.level === 'error')?.text ?? null, owner: ownerErr, backup: backupErr, end: endErr, tag: bundle?.purposeTags && !purposeTag ? 'Choose the job this key will do.' : null };
  const invalid = Object.values(errors).some(Boolean);

  const pickBundle = (id: string) => { setBundleId(id); setOriginal(null); setPurposeTag(''); setError(null); };
  const acceptNarrower = (b: Bundle) => { setOriginal({ bundleId: bundle!.id, endDate: effectiveEnd }); setBundleId(b.id); setNoEnd(false); setEndDate(P.defaultEndDate(P.classify({ bundle: b, endDate: '2099-01-01' }).level === 'high' ? 'high' : 'standard', nowIso)); };
  const submit = () => {
    setTouched(true); if (invalid) return;
    const r = run(() => e.submitRequest({ clientId: clientId.current, requesterId: me, ownerId, backupId, bundleId, endDate: effectiveEnd, env, purpose, criticality, purposeTag: purposeTag || null,
      originalBundleId: original?.bundleId, originalEndDate: original ? original.endDate : undefined, duplicateOverride: override.trim() && takeoverable ? { keyId: takeoverable.key.id, reason: override.trim() } : null }),
      { title: 'Request submitted' });
    if (r.ok && r.value) nav(`/requests/${r.value.id}`);
  };
  const err = (k: keyof typeof errors) => touched ? errors[k] : null;

  return (
    <>
      <PageHeader title="Request access" description="Tell us the job, not the scopes. The catalog recommends the smallest access that does it, risk is computed by central policy, and every key gets a named owner, a backup and an end date."
        actions={<Button variant="dangerOutline" onClick={() => nav('/requests/new?mode=emergency')} data-testid="go-emergency"><Siren />Production emergency</Button>} />
      {error && <Callout tone="warn" className="mb-4" title="Not submitted" action={<Button size="sm" onClick={submit} data-testid="retry-submit">Retry</Button>}>{error} Your answers are kept.</Callout>}
      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="1. What do you need?" />
            <CardBody className="space-y-4">
              <Field label="Tool" htmlFor="tool" required error={err('tool')}>
                <Select id="tool" value={tool} onChange={ev => { setTool(ev.target.value); pickBundle(''); }} data-testid="tool"><option value="">Choose a tool</option>{TOOLS.map(t => <option key={t}>{t}</option>)}</Select>
              </Field>
              {tool && (
                <fieldset>
                  <legend className="mb-1.5 text-[13px] font-medium">Access (catalog bundle)<span className="ml-0.5 text-rose-600">*</span></legend>
                  <div className="space-y-2" role="radiogroup">
                    {bundles.map(b => {
                      const lv = P.classify({ bundle: b, endDate: '2099-01-01' }).level;
                      return (
                        <label key={b.id} className={cn('flex cursor-pointer gap-3 rounded-lg border p-3 hover:border-line-2', bundleId === b.id ? 'border-accent bg-accent-soft/50 ring-1 ring-accent' : 'border-line')} data-testid={`bundle-${b.id}`}>
                          <input type="radio" name="bundle" className="mt-1 accent-[#0f766e]" checked={bundleId === b.id} onChange={() => pickBundle(b.id)} />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5 text-[13.5px] font-medium">{b.name}<RiskBadge level={lv} />{b.preapproved && <Badge tone="green">Pre-approved</Badge>}{label(b) && <Badge tone="neutral" title="Catalog labels are set by bundle admins and never change risk">Label: {label(b)}</Badge>}</span>
                            <span className="block text-[12.5px] text-muted">{b.job} · <span className="font-mono text-[11.5px]">{b.scopes}</span></span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {err('bundle') && <p className="mt-1.5 text-[12.5px] text-rose-700" role="alert">{errors.bundle}</p>}
                </fieldset>
              )}
              {bundle?.purposeTags && (
                <Field label="Which job will it do?" htmlFor="tag" required error={err('tag')} hint="Used to find existing keys that already do this job.">
                  <Select id="tag" value={purposeTag} onChange={ev => setPurposeTag(ev.target.value)} data-testid="purpose-tag"><option value="">Choose a job</option>{bundle.purposeTags.map(t => <option key={t} value={t}>{D.PURPOSE_TAGS[t]}</option>)}</Select>
                </Field>
              )}
            </CardBody>
          </Card>

          {bundle && narrower.length > 0 && (
            <Callout tone="info" icon={<Lightbulb />} title="Least-privilege recommendation" className="border-sky-300">
              <p>This bundle is broader than most jobs need. These do common jobs with less access:</p>
              <div className="mt-2 space-y-2">
                {narrower.map(n => { const lv = P.classify({ bundle: n, endDate: P.defaultEndDate('standard', nowIso) }).level; return (
                  <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-sky-200 bg-white px-3 py-2">
                    <div className="text-[13px]"><span className="font-medium">{n.name}</span> <RiskBadge level={lv} /><div className="text-[12px] text-muted">{n.scopes}</div></div>
                    <Button size="sm" variant="primary" onClick={() => acceptNarrower(n)} data-testid={`use-${n.id}`}>Use this instead</Button>
                  </div>); })}
              </div>
            </Callout>
          )}

          {dups.length > 0 && (
            <Card className="border-amber-300">
              <CardHeader title={<span className="flex items-center gap-2"><Copy className="size-4 text-amber-700" />Existing keys found for this access</span>} description="Reusing or taking over an existing key avoids a duplicate credential." />
              <CardBody className="space-y-2.5">
                {dups.map(d => (
                  <div key={d.key.id} className="rounded-md border border-line p-3 text-[13px]" data-testid={`dup-${d.key.id}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div><Link to={`/keys/${d.key.id}`} className="font-mono font-medium text-accent hover:underline">{d.key.id}</Link> · {d.key.name} <Badge tone={d.kind === 'same_job' ? 'amber' : 'neutral'}>{d.text}</Badge></div>
                    </div>
                    <div className="mt-1 grid gap-x-4 text-[12.5px] text-ink-2 sm:grid-cols-2">
                      <span>Owner: {d.key.ownerId ? <PersonName id={d.key.ownerId} /> : <span className="font-medium text-amber-800">none</span>}</span>
                      <span>Last used: {d.key.lastUsed ? fmtDate(d.key.lastUsed) : 'never'}</span>
                      <span className="sm:col-span-2">Depends on it: {d.key.dependsOn || 'none recorded'}</span>
                    </div>
                    {d.kind === 'same_job' && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        <ActionDialog testid="takeover" title={`Take over ${d.key.id}`} description={`You become the owner of the existing key; no new credential is created. ${e.s.people.find(p => e.adminTools(p.id).includes(d.key.tool))?.name ?? 'The tool admin'} confirms.`} confirmLabel="Request takeover"
                          trigger={open => <Button size="sm" variant="primary" onClick={open} data-testid={`takeover-${d.key.id}`}>{d.key.ownerId ? `Ask to reuse ${d.key.id}` : `Take over ${d.key.id}`}</Button>}
                          onConfirm={() => { const r = run(() => e.requestTakeover({ keyId: d.key.id, backupId: tk.backupId || null, reason: tk.reason, clientId: clientId.current + '-tk' }), { title: 'Takeover requested', body: 'No new key will be issued.' }); if (r.ok && r.value) nav(`/requests/${r.value.id}`); return r.ok; }}>
                          <Field label="Your backup for this key" htmlFor="tk-b" required><Select id="tk-b" value={tk.backupId} onChange={ev => setTk({ ...tk, backupId: ev.target.value })} data-testid="tk-backup"><option value="">Choose a person</option>{people.filter(p => p.id !== me).map(p => <option key={p.id} value={p.id}>{p.name} · {p.title}</option>)}</Select></Field>
                          <Field label="Why you should own it" htmlFor="tk-r" required><Textarea id="tk-r" value={tk.reason} onChange={ev => setTk({ ...tk, reason: ev.target.value })} placeholder="For example: Marketing Ops runs the HubSpot lead sync" data-testid="tk-reason" /></Field>
                        </ActionDialog>
                      </div>
                    )}
                  </div>
                ))}
                {takeoverable && <Field label="Still need a new key? Say why the existing one won't do" htmlFor="ovr" hint="A person reviews it; a duplicate is never auto-approved."><Input id="ovr" value={override} onChange={ev => setOverride(ev.target.value)} data-testid="dup-override" /></Field>}
              </CardBody>
            </Card>
          )}

          {bundle && (
            <Card>
              <CardHeader title="2. Why, who and how long" />
              <CardBody className="space-y-4">
                <Field label="Business justification" htmlFor="purpose" required error={err('purpose')} warn={purposeIssues.find(x => x.level === 'warn')?.text} hint="Which system will use the key, and what it does. Never paste a secret.">
                  <Textarea id="purpose" value={purpose} onChange={ev => setPurpose(ev.target.value)} placeholder="For example: Weekly renewal dashboard in Looker reads accounts and opportunities" data-testid="purpose" aria-invalid={!!err('purpose')} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Named owner" htmlFor="owner" required error={err('owner')} hint="Accountable for the key. Usually you.">
                    <Select id="owner" value={ownerId} onChange={ev => setOwnerId(ev.target.value)} data-testid="owner">{people.map(p => <option key={p.id} value={p.id}>{p.name}{p.id === me ? ' (you)' : ''}</option>)}</Select>
                  </Field>
                  <Field label="Backup owner" htmlFor="backup" required error={err('backup')} hint="Takes over if the owner leaves or is away.">
                    <Select id="backup" value={backupId} onChange={ev => setBackupId(ev.target.value)} data-testid="backup" aria-invalid={!!err('backup')}><option value="">Choose a person</option>{people.filter(p => p.id !== ownerId).map(p => <option key={p.id} value={p.id}>{p.name} · {p.title}</option>)}</Select>
                  </Field>
                  <Field label="End date" htmlFor="end" required error={touched || endDate ? errors.end : null} hint={noEnd ? 'No end date makes the request High risk.' : `Policy maximum: ${maxDays} days (${fmtDate(maxDate)}). No automatic extension.`}>
                    <Input id="end" type="date" value={noEnd ? '' : endDate} min={nowIso.slice(0, 10)} max={maxDate} disabled={noEnd} onChange={ev => setEndDate(ev.target.value)} data-testid="end-date" />
                    <label className="mt-1.5 flex items-center gap-2 text-[12.5px] text-ink-2"><input type="checkbox" checked={noEnd} onChange={ev => setNoEnd(ev.target.checked)} data-testid="no-end" />No end date</label>
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Environment" htmlFor="env"><Select id="env" value={env} onChange={ev => setEnv(ev.target.value)}><option value="prod">Production</option><option value="staging">Staging</option><option value="dev">Development</option></Select></Field>
                    <Field label="Business criticality" htmlFor="crit" hint="Critical keys are never switched off automatically."><Select id="crit" value={criticality} onChange={ev => setCriticality(ev.target.value as Criticality)} data-testid="criticality"><option>Normal</option><option>Critical</option></Select></Field>
                  </div>
                </div>
              </CardBody>
            </Card>
          )}
        </div>

        <div className="space-y-5 xl:sticky xl:top-20 xl:self-start">
          <Card>
            <CardHeader title="Risk preview" description="Computed live by central policy. Bundle labels can't change it." />
            <CardBody className="space-y-3 text-[13px]" data-testid="risk-preview">
              {!risk ? <p className="text-muted">Choose a tool and access to see the risk and who decides.</p> : (
                <>
                  {origRisk && origBundle && (
                    <div className="rounded-md border border-line bg-canvas px-3 py-2">
                      <div className="text-[12px] font-medium text-muted">Original request (kept on record)</div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2"><span className="line-through decoration-slate-400">{origBundle.name}</span><RiskBadge level={origRisk.level} /></div>
                      <div className="text-[12px] text-muted">{origRisk.reasons.map(x => x.text).join('; ')}</div>
                    </div>
                  )}
                  <div className="flex items-center gap-2">{origRisk && <ArrowRight className="size-4 text-muted" />}<RiskBadge level={risk.level} className="text-[12.5px]" /><span className="font-medium">{bundle!.name}</span></div>
                  <ul className="space-y-1">{risk.reasons.map(r => <li key={r.code} className="flex gap-2">{risk.level === 'high' ? <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-rose-600" /> : <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />}{r.text}</li>)}</ul>
                  {risk.ignoredLabel && <p className="text-[12.5px] text-muted">Catalog label “{risk.ignoredLabel}” is shown for information only and was ignored by policy.</p>}
                  <div className="border-t border-line pt-3">
                    <div className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted">Who decides</div>
                    {risk.level === 'low' && !needsOverride ? <p className="flex gap-2"><Sparkles className="mt-0.5 size-3.5 text-accent" />Pre-approved: issued as soon as you submit. Your manager and the tool admin are told.</p> : (
                      <ol className="space-y-1.5" data-testid="route-preview">{(route.length ? route : P.routeFor('standard', { people: e.s.people, tools: D.TOOLS, securityTeam: D.SECURITY_TEAM, requesterId: me, toolId: tool, at: nowIso })).map((st, i) => <li key={i}><span className="font-medium">{ROLE_LABEL[st.role]}</span> · {e.name(st.assignee)} <span className="text-muted">(stage {st.stage})</span>{st.note && <div className="text-[12px] text-muted">{st.note}</div>}</li>)}</ol>
                    )}
                    {risk.level !== 'low' && <p className="mt-2 text-[12px] text-muted">Manager and tool admin are asked at the same time. You never approve your own request. No answer in 4 hours moves it to a backup approver.</p>}
                  </div>
                </>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardBody className="space-y-3">
              {touched && invalid && <Callout tone="danger" title="Fix the highlighted fields">{Object.values(errors).filter(Boolean).join(' ')}</Callout>}
              {takeoverable && !override.trim() && <Callout tone="warn" icon={<AlertTriangle />}>{takeoverable.key.id} already does this job. Take it over, or say why a new key is needed.</Callout>}
              <Button variant="primary" size="lg" className="w-full" onClick={submit} disabled={!!takeoverable && !override.trim()} data-testid="submit">Submit request</Button>
              <p className="text-[12px] text-muted">Submitting records the request in the audit trail. Keys are simulated; no real credential is created.</p>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

function EmergencyForm() {
  const e = useEngine(); const nav = useNavigate(); const { run, error } = useRunner(); const people = useActivePeople(); const me = e.s.actorId;
  const [inc, setInc] = React.useState(''); const [just, setJust] = React.useState(''); const [backupId, setBackupId] = React.useState('');
  const eligible = D.BUNDLES.filter(b => b.emergencyEligible);
  const [bundleId, setBundleId] = React.useState(eligible[0]?.id ?? '');
  const clientId = React.useRef(newClientId());
  const oc = P.onCallFor(D.ON_CALL, e.s.people, me);
  const known = D.PRODUCTION_INCIDENTS.find(i => i.id === inc.trim().toUpperCase());
  const submit = () => { const r = run(() => e.submitEmergency({ incidentId: inc, justification: just, bundleId, clientId: clientId.current, backupId: backupId || null }), { title: 'Emergency request sent', body: `${e.name(oc.id)} was paged. Security was notified.` }); if (r.ok && r.value) nav(`/requests/${r.value.id}`); };
  return (
    <>
      <PageHeader eyebrow={<Link to="/requests/new" className="hover:underline">Request access</Link>} title={<span className="flex items-center gap-2"><Siren className="size-5 text-rose-600" />Production emergency access</span>}
        description="For an open production incident only. Limited to predefined emergency bundles, expires after 24 hours, never extends automatically, and is always reviewed by security." />
      {error && <Callout tone="warn" className="mb-4" title="Not sent" action={<Button size="sm" onClick={submit}>Retry</Button>}>{error}</Callout>}
      <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
        <Card>
          <CardBody className="space-y-4">
            <Field label="Incident reference" htmlFor="inc" required hint={known ? `${known.id}: ${known.title} (${known.severity}, ${known.status})` : 'Must match an open incident in the incident tool, for example INC-4471.'}>
              <Input id="inc" value={inc} onChange={ev => setInc(ev.target.value)} placeholder="INC-4471" data-testid="incident-ref" />
            </Field>
            <Field label="Emergency bundle" htmlFor="eb" required hint="Only predefined bundles are allowed in an emergency.">
              <Select id="eb" value={bundleId} onChange={ev => setBundleId(ev.target.value)}>{eligible.map(b => <option key={b.id} value={b.id}>{b.tool}: {b.name}</option>)}</Select>
            </Field>
            <Field label="What is broken and what will the key fix?" htmlFor="just" required><Textarea id="just" value={just} onChange={ev => setJust(ev.target.value)} placeholder="On-call sync job's key was revoked; pages are not reaching responders" data-testid="emergency-justification" /></Field>
            <Field label="Backup owner" htmlFor="ebk" required><Select id="ebk" value={backupId} onChange={ev => setBackupId(ev.target.value)} data-testid="emergency-backup"><option value="">Choose a person</option>{people.filter(p => p.id !== me).map(p => <option key={p.id} value={p.id}>{p.name} · {p.title}</option>)}</Select></Field>
            <Button variant="danger" size="lg" onClick={submit} data-testid="emergency-submit">Request emergency access</Button>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="What happens next" />
          <CardBody>
            <ol className="space-y-2.5 text-[13px]">
              <li><b>1.</b> {e.name(oc.id)} (on-call lead) approves in one tap. {oc.note && <span className="text-muted">{oc.note}.</span>} Security is notified at once.</li>
              <li><b>2.</b> No answer in {P.POLICY.breakGlassAfterMin} minutes: restricted break-glass opens for you. Security is paged.</li>
              <li><b>3.</b> The key works for {P.POLICY.emergencyHours} hours. A permanent request is filed automatically. Extensions need a tool admin.</li>
              <li><b>4.</b> Security reviews every emergency key, independent of you and the approver.</li>
            </ol>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
