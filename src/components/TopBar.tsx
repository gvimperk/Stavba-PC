import {
  Camera,
  EyeOff,
  Flame,
  Lightbulb,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { BuildPhase, CameraPresetId } from '../data/components';
import { TOTAL_COMPONENTS } from '../data/components';

interface TopBarProps {
  score: number;
  installedCount: number;
  phase: BuildPhase;
  streak: number;
  hintEnabled: boolean;
  muted: boolean;
  activeCamera: CameraPresetId;
  onSelectCamera: (preset: CameraPresetId) => void;
  onToggleHint: () => void;
  onToggleMute: () => void;
  onResetGame: () => void;
}

const CAMERA_BUTTONS: Array<{ id: CameraPresetId; label: string; keyHint: string }> = [
  { id: 'desk', label: 'Celý stůl', keyHint: '1' },
  { id: 'interior', label: 'Vnitřek skříně', keyHint: '2' },
  { id: 'rear', label: 'Zadní konektory', keyHint: '3' },
  { id: 'reset', label: 'Reset pohledu', keyHint: 'R' },
];

export function TopBar({
  score,
  installedCount,
  phase,
  streak,
  hintEnabled,
  muted,
  activeCamera,
  onSelectCamera,
  onToggleHint,
  onToggleMute,
  onResetGame,
}: TopBarProps) {
  return (
    <header className="pointer-events-none flex flex-wrap items-start justify-between gap-2 px-3 pt-2.5">
      {/* Levý herní modul: Fáze, 10-dílkový progress bar, skóre a série */}
      <div className="pointer-events-auto flex items-center gap-3 px-3 py-2 bg-[#111620]/92 border border-slate-500/35 hud-chamfer shadow-[0_6px_18px_rgba(0,0,0,0.4)]">
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5 leading-none">
            <span className="font-display text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              Fáze {phase}/2
            </span>
            <span className="text-slate-600 text-[10px]" aria-hidden="true">|</span>
            <span
              className="font-mono text-[11px] font-semibold text-slate-200 tabular-nums"
              data-testid="progress-counter"
            >
              {installedCount}/{TOTAL_COMPONENTS}
            </span>
          </div>
          {/* Segmentovaný 10-dílkový ukazatel postupu */}
          <div className="flex items-center gap-0.5 mt-1.5" aria-hidden="true">
            {Array.from({ length: TOTAL_COMPONENTS }).map((_, idx) => {
              const filled = idx < installedCount;
              return (
                <span
                  key={idx}
                  className={`h-1.5 w-2.5 sm:w-3 transition-colors ${
                    filled
                      ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.65)]'
                      : idx >= 6
                        ? 'bg-slate-700/90'
                        : 'bg-slate-600/80'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="h-7 w-px bg-slate-600/50" aria-hidden="true" />

        <div className="flex items-baseline gap-1">
          <span
            className="font-mono text-lg sm:text-xl font-bold text-amber-400 tabular-nums leading-none"
            data-testid="score-counter"
          >
            {score}
          </span>
          <span className="font-display text-[10px] font-bold uppercase tracking-wider text-amber-200/80">
            b
          </span>
        </div>

        {streak >= 2 && (
          <div className="hidden sm:flex items-center gap-1 px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400/50 hud-chamfer-sm text-[11px] font-mono font-bold text-emerald-300 tabular-nums">
            <Flame className="w-3 h-3 text-amber-400" aria-hidden="true" />
            <span>{streak}×</span>
          </div>
        )}
      </div>

      {/* Středový herní modul: 4 rychlé pohledy kamery s klávesovými zkratkami */}
      <nav
        aria-label="Pohledy kamery"
        className="pointer-events-auto flex items-center gap-1 px-1.5 py-1.5 bg-[#111620]/92 border border-slate-500/35 hud-chamfer shadow-[0_6px_18px_rgba(0,0,0,0.4)] overflow-x-auto no-scrollbar max-w-full"
      >
        <Camera className="w-3.5 h-3.5 text-cyan-400 ml-1 mr-0.5 shrink-0 hidden sm:block" aria-hidden="true" />
        {CAMERA_BUTTONS.map((btn) => {
          const isActive = activeCamera === btn.id && btn.id !== 'reset';
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => onSelectCamera(btn.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-display font-semibold uppercase tracking-wide hud-chamfer-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                isActive
                  ? 'bg-cyan-500 text-[#071018] shadow-[inset_0_-2px_0_rgba(0,0,0,0.28)]'
                  : 'text-slate-200 hover:bg-slate-700/70 hover:text-white'
              }`}
            >
              <span
                className={`hidden md:inline-flex items-center justify-center w-4 h-4 rounded-[2px] text-[9px] font-mono font-bold ${
                  isActive
                    ? 'bg-[#071018]/25 text-[#071018]'
                    : 'bg-slate-800/90 text-slate-400 border border-slate-600/60'
                }`}
              >
                {btn.keyHint}
              </span>
              <span>{btn.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Pravý herní modul: Nápověda, zvuk, restart */}
      <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onToggleHint}
          aria-pressed={hintEnabled}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-display font-bold uppercase tracking-wider hud-chamfer border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 ${
            hintEnabled
              ? 'bg-emerald-500 border-emerald-300 text-[#051811] hover:bg-emerald-400 shadow-[inset_0_-2px_0_rgba(0,0,0,0.28),0_6px_18px_rgba(0,0,0,0.4)]'
              : 'bg-[#111620]/92 border-slate-500/35 text-slate-200 hover:bg-slate-800/95 hover:text-white shadow-[0_6px_18px_rgba(0,0,0,0.4)]'
          }`}
          title="Označí správný slot zeleně (ubere malý bonus bodů)"
        >
          {hintEnabled ? (
            <>
              <Lightbulb className="w-3.5 h-3.5 text-[#051811]" aria-hidden="true" />
              <span>Nápověda: zap</span>
            </>
          ) : (
            <>
              <EyeOff className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              <span>Nápověda</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Zapnout zvuk' : 'Ztlumit zvuk'}
          className="p-2 bg-[#111620]/92 border border-slate-500/35 hud-chamfer text-slate-200 hover:bg-slate-800/95 hover:text-cyan-300 transition-colors cursor-pointer shadow-[0_6px_18px_rgba(0,0,0,0.4)] focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-slate-500" />
          ) : (
            <Volume2 className="w-4 h-4 text-cyan-400" />
          )}
        </button>

        <button
          type="button"
          onClick={onResetGame}
          aria-label="Začít znovu"
          title="Začít znovu"
          className="p-2 bg-[#111620]/92 border border-slate-500/35 hud-chamfer text-slate-200 hover:bg-rose-500/20 hover:border-rose-400/60 hover:text-rose-200 transition-colors cursor-pointer shadow-[0_6px_18px_rgba(0,0,0,0.4)] focus-visible:outline-2 focus-visible:outline-rose-400"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
