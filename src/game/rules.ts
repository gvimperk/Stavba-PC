import {
  COMPONENT_BY_ID,
  PC_COMPONENTS,
  PHASE_1_COUNT,
  SLOT_BY_ID,
  TOTAL_COMPONENTS,
  type BuildPhase,
  type ComponentId,
  type SlotId,
} from '../data/components';

export type GameStage = 'title' | 'playing' | 'powered' | 'results';

export type FeedbackTone = 'success' | 'error' | 'warning' | 'info';

export interface FeedbackMessage {
  id: number;
  tone: FeedbackTone;
  title: string;
  body: string;
  pointsDelta?: number;
}

export interface GameState {
  stage: GameStage;
  phase: BuildPhase;
  installed: ComponentId[];
  /** Mapuje obsazený slot na osazenou komponentu (důležité u dvou zaměnitelných USB portů) */
  slotAssignments: Partial<Record<SlotId, ComponentId>>;
  selectedId: ComponentId | null;
  score: number;
  mistakes: number;
  streak: number;
  bestStreak: number;
  hintEnabled: boolean;
  hintUsedCount: number;
  /** Komponenty, u kterých žák během výběru zapnul nápovědu */
  hintedIds: ComponentId[];
  isPoweredOn: boolean;
  feedback: FeedbackMessage | null;
  nextFeedbackId: number;
}

export const POINTS_BASE = 100;
export const POINTS_STREAK_BONUS = 20;
export const POINTS_WRONG_PENALTY = -25;
export const POINTS_HINT_PENALTY = -25;

export function createInitialGameState(startImmediately = false): GameState {
  return {
    stage: startImmediately ? 'playing' : 'title',
    phase: 1,
    installed: [],
    slotAssignments: {},
    selectedId: null,
    score: 0,
    mistakes: 0,
    streak: 0,
    bestStreak: 0,
    hintEnabled: false,
    hintUsedCount: 0,
    hintedIds: [],
    isPoweredOn: false,
    feedback: null,
    nextFeedbackId: 1,
  };
}

export function getPhase1InstalledCount(state: GameState): number {
  return state.installed.filter((id) => COMPONENT_BY_ID[id].phase === 1).length;
}

export function isPhase2Unlocked(state: GameState): boolean {
  return getPhase1InstalledCount(state) >= PHASE_1_COUNT;
}

export function isReadyToPowerOn(state: GameState): boolean {
  return state.installed.length >= TOTAL_COMPONENTS && !state.isPoweredOn;
}

export function getTargetSlotForComponent(
  state: GameState,
  componentId: ComponentId,
): SlotId | null {
  const def = COMPONENT_BY_ID[componentId];
  if (componentId === 'keyboard' || componentId === 'mouse') {
    if (!state.slotAssignments.port_usb1) return 'port_usb1';
    if (!state.slotAssignments.port_usb2) return 'port_usb2';
    return null;
  }
  return def.targetSlot;
}

export function getVisibleFreeSlots(state: GameState): SlotId[] {
  if (!state.selectedId) return [];
  if (state.installed.includes(state.selectedId)) return [];
  const selectedDef = COMPONENT_BY_ID[state.selectedId];
  if (selectedDef.phase > state.phase) return [];

  const free: SlotId[] = [];
  for (const slotId of Object.keys(SLOT_BY_ID) as SlotId[]) {
    const slot = SLOT_BY_ID[slotId];
    if (slot.phase !== state.phase) continue;
    if (state.slotAssignments[slotId]) continue;
    // Chladič se zobrazuje jako možný cíl, jakmile je v aktuální fázi; CPU předchází kontrola
    if (slotId === 'slot_cooler' && state.slotAssignments.slot_cpu === undefined && state.selectedId !== 'cooler') {
      continue;
    }
    free.push(slotId);
  }
  return free;
}

export function selectComponent(state: GameState, id: ComponentId | null): GameState {
  if (!id) {
    return { ...state, selectedId: null };
  }
  const def = COMPONENT_BY_ID[id];
  if (def.phase > state.phase && !state.installed.includes(id)) {
    return {
      ...state,
      selectedId: id,
      feedback: {
        id: state.nextFeedbackId,
        tone: 'info',
        title: 'Fáze 2 je zatím zamčená',
        body: 'Nejdříve dokonči instalaci všech 6 vnitřních komponent do skříně, potom se odemkne připojování vnějších zařízení.',
      },
      nextFeedbackId: state.nextFeedbackId + 1,
    };
  }
  return {
    ...state,
    selectedId: id,
  };
}

