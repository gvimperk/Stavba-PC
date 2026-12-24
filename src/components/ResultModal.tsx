import { Award, Eye, RotateCcw } from 'lucide-react';
import {
  calculateAccuracy,
  getRankForResult,
  type GameState,
} from '../game/rules';

interface ResultModalProps {
  state: GameState;
  onInspect: () => void;
  onReplay: () => void;
}

export function ResultModal({ state, onInspect, onReplay }: ResultModalProps) {
  const accuracy = calculateAccuracy(state.installed.length, state.mistakes);
  const rank = getRankForResult(accuracy, state.score);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-title"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a10]/78 pointer-events-auto"
    >
      <div className="w-full max-w-md hud-chamfer bg-[#111620] border-2 border-emerald-400/70 shadow-[0_24px_60px_rgba(0,0,0,0.75)] text-slate-100 overflow-hidden">
        {/* Horní vítězný pruh */}
        <div className="hud-stripes bg-emerald-500/18 border-b border-emerald-400/40 px-6 py-4 flex items-center gap-3.5">
          <div className="w-12 h-12 hud-chamfer-sm bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center shrink-0">
            <Award className="w-7 h-7 text-amber-300" aria-hidden="true" />
          </div>
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              MISE SPLNĚNA // PC BĚŽÍ
            </p>
            <h2
              id="result-title"
              className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-tight text-white leading-tight"
            >
              {rank.title}
            </h2>
          </div>
        </div>

        <div className="p-6">
          <p className="text-sm text-slate-300 leading-relaxed">
            {rank.subtitle}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-3 text-center">
            <div className="hud-chamfer-sm bg-[#0b0f17] border border-amber-400/40 p-3">
              <div className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
                {state.score}
              </div>
              <div className="font-display text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                Skóre
              </div>
            </div>
            <div className="hud-chamfer-sm bg-[#0b0f17] border border-cyan-400/40 p-3">
              <div className="font-mono text-2xl font-bold text-cyan-400 tabular-nums">
                {accuracy}%
              </div>
              <div className="font-display text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                Přesnost
              </div>
            </div>
            <div className="hud-chamfer-sm bg-[#0b0f17] border border-rose-400/40 p-3">
              <div className="font-mono text-2xl font-bold text-rose-400 tabular-nums">
                {state.mistakes}
              </div>
              <div className="font-display text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-1">
                Chyby
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onInspect}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-3 hud-chamfer-sm bg-[#1c2330] hover:bg-[#263042] border border-slate-500/50 text-xs font-display font-bold uppercase tracking-wider text-slate-100 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <Eye className="w-4 h-4 text-cyan-300" aria-hidden="true" />
              <span>Prohlédnout 3D PC</span>
            </button>
            <button
              type="button"
              onClick={onReplay}
              data-start="true"
              className="flex items-center justify-center gap-2 px-6 py-3 hud-chamfer-sm bg-cyan-500 hover:bg-cyan-400 text-[#071018] font-display font-bold uppercase tracking-wider text-xs shadow-[0_4px_0_#0e7490] active:translate-y-[2px] active:shadow-[0_2px_0_#0e7490] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Hrát znovu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
