import React, { useMemo } from 'react';
import { format } from 'date-fns';
import { ActivityType, LogEntry } from '../types';
import { ACTIVITY_LABELS } from '../constants';
import { layoutTimeline } from '../services/timelineLayout';

interface TimelineProps {
  logs: LogEntry[];
  dayString: string; // "yyyy-MM-dd"
  onEdit: (log: LogEntry) => void;
}

const HOURS = Array.from({ length: 23 }, (_, i) => i + 1);

const BLOCK_STYLES: Record<ActivityType, string> = {
  feeding: 'bg-pink-200 text-pink-900 dark:bg-pink-900/70 dark:text-pink-100',
  sleep: 'bg-indigo-200 text-indigo-900 dark:bg-indigo-900/70 dark:text-indigo-100',
  diaper: 'bg-emerald-200 text-emerald-900 dark:bg-emerald-900/70 dark:text-emerald-100',
  pumping: 'bg-cyan-200 text-cyan-900 dark:bg-cyan-900/70 dark:text-cyan-100',
  colic: 'bg-rose-200 text-rose-900 dark:bg-rose-900/70 dark:text-rose-100',
  solids: 'bg-orange-200 text-orange-900 dark:bg-orange-900/70 dark:text-orange-100',
  clear_snot: 'bg-sky-200 text-sky-900 dark:bg-sky-900/70 dark:text-sky-100',
  clean_mouth: 'bg-teal-200 text-teal-900 dark:bg-teal-900/70 dark:text-teal-100'
};

const DIAPER_LABELS: Record<string, string> = { wet: '濕片', dirty: '便便', mixed: '濕＋便' };

const describe = (log: LogEntry) => {
  const { amountMl, diaperState, foods } = log.details;
  const name = log.type === 'diaper' ? DIAPER_LABELS[diaperState || ''] || '換片' : ACTIVITY_LABELS[log.type];
  return [format(log.startTime, 'HH:mm'), name, amountMl ? `${amountMl}ml` : '', foods?.join('、') || ''].filter(Boolean).join(' ');
};

const Timeline: React.FC<TimelineProps> = ({ logs, dayString, onEdit }) => {
  const blocks = useMemo(() => layoutTimeline(logs, new Date(`${dayString}T00:00:00`).getTime()), [logs, dayString]);

  return (
    <div className="ui-card relative flex h-[1200px] overflow-hidden">
      <div className="relative w-12 shrink-0 select-none border-r border-slate-100 bg-slate-50 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
        {HOURS.map(hour => (
          <div key={hour} className="absolute w-full -translate-y-1/2 text-center" style={{ top: `${hour / 24 * 100}%` }}>{hour}:00</div>
        ))}
      </div>
      <div className="relative flex-1">
        {HOURS.map(hour => (
          <div key={hour} className="pointer-events-none absolute w-full border-t border-slate-100 dark:border-slate-800/50" style={{ top: `${hour / 24 * 100}%` }} />
        ))}
        {blocks.map(({ log, start, length, lane, lanes }) => (
          <button
            key={log.id}
            onClick={() => onEdit(log)}
            aria-label={`編輯 ${describe(log)}`}
            className={`absolute overflow-hidden rounded-md border border-white/60 px-1.5 text-left text-[11px] font-bold leading-[19px] dark:border-slate-950/60 ${BLOCK_STYLES[log.type]}`}
            style={{
              top: `${start / 1440 * 100}%`,
              height: `${length / 1440 * 100}%`,
              left: `calc(${lane / lanes * 100}% + 3px)`,
              width: `calc(${100 / lanes}% - 6px)`
            }}
          >
            <span className="block truncate">{describe(log)}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export default Timeline;