export function toggleHint(state: GameState): GameState {
  const nextEnabled = !state.hintEnabled;
  if (!nextEnabled) {
    return { ...state, hintEnabled: false };
  }
  const alreadyPenalized =
    state.selectedId !== null && state.hintedIds.includes(state.selectedId);
  const canCharge =
    state.selectedId !== null &&
    !state.installed.includes(state.selectedId) &&
    !alreadyPenalized;

  return {
    ...state,
    hintEnabled: true,
    hintUsedCount: state.hintUsedCount + (canCharge ? 1 : 0),
    hintedIds: canCharge && state.selectedId ? [...state.hintedIds, state.selectedId] : state.hintedIds,
    feedback: {
      id: state.nextFeedbackId,
      tone: 'info',
      title: 'Nápověda zapnuta',
      body: 'Správný slot pro vybranou komponentu nyní svítí zeleně (použití nápovědy ubere malý bonus bodů).',
    },
    nextFeedbackId: state.nextFeedbackId + 1,
  };
}

export interface PlacementResult {
  nextState: GameState;
  accepted: boolean;
  unlockedPhase2: boolean;
  completedAll: boolean;
  assignedSlot?: SlotId;
}

export function attemptInstall(
  state: GameState,
  componentId: ComponentId,
  slotId: SlotId,
): PlacementResult {
  if (state.installed.includes(componentId)) {
    return {
      nextState: state,
      accepted: false,
      unlockedPhase2: false,
      completedAll: false,
    };
  }

  const def = COMPONENT_BY_ID[componentId];
  const slot = SLOT_BY_ID[slotId];

  // Kontrola zamčené fáze
  if (def.phase > state.phase) {
    return {
      accepted: false,
      unlockedPhase2: false,
      completedAll: false,
      nextState: {
        ...state,
        feedback: {
          id: state.nextFeedbackId,
          tone: 'warning',
          title: 'Dokonči nejdřív vnitřek skříně',
          body: 'Vnější kabely zapojíme až po osazení všech 6 vnitřních součástek.',
        },
        nextFeedbackId: state.nextFeedbackId + 1,
      },
    };
  }

  // Kontrola závislosti (Chladič vyžaduje CPU) — přátelské upozornění bez trestu
  if (def.requires && !state.installed.includes(def.requires)) {
    return {
      accepted: false,
      unlockedPhase2: false,
      completedAll: false,
      nextState: {
        ...state,
        feedback: {
          id: state.nextFeedbackId,
          tone: 'warning',
          title: 'Nejdřív osaď procesor',
          body:
            def.requiresWarning ??
            'Tuto komponentu lze nainstalovat až po osazení potřebné součástky.',
        },
        nextFeedbackId: state.nextFeedbackId + 1,
      },
    };
  }

  // Obsazený slot
  if (state.slotAssignments[slotId]) {
    return {
      accepted: false,
      unlockedPhase2: false,
      completedAll: false,
      nextState: {
        ...state,
        feedback: {
          id: state.nextFeedbackId,
          tone: 'warning',
          title: 'Tento slot je už obsazený',
          body: 'Vyber jinou volnou pozici nebo konektor.',
        },
        nextFeedbackId: state.nextFeedbackId + 1,
      },
    };
  }

  // Špatný slot
  if (!slot.acceptedIds.includes(componentId)) {
    const customHint = slot.wrongHint[componentId];
    const fallbackHint = `Toto je „${slot.label}“. ${def.name} (${def.abbr}) sem nepatří — podívej se na tvar a popis komponenty.`;
    return {
      accepted: false,
      unlockedPhase2: false,
      completedAll: false,
      nextState: {
        ...state,
        score: Math.max(0, state.score + POINTS_WRONG_PENALTY),
        mistakes: state.mistakes + 1,
        streak: 0,
        feedback: {
          id: state.nextFeedbackId,
          tone: 'error',
          title: 'Tady to nepatří',
          body: customHint ?? fallbackHint,
          pointsDelta: POINTS_WRONG_PENALTY,
        },
        nextFeedbackId: state.nextFeedbackId + 1,
      },
    };
  }

  // Správný slot!
  const newStreak = state.streak + 1;
  const streakBonus = newStreak >= 2 ? (newStreak - 1) * POINTS_STREAK_BONUS : 0;
  const usedHintForItem = state.hintEnabled || state.hintedIds.includes(componentId);
  const hintDeduction = usedHintForItem ? POINTS_HINT_PENALTY : 0;
  const delta = Math.max(50, POINTS_BASE + streakBonus + hintDeduction);

  const nextInstalled = [...state.installed, componentId];
  const nextAssignments: Partial<Record<SlotId, ComponentId>> = {
    ...state.slotAssignments,
    [slotId]: componentId,
  };

  const phase1DoneNow =
    state.phase === 1 &&
    nextInstalled.filter((id) => COMPONENT_BY_ID[id].phase === 1).length >= PHASE_1_COUNT;
  const nextPhase: BuildPhase = phase1DoneNow ? 2 : state.phase;
  const completedAll = nextInstalled.length >= TOTAL_COMPONENTS;

  let title = `Skvěle! ${def.name} osazen`;
  let body =
    streakBonus > 0
      ? `Přesná práce — série ${newStreak} správných kroků v řadě (+${streakBonus} bonus).`
      : 'Komponenta přesně zacvakla na své místo.';

  if (phase1DoneNow) {
    title = 'Fáze 1 hotová! Odemčena Fáze 2';
    body =
      'Vnitřek počítače je kompletní a zdroj má zapojené kabely. Teď připoj vzadu monitor, klávesnici, myš a napájecí kabel 230 V.';
  } else if (completedAll) {
    title = 'Všechno je připravené!';
    body =
      'Všech 10 částí je správně osazeno i zapojeno. Stiskni „Zapnout počítač“ nebo klikni na tlačítko Power přímo na 3D skříni!';
  }

  return {
    accepted: true,
    unlockedPhase2: phase1DoneNow,
    completedAll,
    assignedSlot: slotId,
    nextState: {
      ...state,
      phase: nextPhase,
      installed: nextInstalled,
      slotAssignments: nextAssignments,
      selectedId: null,
      score: state.score + delta,
      streak: newStreak,
      bestStreak: Math.max(state.bestStreak, newStreak),
      hintedIds: usedHintForItem && !state.hintedIds.includes(componentId)
        ? [...state.hintedIds, componentId]
        : state.hintedIds,
      feedback: {
        id: state.nextFeedbackId,
        tone: 'success',
        title,
        body,
        pointsDelta: delta,
      },
      nextFeedbackId: state.nextFeedbackId + 1,
    },
  };
}

