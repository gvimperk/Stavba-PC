import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { FeedbackMessage } from '../game/rules';

interface FeedbackBannerProps {
  feedback: FeedbackMessage;
}

export function FeedbackBanner({ feedback }: FeedbackBannerProps) {
  const palette = {
    success: {
      box: 'bg-[#0b1b16]/95 border-emerald-400/70 border-l-4 border-l-emerald-400 text-emerald-50',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />,
      delta: 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40',
    },
    error: {
      box: 'bg-[#1f0e14]/95 border-rose-400/70 border-l-4 border-l-rose-400 text-rose-50',
      icon: <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />,
      delta: 'bg-rose-500/20 text-rose-300 border border-rose-400/40',
    },
    warning: {
      box: 'bg-[#1f180b]/95 border-amber-400/70 border-l-4 border-l-amber-400 text-amber-50',
      icon: <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />,
      delta: 'bg-amber-500/20 text-amber-300 border border-amber-400/40',
    },
    info: {
      box: 'bg-[#0d1824]/95 border-cyan-400/70 border-l-4 border-l-cyan-400 text-cyan-50',
      icon: <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />,
      delta: 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40',
    },
  }[feedback.tone];

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none max-w-sm w-full hud-chamfer border px-3.5 py-2.5 shadow-[0_10px_24px_rgba(0,0,0,0.5)] flex items-start gap-2.5 ${palette.box}`}
    >
      {palette.icon}
      <div className="min-w-0 flex-1 text-xs sm:text-sm leading-snug">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display font-bold uppercase tracking-wide">{feedback.title}</span>
          {typeof feedback.pointsDelta === 'number' && (
            <span className={`font-mono text-xs font-bold tabular-nums px-1.5 py-0.5 hud-chamfer-sm shrink-0 ${palette.delta}`}>
              {feedback.pointsDelta > 0 ? `+${feedback.pointsDelta}` : feedback.pointsDelta} b
            </span>
          )}
        </div>
        <p className="mt-0.5 text-slate-300 text-xs">{feedback.body}</p>
      </div>
    </div>
  );
}
