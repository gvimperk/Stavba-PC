import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomDock } from './components/BottomDock';
import { ComponentCard } from './components/ComponentCard';
import { FeedbackBanner } from './components/FeedbackBanner';
import { ResultModal } from './components/ResultModal';
import { TitleOverlay } from './components/TitleOverlay';
import { TopBar } from './components/TopBar';
import {
  COMPONENT_BY_ID,
  type CameraPresetId,
  type ComponentId,
  type SlotId,
} from './data/components';
import {
  attemptInstall,
  createInitialGameState,
  isReadyToPowerOn,
  selectComponent,
  toggleHint,
  triggerPowerOn,
  type GameState,
} from './game/rules';
import { PCBuilderScene } from './three/PCBuilderScene';
import { soundEngine } from './utils/audio';

function shouldAutostart(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autostart') === '1';
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<PCBuilderScene | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const resultTimerRef = useRef<number | null>(null);

  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(shouldAutostart()),
  );
  const [activeCamera, setActiveCamera] = useState<CameraPresetId>('desk');
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoverHint, setHoverHint] = useState<string | null>(null);
  const [resultsOpen, setResultsOpen] = useState(false);

  stateRef.current = gameState;

  // Synchronizuj stav hry do document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = resultsOpen ? 'gameover' : gameState.stage === 'title' ? 'title' : 'playing';
  }, [gameState.stage, resultsOpen]);

  // Synchronizuj změny stavu do Three.js scény (bez přetváření canvasu)
  useEffect(() => {
    sceneRef.current?.syncState(gameState);
  }, [gameState]);

  const handleStart = useCallback(() => {
    setGameState((prev) => ({ ...prev, stage: 'playing' }));
    soundEngine.playSelect();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPresetId) => {
    setActiveCamera(preset === 'reset' ? 'desk' : preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleSelectComponent = useCallback((id: ComponentId) => {
    const prev = stateRef.current;
    if (!prev || prev.stage === 'title') return;
    soundEngine.playSelect();
    setGameState((curr) => selectComponent(curr, curr.selectedId === id ? null : id));
  }, []);

  const handleSlotClick = useCallback((slotId: SlotId) => {
    const curr = stateRef.current;
    if (!curr || curr.stage === 'title') return;
    if (!curr.selectedId) return;

    const result = attemptInstall(curr, curr.selectedId, slotId);
    setGameState(result.nextState);

    if (result.accepted) {
      if (result.unlockedPhase2) {
        soundEngine.playPhaseUnlock();
        setActiveCamera('rear');
      } else {
        soundEngine.playSnap();
      }
    } else {
      soundEngine.playError();
    }
  }, []);

  const handlePowerOn = useCallback(() => {
    const curr = stateRef.current;
    if (!curr || !isReadyToPowerOn(curr)) return;
    soundEngine.playPowerOn();
    setActiveCamera('desk');
    setGameState((prev) => triggerPowerOn(prev));

    if (resultTimerRef.current !== null) {
      window.clearTimeout(resultTimerRef.current);
    }
    resultTimerRef.current = window.setTimeout(() => {
      setResultsOpen(true);
    }, 2400);
  }, []);

  const handleToggleHint = useCallback(() => {
    soundEngine.playSelect();
    setGameState((prev) => toggleHint(prev));
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleResetGame = useCallback(() => {
    if (resultTimerRef.current !== null) {
      window.clearTimeout(resultTimerRef.current);
      resultTimerRef.current = null;
    }
    setResultsOpen(false);
    setActiveCamera('desk');
    setDockCollapsed(false);
    setGameState(createInitialGameState(true));
    sceneRef.current?.setCameraPreset('desk');
    soundEngine.playSelect();
  }, []);

  // Jednorázová inicializace Three.js scény (čisté uvolnění při unmountu)
  const clickCompRef = useRef(handleSelectComponent);
  const clickSlotRef = useRef(handleSlotClick);
  const clickPowerRef = useRef(handlePowerOn);
  clickCompRef.current = handleSelectComponent;
  clickSlotRef.current = handleSlotClick;
  clickPowerRef.current = handlePowerOn;

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = new PCBuilderScene(mount, {
      onClickComponent: (id) => clickCompRef.current(id),
      onClickSlot: (slotId) => clickSlotRef.current(slotId),
      onClickPowerButton: () => clickPowerRef.current(),
      onHoverHint: (label) => setHoverHint(label),
    });
    sceneRef.current = engine;
    if (stateRef.current) {
      engine.syncState(stateRef.current);
    }

    return () => {
      if (resultTimerRef.current !== null) {
        window.clearTimeout(resultTimerRef.current);
      }
      engine.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Klávesové zkratky (Enter/Space na úvodní obrazovce, Esc zavře kartu popisu, H skryje spodní lištu)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const curr = stateRef.current;
      if (!curr) return;
      if (curr.stage === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        handleStart();
        return;
      }
      if (e.key === 'Escape') {
        if (resultsOpen) {
          setResultsOpen(false);
        } else if (curr.selectedId) {
          setGameState((prev) => selectComponent(prev, null));
        }
      } else if ((e.key === 'h' || e.key === 'H') && curr.stage !== 'title') {
        setDockCollapsed((prev) => !prev);
      } else if ((e.key === 'm' || e.key === 'M') && curr.stage !== 'title') {
        handleToggleMute();
      } else if (curr.stage !== 'title') {
        if (e.key === '1') handleSelectCamera('desk');
        else if (e.key === '2') handleSelectCamera('interior');
        else if (e.key === '3') handleSelectCamera('rear');
        else if (e.key === 'r' || e.key === 'R') handleSelectCamera('reset');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSelectCamera, handleStart, handleToggleMute, resultsOpen]);

  const selectedDef = gameState.selectedId
    ? COMPONENT_BY_ID[gameState.selectedId]
    : null;
  const readyToPower = isReadyToPowerOn(gameState);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#12161e]">
      {/* Izolovaný WebGL canvas */}
      <div
        ref={canvasMountRef}
        data-testid="pc-canvas"
        className="w-full h-full"
      />

      {/* Úvodní obrazovka nad živou 3D scénou */}
      {gameState.stage === 'title' && <TitleOverlay onStart={handleStart} />}

      {/* Herní HUD vrstva (bez backdrop-filter pro plynulý běh i na SW WebGL) */}
      {gameState.stage !== 'title' && (
        <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
          {/* Horní lišta a zpětná vazba */}
          <div className="flex flex-col">
            <TopBar
              score={gameState.score}
              installedCount={gameState.installed.length}
              phase={gameState.phase}
              streak={gameState.streak}
              hintEnabled={gameState.hintEnabled}
              muted={muted}
              activeCamera={activeCamera}
              onSelectCamera={handleSelectCamera}
              onToggleHint={handleToggleHint}
              onToggleMute={handleToggleMute}
              onResetGame={handleResetGame}
            />

            <div className="flex flex-col items-center px-3 pt-2">
              <div className="flex items-center gap-2 px-3.5 py-1.5 hud-chamfer-sm bg-[#111620]/90 border border-slate-500/40 shadow-[0_6px_16px_rgba(0,0,0,0.45)] text-xs text-slate-200 font-medium">
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-cyan-400">
                  ÚKOL
                </span>
                <span className="text-slate-600" aria-hidden="true">|</span>
                <span>
                  {readyToPower
                    ? 'Všech 10 částí hotovo! Stiskni „Zapnout počítač“ nebo tlačítko Power na skříni.'
                    : gameState.isPoweredOn
                      ? 'Počítač běží — volně ho otáčej a klikáním zkoumej jednotlivé díly.'
                      : gameState.selectedId
                        ? `Vybráno: ${COMPONENT_BY_ID[gameState.selectedId].name} — klikni na zvýrazněný slot.`
                        : gameState.phase === 1
                          ? 'Vyber komponentu na podložce nebo ve spodním inventáři.'
                          : 'Fáze 2: vyber periferii a zapoj její kabel do správného zadního portu.'}
                </span>
              </div>
            </div>
          </div>

          {/* Spodní zóna: Karta komponenty vlevo + toast/štítky vpravo + sbalitelný dock */}
          <div className="flex flex-col">
            <div className="flex items-end justify-between px-4 pb-2 gap-4">
              <div className="w-full max-w-sm">
                {selectedDef && !resultsOpen && (
                  <ComponentCard
                    component={selectedDef}
                    isInstalled={gameState.installed.includes(selectedDef.id)}
                    onClose={() => setGameState((prev) => selectComponent(prev, null))}
                  />
                )}
              </div>

              <div className="flex flex-col items-end gap-2 max-w-sm w-full">
                {hoverHint && !resultsOpen && (
                  <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 hud-chamfer-sm bg-[#0b0f17]/92 border border-cyan-400/70 shadow-lg text-xs font-display font-bold uppercase tracking-wide text-cyan-200 whitespace-nowrap">
                    <span className="w-1.5 h-1.5 bg-cyan-400" aria-hidden="true" />
                    <span>{hoverHint}</span>
                  </div>
                )}
                {gameState.feedback && !resultsOpen && (
                  <FeedbackBanner
                    key={gameState.feedback.id}
                    feedback={gameState.feedback}
                  />
                )}
              </div>
            </div>

            <BottomDock
              phase={gameState.phase}
              installed={gameState.installed}
              selectedId={gameState.selectedId}
              readyToPowerOn={readyToPower}
              isPoweredOn={gameState.isPoweredOn}
              collapsed={dockCollapsed}
              onToggleCollapse={() => setDockCollapsed((prev) => !prev)}
              onSelectComponent={handleSelectComponent}
              onPowerOn={handlePowerOn}
              onOpenResults={() => setResultsOpen(true)}
            />
          </div>
        </div>
      )}

      {/* Výsledková karta po zapnutí počítače */}
      {resultsOpen && (
        <ResultModal
          state={gameState}
          onInspect={() => setResultsOpen(false)}
          onReplay={handleResetGame}
        />
      )}
    </div>
  );
}
