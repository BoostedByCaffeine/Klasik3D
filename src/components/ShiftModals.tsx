import React from 'react';
import { Award, Clock, CloudRain, CloudSnow, Coffee, Play, Sparkles, Sun } from 'lucide-react';
import {
  ActiveShiftBoosters,
  MachineSkinId,
  ShiftWeatherProfile,
  VirtualShiftState,
  computeShiftQuotaBonus,
} from '../game/rules';

function formatWeatherProfileLabel(profile: ShiftWeatherProfile): string {
  switch (profile) {
    case 'overcast':
      return 'Overcast Clouds';
    case 'afternoon_shower':
      return 'Afternoon Shower';
    case 'rainy':
      return 'Steady Rain';
    case 'snowy':
      return 'Winter Snowfall';
    default:
      return 'Clear Skies';
  }
}

interface ShiftQuotaPromptModalProps {
  shift: VirtualShiftState;
  equippedMachineSkin: MachineSkinId;
  onContinueCurrentShift: () => void;
  onStartNextShift: () => void;
}

export const ShiftQuotaPromptModal: React.FC<ShiftQuotaPromptModalProps> = ({
  shift,
  equippedMachineSkin,
  onContinueCurrentShift,
  onStartNextShift,
}) => {
  const bonus = computeShiftQuotaBonus({
    equippedMachineSkin,
  });

  return (
    <div
      data-testid="shift-quota-prompt-modal"
      className="absolute inset-0 hud-safe-frame z-50 flex items-center justify-center bg-black/72 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shift-quota-title"
    >
      <div className="w-full max-w-md max-h-full touch-scroll-y rounded-2xl bg-[#0B0C10]/95 border border-emerald-400/40 shadow-2xl p-4 sm:p-5 space-y-3.5 sm:space-y-4 text-zinc-100">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/18 border border-emerald-400/45 flex items-center justify-center text-emerald-300 shrink-0">
            <Award className="w-5 h-5" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 font-bold">
              Shift #{shift.shiftNumber} Goal Reached
            </div>
            <h2
              id="shift-quota-title"
              className="text-lg font-bold font-display text-white leading-tight"
            >
              {shift.quotaTarget}/{shift.quotaTarget} Orders Served!
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              You earned a <strong className="text-emerald-300 font-mono">+${bonus}</strong> Shift
              Goal Bonus. Wrap up now for a fresh morning rush, or stay open until 5:00 PM for extra
              tips!
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center font-mono tabular-nums">
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
            <div className="text-[10px] text-zinc-400 font-sans">Served</div>
            <div className="text-base font-bold text-white">{shift.stats.ordersServed}</div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
            <div className="text-[10px] text-zinc-400 font-sans">Revenue</div>
            <div className="text-base font-bold text-emerald-300">
              ${Math.round(shift.stats.revenueEarned)}
            </div>
          </div>
          <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
            <div className="text-[10px] text-zinc-400 font-sans">Tips</div>
            <div className="text-base font-bold text-amber-300">
              ${Math.round(shift.stats.tipsEarned)}
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            data-testid="btn-continue-current-shift"
            onClick={onContinueCurrentShift}
            className="flex-1 py-2.5 px-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-bold text-white cursor-pointer transition-colors"
          >
            Keep Playing Until 5:00 PM
          </button>
          <button
            type="button"
            data-testid="btn-start-next-shift-early"
            onClick={onStartNextShift}
            className="flex-1 py-2.5 px-3.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 transition-colors"
          >
            <Play className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
            <span>Start Shift #{shift.shiftNumber + 1}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface ShiftSummaryModalProps {
  shift: VirtualShiftState;
  boosters: ActiveShiftBoosters;
  satisfactionScore: number;
  cash: number;
  onStartNextShift: () => void;
}

export const ShiftSummaryModal: React.FC<ShiftSummaryModalProps> = ({
  shift,
  boosters,
  satisfactionScore,
  cash,
  onStartNextShift,
}) => {
  const WeatherIcon =
    shift.weatherProfile === 'snowy'
      ? CloudSnow
      : shift.weatherProfile === 'rainy' || shift.weatherProfile === 'afternoon_shower'
      ? CloudRain
      : Sun;

  return (
    <div
      data-testid="shift-summary-modal"
      className="absolute inset-0 hud-safe-frame z-50 flex items-center justify-center bg-black/76 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shift-summary-title"
    >
      <div className="w-full max-w-md max-h-full touch-scroll-y rounded-2xl bg-[#0B0C10]/96 border border-white/18 shadow-2xl p-4 sm:p-5 space-y-3.5 sm:space-y-4 text-zinc-100">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 font-bold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
              <span>5:00 PM Closing Bell · Shift #{shift.shiftNumber} Complete</span>
            </div>
            <h2
              id="shift-summary-title"
              className="text-lg font-bold font-display text-white mt-0.5"
            >
              Shift Summary
            </h2>
          </div>
          <div className="inline-flex items-center gap-1 text-[11px] font-mono text-zinc-300 px-2 py-1 rounded-lg bg-white/[0.06] border border-white/10">
            <WeatherIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" strokeWidth={2.1} />
            <span>{formatWeatherProfileLabel(shift.weatherProfile)}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 font-mono tabular-nums">
          <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-0.5">
            <div className="text-[11px] text-zinc-400 font-sans flex items-center gap-1">
              <Coffee className="w-3.5 h-3.5 text-zinc-300" strokeWidth={2.1} />
              <span>Orders Served</span>
            </div>
            <div className="text-lg font-bold text-white">
              {shift.stats.ordersServed}{' '}
              <span className="text-xs text-zinc-400 font-normal">/ {shift.quotaTarget} goal</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-0.5">
            <div className="text-[11px] text-zinc-400 font-sans">Shift Revenue</div>
            <div className="text-lg font-bold text-emerald-300">
              ${Math.round(shift.stats.revenueEarned).toLocaleString()}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-0.5">
            <div className="text-[11px] text-zinc-400 font-sans">Tips &amp; Quota Bonus</div>
            <div className="text-base font-bold text-amber-300">
              ${Math.round(shift.stats.tipsEarned)} tips
              {shift.stats.quotaBonusEarned > 0 ? ` · +$${shift.stats.quotaBonusEarned}` : ''}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-0.5">
            <div className="text-[11px] text-zinc-400 font-sans flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-zinc-300" strokeWidth={2.1} />
              <span>Cafe Vibe · Cash</span>
            </div>
            <div className="text-base font-bold text-white">
              {Math.round(satisfactionScore)}% · ${Math.round(cash).toLocaleString()}
            </div>
          </div>
        </div>

        {boosters.tipAndPatienceShiftsRemaining > 0 && (
          <div className="px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-400/35 text-xs text-amber-200 flex items-center justify-between">
            <span>Tip &amp; Patience Booster Active</span>
            <span className="font-mono font-bold">
              {Math.max(0, boosters.tipAndPatienceShiftsRemaining - 1)} shift(s) left after this
            </span>
          </div>
        )}

        <button
          type="button"
          data-testid="btn-start-next-shift-summary"
          onClick={onStartNextShift}
          className="w-full py-3 px-4 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 text-sm font-bold cursor-pointer flex items-center justify-center gap-2 transition-colors"
        >
          <Play className="w-4 h-4 shrink-0" strokeWidth={2.4} />
          <span>Open Cafe for Shift #{shift.shiftNumber + 1} (9:00 AM)</span>
        </button>
      </div>
    </div>
  );
};
