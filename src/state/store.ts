// Bridges the framework-free engine to React. State is saved to localStorage so a refresh keeps the demo where it was.
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createEngine, NetworkError, STATE_VERSION, type Engine } from '@/domain/engine';
import type { State } from '@/domain/types';

const STORAGE_KEY = 'kestrel-access-governance:v' + STATE_VERSION;

function load(): Engine {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) { const st = JSON.parse(raw) as State; if (st.version === STATE_VERSION) return createEngine(st); }
  } catch { /* corrupt or blocked storage: start from the seed */ }
  return createEngine();
}

export const engine: Engine = load();
let version = 0;

// Several tabs share one saved copy of the demo. Each save carries a revision number. A tab only saves on top of the
// revision it last saw; if another tab saved in between, this tab's change is refused (never silently overwriting
// the other tab's decision) and it reloads the latest copy. Other tabs' saves are applied live via the storage event.
const REV_KEY = STORAGE_KEY + ':rev';
const readRev = () => { try { return Number(localStorage.getItem(REV_KEY) || 0); } catch { return 0; } };
let seenRev = readRev();
let applyingExternal = false;

function applyStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const st = raw ? JSON.parse(raw) as State : null;
    applyingExternal = true;
    if (st && st.version === STATE_VERSION) { const actor = engine.s.actorId; engine.replace({ ...st, actorId: actor }); }
    seenRev = readRev();
  } catch { /* unreadable: keep the in-memory copy */ } finally { applyingExternal = false; }
}

engine.subscribe(() => {
  version++;
  if (applyingExternal) return;
  try {
    if (readRev() !== seenRev) {
      queueMicrotask(applyStored);
      throw new NetworkError('Another tab changed the demo data first. Your action was not saved; this tab now shows the latest state. Try again if it still applies.', 'stale');
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(engine.s));
    seenRev += 1; localStorage.setItem(REV_KEY, String(seenRev));
  } catch (err) {
    if (err instanceof NetworkError) throw err;
    /* storage full or blocked: the demo still works in memory */
  }
});

if (typeof window !== 'undefined') {
  window.addEventListener('storage', ev => { if (ev.key === REV_KEY) applyStored(); });
}

/** Re-render when the engine changes. Returns the engine for reads and actions. */
export function useEngine(): Engine {
  useSyncExternalStore(engine.subscribe, () => version);
  return engine;
}

export function resetDemo(actorId = 'ravi') {
  const fresh = createEngine();
  fresh.s.actorId = actorId;
  engine.replace(fresh.s);
}

interface UiState {
  simOpen: boolean; setSimOpen: (v: boolean) => void;
  scenario: string | null; setScenario: (id: string | null) => void;
  guideOpen: boolean; setGuideOpen: (v: boolean) => void;
}
export const useUi = create<UiState>(set => ({
  simOpen: false, setSimOpen: v => set({ simOpen: v }),
  scenario: (typeof localStorage !== 'undefined' && localStorage.getItem('kag-scenario')) || null,
  setScenario: id => { try { if (id) localStorage.setItem('kag-scenario', id); else localStorage.removeItem('kag-scenario'); } catch { /* ignore */ } set({ scenario: id, guideOpen: !!id }); },
  guideOpen: !!(typeof localStorage !== 'undefined' && localStorage.getItem('kag-scenario')),
  setGuideOpen: v => set({ guideOpen: v }),
}));
