// Bridges the framework-free engine to React. State is saved to localStorage so a refresh keeps the demo where it was.
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createEngine, STATE_VERSION, type Engine } from '@/domain/engine';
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
engine.subscribe(() => {
  version++;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(engine.s)); } catch { /* storage full or blocked: the demo still works in memory */ }
});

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
