import {
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Fan,
  HardDrive,
  Keyboard,
  Lock,
  MemoryStick,
  Monitor,
  MonitorPlay,
  Mouse,
  Plug,
  Power,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  PC_COMPONENTS,
  TOTAL_COMPONENTS,
  type BuildPhase,
  type ComponentId,
} from '../data/components';

interface BottomDockProps {
  phase: BuildPhase;
  installed: ComponentId[];
  selectedId: ComponentId | null;
  readyToPowerOn: boolean;
  isPoweredOn: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectComponent: (id: ComponentId) => void;
  onPowerOn: () => void;
  onOpenResults: () => void;
}

const COMPONENT_META: Record<ComponentId, { icon: LucideIcon; label: string }> = {
  cpu: { icon: Cpu, label: 'CPU' },
  cooler: { icon: Fan, label: 'Chladič' },
  ram: { icon: MemoryStick, label: 'RAM' },
  ssd: { icon: HardDrive, label: 'SSD M.2' },
  gpu: { icon: MonitorPlay, label: 'Grafika' },
  psu: { icon: Zap, label: 'Zdroj' },
  monitor: { icon: Monitor, label: 'Monitor' },
  keyboard: { icon: Keyboard, label: 'Klávesnice' },
  mouse: { icon: Mouse, label: 'Myš' },
  power_cable: { icon: Plug, label: 'Kabel 230 V' },
};

export function BottomDock({
  phase,
  installed,
  selectedId,
  readyToPowerOn,
  isPoweredOn,
  collapsed,
  onToggleCollapse,
  onSelectComponent,
  onPowerOn,
  onOpenResults,
}: BottomDockProps) {
  const phase1Items = PC_COMPONENTS.filter((c) => c.phase === 1);
  const phase2Items = PC_COMPONENTS.filter((c) => c.phase === 2);

  const renderSlot = (item: (typeof PC_COMPONENTS)[number], locked: boolean) => {
    const isDone = installed.includes(item.id);
    const isSelected = selectedId === item.id;
    const { icon: Icon, label } = COMPONENT_META[item.id];

    return (
      <button
        key={item.id}
        type="button"
        aria-label={item.name}
        onClick={() => onSelectComponent(item.id)}
        className={`relative flex flex-col items-center justify-center gap-1 min-w-[68px] sm:min-w-[78px] px-2 pt-2 pb-1.5 hud-chamfer-sm border transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
          isSelected
            ? 'bg-cyan-500/22 border-cyan-400 text-white -translate-y-1 shadow-[0_4px_0_rgba(8,145,178,0.65)]'
            : isDone
              ? 'bg-emerald-950/75 border-emerald-500/50 text-emerald-200 hover:bg-emerald-900/75'
              : locked
                ? 'bg-[#0e1218]/75 border-slate-700/60 text-slate-500 hover:text-slate-300'
                : 'bg-[#171c26]/95 border-slate-600/55 text-slate-200 hover:bg-[#1f2633] hover:border-cyan-400/60 hover:text-white'
        }`}
      >
        {/* Barevný horní pruh vzácnosti / kategorie */}
        <span
          className="absolute top-0 left-2 right-2 h-[2px]"
          style={{
            backgroundColor: isDone ? '#34d399' : locked ? '#475569' : item.accentColor,
          }}
          aria-hidden="true"
        />

        {isDone && (
          <span
            className="absolute top-1 right-1 w-3.5 h-3.5 rounded-[2px] bg-emerald-500 text-[#051b12] flex items-center justify-center"
            aria-hidden="true"
          >
            <Check className="w-2.5 h-2.5 stroke-[3]" />
          </span>
        )}
        {locked && !isDone && (
          <Lock
            className="absolute top-1 right-1 w-2.5 h-2.5 text-slate-500"
            aria-hidden="true"
          />
        )}

        <Icon
          className={`w-4 h-4 shrink-0 ${
            isSelected
              ? 'text-cyan-300'
              : isDone
                ? 'text-emerald-400'
                : locked
                  ? 'text-slate-500'
                  : 'text-slate-300'
          }`}
          aria-hidden="true"
        />
        <span className="font-display text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide leading-none">
          {label}
        </span>
      </button>
    );
  };

  return (
    <div className="pointer-events-none flex flex-col items-center w-full px-3 pb-2.5">
      {/* Herní CTA tlačítko Power když je vše osazeno */}
      {readyToPowerOn && (
        <button
          type="button"
          onClick={onPowerOn}
          data-testid="power-on-button"
          className="pointer-events-auto mb-2.5 flex items-center gap-2.5 px-7 py-3 bg-emerald-500 hover:bg-emerald-400 text-[#041b11] font-display font-bold uppercase tracking-wider text-base hud-chamfer shadow-[0_5px_0_#047857,0_12px_24px_rgba(0,0,0,0.5)] active:translate-y-[3px] active:shadow-[0_2px_0_#047857] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
        >
          <Power className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
          <span>Zapnout počítač</span>
        </button>
      )}

      {isPoweredOn && (
        <button
          type="button"
          onClick={onOpenResults}
          className="pointer-events-auto mb-2.5 flex items-center gap-2 px-6 py-2.5 bg-amber-400 hover:bg-amber-300 text-[#1d1403] font-display font-bold uppercase tracking-wider text-sm hud-chamfer shadow-[0_4px_0_#b45309,0_10px_20px_rgba(0,0,0,0.45)] active:translate-y-[2px] active:shadow-[0_2px_0_#b45309] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
        >
          <span>Zobrazit hodnocení</span>
        </button>
      )}

      {/* Držadlo pro sbalení inventáře */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        className="pointer-events-auto flex items-center gap-1.5 px-3.5 py-1 bg-[#111620]/94 border border-b-0 border-slate-500/40 hud-chamfer-sm rounded-b-none text-[10px] font-display font-bold uppercase tracking-widest text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Inventář ({installed.length}/{TOTAL_COMPONENTS})
            </span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Skrýt inventář</span>
            <span className="hidden sm:inline hud-keycap ml-1">H</span>
          </>
        )}
      </button>

      {/* Herní spodní hotbar / inventář dílů */}
      {!collapsed && (
        <section
          aria-label="Přehled komponent"
          className="pointer-events-auto w-full max-w-[1060px] hud-chamfer hud-stripes bg-[#10141d]/94 border border-slate-500/40 px-3 py-2 shadow-[0_12px_28px_rgba(0,0,0,0.55)]"
        >
          <div className="flex items-center justify-start lg:justify-center gap-1.5 overflow-x-auto no-scrollbar pt-1 pb-0.5">
            {/* Fáze 1 */}
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-cyan-400/90 mr-0.5 px-1.5 py-1 bg-cyan-500/10 border border-cyan-500/25 hud-chamfer-sm whitespace-nowrap">
                F1
              </span>
              {phase1Items.map((item) => renderSlot(item, false))}
            </div>

            <div className="h-10 w-px bg-slate-600/55 shrink-0 mx-1.5" aria-hidden="true" />

            {/* Fáze 2 */}
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-widest mr-0.5 px-1.5 py-1 border hud-chamfer-sm whitespace-nowrap ${
                  phase < 2
                    ? 'bg-slate-800/70 border-slate-700 text-slate-500'
                    : 'bg-violet-500/15 border-violet-400/40 text-violet-300'
                }`}
              >
                {phase < 2 && <Lock className="w-2.5 h-2.5" aria-hidden="true" />}
                <span>F2</span>
              </span>
              {phase2Items.map((item) => renderSlot(item, phase < 2 && !installed.includes(item.id)))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
