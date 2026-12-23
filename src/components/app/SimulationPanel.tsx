import * as React from 'react';
import { Sheet } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/primitives';
import { toast } from '@/components/ui/toast';
import { useEngine, useUi } from '@/state/store';
import { useRunner } from './domain';

function Toggle({ label, help, checked, onChange, id }: { label: string; help?: string; checked: boolean; onChange: (v: boolean) => void; id: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 rounded-md px-1 py-1.5 hover:bg-canvas">
      <input id={id} type="checkbox" className="mt-0.5 size-4 accent-[#0f766e]" checked={checked} onChange={ev => onChange(ev.target.checked)} data-testid={`sim-${id}`} />
      <span><span className="block text-[13px] font-medium">{label}</span>{help && <span className="block text-[12px] text-muted">{help}</span>}</span>
    </label>
  );
}

export function SimulationPanel() {
  const e = useEngine(); const { simOpen, setSimOpen } = useUi(); const { run } = useRunner();
  const s = e.s.sim;
  const [leaver, setLeaver] = React.useState('kabir');
  const adv = (m: number) => run(() => e.advance(m), { title: `Clock advanced ${m >= 60 ? m / 60 + ' h' : m + ' min'}`, body: 'Timers, escalations and expiries were evaluated.' });
  return (
    <Sheet open={simOpen} onOpenChange={setSimOpen} title="Simulation controls" description="Move time and inject failures. Everything here is simulated in your browser and recorded in the audit history.">
      <section>
        <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Clock</h3>
        <div className="flex flex-wrap gap-2"><Button size="sm" onClick={() => adv(15)} data-testid="adv-15">+15 minutes</Button><Button size="sm" onClick={() => adv(240)} data-testid="adv-240">+4 hours</Button><Button size="sm" onClick={() => adv(1440)} data-testid="adv-1440">+24 hours</Button><Button size="sm" onClick={() => adv(1440 * 7)} data-testid="adv-10080">+7 days</Button></div>
      </section>
      <section>
        <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">Network on next submission</h3>
        <Select aria-label="Network on next submission" value={s.network} onChange={ev => e.setSim('network', ev.target.value as typeof s.network)} data-testid="sim-network">
          <option value="ok">Normal</option>
          <option value="lost">Connection drops before the request arrives</option>
          <option value="timeout">Request arrives, confirmation is lost</option>
        </Select>
      </section>
      <section className="space-y-0.5">
        <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-muted">Failures</h3>
        <Toggle id="notifyFail" label="Notifications fail" help="Actions still save; messages show as failed with a retry." checked={s.notifyFail} onChange={v => e.setSim('notifyFail', v)} />
        <Toggle id="slackDown" label="Slack unavailable" help="Falls back to email." checked={s.slackDown} onChange={v => e.setSim('slackDown', v)} />
        <Toggle id="approvalServiceDown" label="Approval service unavailable" help="Decisions are refused and nothing changes." checked={s.approvalServiceDown} onChange={v => e.setSim('approvalServiceDown', v)} />
        <Toggle id="staleInventory" label="Salesforce inventory stale" help="Reconciliation flags its findings instead of acting." checked={s.staleInventory} onChange={v => e.setSim('staleInventory', v)} />
        <Toggle id="revocationFail" label="Tool rejects revocation" help="Verification shows the key still authenticates." checked={s.revocationFail} onChange={v => e.setSim('revocationFail', v)} />
        {['Salesforce', 'GitHub', 'PagerDuty', 'Snowflake'].map(t => <Toggle key={t} id={`tool-${t}`} label={`${t} integration unavailable`} help="Issuing and revoking fail visibly." checked={!!s.toolDown[t]} onChange={v => e.setSim('toolDown', { [t]: v })} />)}
      </section>
      <section>
        <h3 className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-muted">People</h3>
        <div className="flex gap-2">
          <Select aria-label="Person who leaves" value={leaver} onChange={ev => setLeaver(ev.target.value)} data-testid="sim-leaver">{e.s.people.filter(p => p.status === 'active').map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
          <Button size="sm" onClick={() => run(() => e.personLeaves(leaver), { title: `${e.name(leaver)} marked as left`, body: 'Backups took over where they existed; other keys are ownership unresolved and stay on.' })} data-testid="sim-leave">Mark as left</Button>
        </div>
      </section>
      <p className="text-[12px] text-muted">Tip: failures persist until you switch them off or reset the demo.</p>
      <Button variant="ghost" size="sm" onClick={() => { (['notifyFail', 'slackDown', 'approvalServiceDown', 'staleInventory', 'revocationFail'] as const).forEach(k => s[k] && e.setSim(k, false)); if (Object.values(s.toolDown).some(Boolean)) e.setSim('toolDown', Object.fromEntries(Object.keys(s.toolDown).map(k => [k, false]))); if (s.network !== 'ok') e.setSim('network', 'ok'); toast('success', 'All failure simulations cleared'); }}>Clear all failures</Button>
    </Sheet>
  );
}
