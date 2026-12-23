import { ArrowRight, PlayCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { HARD_CASES, SCENARIOS } from '@/domain/scenarios';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, CardHeader, PageHeader } from '@/components/ui/primitives';
import { toast } from '@/components/ui/toast';
import { resetDemo, useEngine, useUi } from '@/state/store';

export default function Scenarios() {
  const nav = useNavigate(); const { setScenario } = useUi(); const e = useEngine();
  return (
    <>
      <PageHeader title="Demo scenarios" description="Four journeys from the assignment, each replayable from a clean seeded state. Loading one resets the demo data, switches to the right person and opens a step-by-step guide that ticks itself as you go." />
      <div className="grid gap-4 md:grid-cols-2">
        {SCENARIOS.map(sc => (
          <Card key={sc.id} className="flex flex-col" data-testid={`scenario-${sc.id}`}>
            <CardHeader title={`${sc.person}: ${sc.title}`} description={sc.summary} />
            <CardBody className="flex flex-1 flex-col gap-3">
              <div className="flex flex-wrap gap-1.5">{sc.shows.map(x => <Badge key={x} tone="teal">{x}</Badge>)}</div>
              <ol className="list-decimal space-y-1 pl-5 text-[13px] text-ink-2">{sc.steps.map((st, i) => <li key={i}>{st.text}</li>)}</ol>
              <div className="mt-auto pt-2"><Button variant="primary" data-testid={`start-${sc.id}`} onClick={() => { resetDemo(sc.actor); setScenario(sc.id); nav(sc.start); toast('success', `${sc.person}: ${sc.title}`, 'Demo data reset to the seeded state.'); }}><PlayCircle />Start from a clean state</Button></div>
            </CardBody>
          </Card>
        ))}
      </div>
      <h2 className="mb-3 mt-8 text-[16px] font-semibold">Hard cases to try</h2>
      <Card>
        <ul className="divide-y divide-line">
          {HARD_CASES.map(h => (
            <li key={h.title} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0 max-w-3xl"><div className="text-[13.5px] font-medium">{h.title}</div><div className="text-[12.5px] text-muted">{h.how}</div></div>
              <Button size="sm" onClick={() => { e.setActor(h.persona); nav(h.to); }}>As {e.name(h.persona)} <ArrowRight /></Button>
            </li>
          ))}
        </ul>
      </Card>
      <p className="mt-4 text-[12.5px] text-muted">Hard cases run on the current data. Use Reset demo data in the banner to start them clean.</p>
    </>
  );
}
