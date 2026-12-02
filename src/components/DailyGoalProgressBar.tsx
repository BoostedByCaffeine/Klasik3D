import React from 'react';
import {
  Award,
  Banknote,
  Clock,
  Cloud,
  CloudRain,
  CloudSnow,
  Coffee,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import {
  ActiveShiftBoosters,
  GameMode,
  VIRTUAL_SHIFT_QUOTA_BONUS,
  VirtualShiftState,
  formatVirtualShiftClock,
} from '../game/rules';

interface DailyGoalProgressBarProps {
  day: number;
  mode: GameMode;
  cash: number;
  dailyRevenue: number;
  dailyGoal: number;
  dailyOrderQuota: number;
  cupsServedToday: number;
  satisfactionScore: number;
  liveClockLabel: string;
  virtualShift?: VirtualShiftState;
  activeShiftBoosters?: ActiveShiftBoosters;
}

export const DailyGoalProgressBar: React.FC<DailyGoalProgressBarProps> = ({
  day,
  mode,
  cash,
  dailyOrderQuota,
  cupsServedToday,
  satisfactionScore,
  liveClockLabel,
  virtualShift,
  activeShiftBoosters,
}) => {
  const shiftNumber = virtualShift?.shiftNumber ?? day;
  const shiftOrders = virtualShift?.ordersCompleted ?? cupsServedToday;
  const shiftQuotaTarget = virtualShift?.quotaTarget ?? dailyOrderQuota;
  const quotaPct = Math.min(
    100,
    Math.round((shiftOrders / Math.max(1, shiftQuotaTarget)) * 100)
  );
  const quotaMet = shiftOrders >= shiftQuotaTarget;
  const shiftClockText = virtualShift
    ? virtualShift.phase === 'closing'
      ? 'Closing · 5:00 PM'
      : formatVirtualShiftClock(virtualShift.elapsedSec, virtualShift.durationSec)
    : liveClockLabel;
  const boosterShifts = activeShiftBoosters?.tipAndPatienceShiftsRemaining ?? 0;

  const WeatherIcon =
    virtualShift?.weatherProfile === 'snowy'
      ? CloudSnow
      : virtualShift?.weatherProfile === 'rainy' ||
        virtualShift?.weatherProfile === 'afternoon_shower'
      ? CloudRain
      : virtualShift?.weatherProfile === 'overcast'
      ? Cloud
      : Sun;

  return (
    <div className="flex items-center gap-2 sm:gap-2.5 text-xs font-mono tabular-nums whitespace-nowrap shrink-0 glass-text-crisp">
      {/* Cash Readout */}
      <div className="flex items-center gap-1 font-bold text-white" data-testid="hud-cash">
        <Banknote className="w-3.5 h-3.5 text-[#34D399] shrink-0" strokeWidth={2.2} aria-hidden="true" />
        <span>
          <span className="text-[#34D399]">$</span>
          {Math.round(cash)}
        </span>
      </div>

      <span className="text-white/15" aria-hidden="true">
        |
      </span>

      {/* Virtual Shift Goal Progress Bar (0/10 Orders per 6m Shift) */}
      <div
        className={`flex items-center gap-1.5 font-semibold ${
          quotaMet ? 'text-[#34D399]' : 'text-white'
        }`}
        title={`Shift #${shiftNumber} Goal: ${Math.round(shiftOrders)} / ${shiftQuotaTarget} Orders (+$${VIRTUAL_SHIFT_QUOTA_BONUS} Shift Bonus)`}
        data-testid="hud-cups-served"
      >
        <span
          data-testid="hud-shift-number"
          className="text-[11px] font-sans font-semibold text-[#A1A1AA] hidden md:inline"
        >
          Shift #{shiftNumber}
        </span>
        <Coffee className="w-3.5 h-3.5 text-[#E4E4E7] shrink-0" strokeWidth={2.2} aria-hidden="true" />
        <div className="w-12 sm:w-16 h-2 rounded-full bg-[#27272A] border border-white/15 overflow-hidden">
          <div
            className={`h-full transition-all duration-200 ${
              quotaMet
                ? 'bg-gradient-to-r from-[#34D399] to-teal-300'
                : 'hud-platinum-bar'
            }`}
            style={{ width: `${quotaPct}%` }}
          />
        </div>
        <span className="text-[11px]">
          {Math.round(shiftOrders)}/{shiftQuotaTarget}
        </span>
        {quotaMet && (
          <span className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0 rounded bg-[#34D399]/18 border border-[#34D399]/45 text-[9px] text-[#34D399] font-bold">
            <Award className="w-2.5 h-2.5 shrink-0" strokeWidth={2.4} />
            <span>+${VIRTUAL_SHIFT_QUOTA_BONUS}</span>
          </span>
        )}
      </div>

      {boosterShifts > 0 && (
        <span
          data-testid="hud-shift-booster"
          title={`Welcome Booster Active: +50% Tips & +25% Patience (${boosterShifts} shift${boosterShifts === 1 ? '' : 's'} left)`}
          className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/18 border border-amber-400/45 text-[9px] text-amber-200 font-bold"
        >
          <Zap className="w-2.5 h-2.5 shrink-0" strokeWidth={2.4} />
          <span>+50% Tips ({boosterShifts}s)</span>
        </span>
      )}

      <span className="text-white/15 hidden sm:inline" aria-hidden="true">
        |
      </span>

      {/* Vibe / Satisfaction */}
      <div
        className="hidden sm:flex items-center gap-1 text-[#E4E4E7] font-semibold"
        title="Cafe Satisfaction Vibe"
      >
        <Sparkles className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" strokeWidth={2.2} aria-hidden="true" />
        <span>{Math.round(satisfactionScore)}%</span>
      </div>

      <span className="text-white/15" aria-hidden="true">
        |
      </span>

      {/* Virtual Shift Clock (9:00 AM - 5:00 PM) + Dynamic Weather Icon */}
      <div
        className={`flex items-center gap-1 font-bold ${
          virtualShift?.phase === 'closing' ? 'text-amber-300' : 'text-white'
        }`}
        title={
          mode === 'zen'
            ? `Zen Mode · Shift Clock (${shiftClockText})`
            : `Virtual Shift Clock (9:00 AM–5:00 PM · 6m 00s shift)`
        }
        data-testid="hud-live-clock"
      >
        <WeatherIcon
          className="w-3.5 h-3.5 text-amber-300/90 shrink-0 hidden sm:block"
          strokeWidth={2.1}
          aria-hidden="true"
        />
        <Clock className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" strokeWidth={2.2} aria-hidden="true" />
        <span>{mode === 'zen' ? `ZEN · ${shiftClockText}` : shiftClockText}</span>
      </div>
    </div>
  );
};
