import {
  CheckCircle2,
  Cpu,
  Crosshair,
  Fan,
  HardDrive,
  Keyboard,
  Lightbulb,
  MemoryStick,
  Monitor,
  MonitorPlay,
  Mouse,
  Plug,
  Sparkles,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { ComponentId, PCComponentDef } from '../data/components';

interface ComponentCardProps {
  component: PCComponentDef;
  isInstalled: boolean;
  onClose: () => void;
}

const ICONS: Record<ComponentId, LucideIcon> = {
  cpu: Cpu,
  cooler: Fan,
  ram: MemoryStick,
  ssd: HardDrive,
  gpu: MonitorPlay,
  psu: Zap,
  monitor: Monitor,
  keyboard: Keyboard,
  mouse: Mouse,
  power_cable: Plug,
};

export function ComponentCard({
  component,
  isInstalled,
  onClose,
}: ComponentCardProps) {
  const Icon = ICONS[component.id];

  return (
    <aside
      aria-label={`Popis komponenty ${component.name}`}
      className="pointer-events-auto relative w-full max-w-sm max-h-[42vh] sm:max-h-none overflow-y-auto hud-chamfer bg-[#111620]/95 border border-slate-500/45 shadow-[0_14px_32px_rgba(0,0,0,0.6)] text-slate-100"
    >
      {/* Barevná horní lišta podle typu komponenty */}
      <div
        className="h-1 w-full"
        style={{ backgroundColor: isInstalled ? '#34d399' : component.accentColor }}
        aria-hidden="true"
      />

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 hud-chamfer-sm border flex items-center justify-center shrink-0 bg-[#0b0f17]"
              style={{ borderColor: isInstalled ? '#34d399' : component.accentColor }}
            >
              <Icon
                className="w-5 h-5"
                style={{ color: isInstalled ? '#34d399' : component.accentColor }}
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-widest">
                <span
                  className="font-bold"
                  style={{ color: isInstalled ? '#34d399' : component.accentColor }}
                >
                  {component.abbr}
                </span>
                <span className="text-slate-600" aria-hidden="true">//</span>
                <span className="text-slate-400">
                  {isInstalled ? 'OSAZENO' : `FÁZE ${component.phase}`}
                </span>
              </div>
              <h2 className="font-display text-lg font-bold uppercase tracking-wide text-white leading-tight mt-0.5 truncate">
                {component.name}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Zavřít popis"
            className="p-1.5 hud-chamfer-sm text-slate-400 hover:text-white hover:bg-slate-700/70 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-3 text-xs sm:text-[13px] leading-relaxed text-slate-300">
          {component.description}
        </p>

        <div className="mt-3 space-y-2 text-xs leading-relaxed">
          <div className="p-2.5 bg-[#0b0f17]/90 border-l-2 border-amber-400">
            <div className="flex items-center gap-1.5 font-display text-[10px] font-bold uppercase tracking-widest text-amber-400 mb-0.5">
              <Lightbulb className="w-3 h-3" aria-hidden="true" />
              <span>Přirovnání</span>
            </div>
            <p className="text-slate-200">{component.analogy}</p>
          </div>
          <div className="p-2.5 bg-[#0b0f17]/90 border-l-2 border-cyan-400">
            <div className="flex items-center gap-1.5 font-display text-[10px] font-bold uppercase tracking-widest text-cyan-400 mb-0.5">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>Zajímavost</span>
            </div>
            <p className="text-slate-300">{component.funFact}</p>
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-slate-700/70 flex items-center gap-2 text-[11px] font-display font-semibold uppercase tracking-wide">
          {isInstalled ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span className="text-emerald-300">Správně zapojeno v sestavě</span>
            </>
          ) : (
            <>
              <Crosshair className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
              <span className="text-cyan-300">Klikni na zvýrazněný slot</span>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}
