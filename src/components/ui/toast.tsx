import { CheckCircle2, AlertTriangle, XCircle, X } from 'lucide-react';
import { create } from 'zustand';

export type ToastTone = 'success' | 'warn' | 'error';
interface Toast { id: number; tone: ToastTone; title: string; body?: string }
const useToasts = create<{ items: Toast[]; push: (t: Omit<Toast, 'id'>) => void; drop: (id: number) => void }>(set => ({
  items: [],
  push: t => { const id = Date.now() + Math.random(); set(s => ({ items: [...s.items.slice(-2), { ...t, id }] })); setTimeout(() => set(s => ({ items: s.items.filter(x => x.id !== id) })), t.tone === 'success' ? 5000 : 9000); },
  drop: id => set(s => ({ items: s.items.filter(x => x.id !== id) })),
}));
export const toast = (tone: ToastTone, title: string, body?: string) => useToasts.getState().push({ tone, title, body });

export function Toaster() {
  const { items, drop } = useToasts();
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(400px,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
      {items.map(t => (
        <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'} data-testid={`toast-${t.tone}`} className="pointer-events-auto flex gap-3 rounded-lg border border-line bg-panel p-3.5 shadow-lg">
          {t.tone === 'success' ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : t.tone === 'warn' ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />}
          <div className="min-w-0 flex-1 text-[13px]"><div className="font-semibold">{t.title}</div>{t.body && <div className="mt-0.5 text-muted">{t.body}</div>}</div>
          <button className="self-start rounded p-0.5 text-muted hover:bg-canvas" onClick={() => drop(t.id)} aria-label="Dismiss"><X className="size-3.5" /></button>
        </div>
      ))}
    </div>
  );
}