export function triggerPowerOn(state: GameState): GameState {
  if (!isReadyToPowerOn(state)) return state;
  return {
    ...state,
    isPoweredOn: true,
    stage: 'powered',
    selectedId: null,
    feedback: {
      id: state.nextFeedbackId,
      tone: 'success',
      title: 'Počítač startuje!',
      body: 'Ventilátory běží, LED diody svítí a na monitoru nabíhá operační systém.',
    },
    nextFeedbackId: state.nextFeedbackId + 1,
  };
}

export function calculateAccuracy(installedCount: number, mistakes: number): number {
  const attempts = installedCount + mistakes;
  if (attempts === 0) return 100;
  return Math.round((installedCount / attempts) * 100);
}

export interface RankResult {
  title: string;
  subtitle: string;
}

export function getRankForResult(accuracy: number, score: number): RankResult {
  if (accuracy >= 95 && score >= 1400) {
    return {
      title: 'PC Architekt',
      subtitle: 'Bezchybná a pohotová práce — počítač bys mohl skládat rovnou v dílně.',
    };
  }
  if (accuracy >= 80) {
    return {
      title: 'Senior technik',
      subtitle: 'Výborný přehled o součástkách i konektorech, jen pár drobností.',
    };
  }
  if (accuracy >= 60) {
    return {
      title: 'Junior technik',
      subtitle: 'Dobrá práce! Počítač běží a příště už budeš vědět všechno zpaměti.',
    };
  }
  return {
    title: 'Začínající stavitel',
    subtitle: 'Počítač se podařilo sestavit a zapnout. Zkus si stavbu znovu bez nápovědy!',
  };
}

export function getNextRecommendedComponent(state: GameState): ComponentId | null {
  for (const comp of PC_COMPONENTS) {
    if (comp.phase > state.phase) continue;
    if (state.installed.includes(comp.id)) continue;
    if (comp.requires && !state.installed.includes(comp.requires)) continue;
    return comp.id;
  }
  return null;
}
