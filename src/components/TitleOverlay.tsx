import { Play } from 'lucide-react';

interface TitleOverlayProps {
  onStart: () => void;
}

export function TitleOverlay({ onStart }: TitleOverlayProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 pointer-events-none bg-[radial-gradient(ellipse_at_top_left,rgba(14,18,26,0.72)_0%,rgba(14,18,26,0.28)_38%,transparent_66%)]">
      {/* Herní logo a startovní akce v levém horním rohu */}
      <div className="max-w-lg pointer-events-auto">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 mb-3 bg-[#10141c]/90 border border-cyan-400/50 hud-chamfer-sm text-[11px] font-mono font-semibold uppercase tracking-widest text-cyan-300 shadow-lg">
          <span>SIMULÁTOR</span>
          <span className="text-slate-600" aria-hidden="true">//</span>
          <span className="text-amber-300">10 KOMPONENT</span>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 bg-[#12161f]/95 border-2 border-cyan-400/80 hud-chamfer flex items-center justify-center shadow-[0_6px_0_rgba(8,145,178,0.45)] shrink-0">
            <svg viewBox="0 0 64 64" className="w-9 h-9" aria-hidden="true">
              <rect
                x="14"
                y="10"
                width="26"
                height="44"
                rx="3"
                fill="#1e293b"
                stroke="#22d3ee"
                strokeWidth="3"
              />
              <rect
                x="19"
                y="16"
                width="16"
                height="16"
                rx="2"
                fill="#0ea5e9"
                fillOpacity="0.28"
                stroke="#67e8f9"
                strokeWidth="2"
              />
              <circle cx="27" cy="24" r="3.5" fill="#22d3ee" />
              <rect x="19" y="38" width="16" height="7" rx="1" fill="#f59e0b" />
              <circle cx="49" cy="18" r="3.5" fill="#22c55e" />
              <rect x="46" y="28" width="6" height="20" rx="2" fill="#a855f7" />
            </svg>
          </div>
          <div>
            <h1 className="font-display italic font-bold text-4xl sm:text-6xl uppercase tracking-tight leading-[0.95] text-white drop-shadow-[0_4px_0_rgba(12,16,24,0.95)]">
              3D Stavba{' '}
              <span className="text-cyan-400">počítače</span>
            </h1>
          </div>
        </div>

        <p className="mt-3.5 text-sm sm:text-[15px] text-slate-100 max-w-md leading-relaxed drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
          Poznej 10 klíčových součástek a kabelů, správně sestav herní počítač uvnitř i zezadu a poprvé ho zapni.
        </p>

        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="group relative flex items-center gap-3 px-7 py-3.5 bg-cyan-500 hover:bg-cyan-400 text-[#071018] font-display font-bold uppercase tracking-wider text-lg hud-chamfer shadow-[0_5px_0_#0e7490,0_12px_24px_rgba(0,0,0,0.45)] active:translate-y-[3px] active:shadow-[0_2px_0_#0e7490] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
          >
            <Play className="w-5 h-5 fill-current" aria-hidden="true" />
            <span>Začít stavbu</span>
            <span className="ml-1 px-1.5 py-0.5 rounded bg-[#071018]/20 text-[10px] font-mono font-bold tracking-normal">
              ENTER
            </span>
          </button>
        </div>
      </div>

      {/* Herní nápověda ovládání s keycap štítky */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-fit bg-[#0f131b]/90 border border-slate-500/35 hud-chamfer-sm px-3.5 py-2 shadow-lg">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
          <span className="hud-keycap">MYŠ</span>
          <span>Otáčet</span>
        </span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
          <span className="hud-keycap">KOLEČKO</span>
          <span>Zoom</span>
        </span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
          <span className="hud-keycap">KLIK</span>
          <span>Vybrat díl</span>
        </span>
        <span className="text-slate-600" aria-hidden="true">·</span>
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-200">
          <span className="hud-keycap">1–3</span>
          <span>Kamery</span>
        </span>
      </div>
    </div>
  );
}
