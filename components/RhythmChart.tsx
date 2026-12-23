import React, { useState } from 'react';
import { format } from 'date-fns';
import { DayStats } from '../services/stats';
import { LogEntry } from '../types';
import { ACTIVITY_LABELS } from '../constants';
import { CHART_COLORS } from './chartTheme';

const HOURS = [0, 6, 12, 18, 24];
const SERIES = [
  { type: 'feeding', label: '餵奶', color: CHART_COLORS.milk, shape: 'rounded-full' },
  { type: 'solids', label: '副食', color: CHART_COLORS.solids, shape: 'rounded-[2px]' },
  { type: 'sleep', label: '沖涼', color: CHART_COLORS.wet, shape: 'rounded-[2px] rotate-45' }
] as const;

const minuteOfDay = (timestamp: number) => {
  const date = new Date(timestamp);
  return date.getHours() * 60 + date.getMinutes();
};

const describe = (log: LogEntry) =>
  `${format(log.startTime, 'M/d HH:mm')} ${ACTIVITY_LABELS[log.type]}${log.details.amountMl ? ` ${log.details.amountMl}ml` : ''}${log.details.foods?.length ? ` · ${log.details.foods.join('、')}` : ''}`;

// One row per day, newest on top, midnight to midnight. Dots that line up in a
// column mean a regular time.
const RhythmChart: React.FC<{ stats: DayStats[] }> = ({ stats }) => {
  const [selected, setSelected] = useState<LogEntry | null>(null);
  const rows = [...stats].reverse().slice(0, 14);

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
        {SERIES.map(series => (
          <span key={series.type} className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 ${series.shape}`} style={{ background: series.color }} />{series.label}
          </span>
        ))}
      </div>
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-10 right-2" aria-hidden="true">
          {HOURS.map(hour => (
            <span key={hour} className="absolute inset-y-0 w-px bg-slate-200 dark:bg-slate-700" style={{ left: `${hour / 24 * 100}%` }} />
          ))}
        </div>
        {rows.map(day => (
          <div key={day.key} className="flex h-6 items-center">
            <span className="w-10 shrink-0 text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">{day.isToday ? '今日' : day.label}</span>
            <div className="relative mr-2 h-full flex-1">
              {SERIES.flatMap(series => day.logs.filter(log => log.type === series.type).map(log => (
                <button
                  key={log.id}
                  type="button"
                  aria-label={describe(log)}
                  title={describe(log)}
                  onClick={() => setSelected(log)}
                  onMouseEnter={() => setSelected(log)}
                  className="absolute top-0 grid h-6 w-5 -translate-x-1/2 place-items-center"
                  style={{ left: `${minuteOfDay(log.startTime) / 1440 * 100}%` }}
                >
                  <span
                    className={`h-2.5 w-2.5 ring-2 ${selected?.id === log.id ? 'ring-slate-900 dark:ring-white' : 'ring-white dark:ring-[#131c31]'} ${series.shape}`}
                    style={{ background: series.color }}
                  />
                </button>
              )))}
            </div>
          </div>
        ))}
        <div className="relative ml-10 mr-2 mt-1 h-4 text-[11px] font-semibold text-slate-500 dark:text-slate-400" aria-hidden="true">
          {HOURS.map(hour => (
            <span key={hour} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${hour / 24 * 100}%` }}>{hour}時</span>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="mt-2 min-h-5 text-center text-xs font-bold text-slate-600 dark:text-slate-300">
        {selected ? describe(selected) : '撳一下圖上嘅點，可以睇時間同份量'}
      </p>
    </div>
  );
};

export default RhythmChart;
