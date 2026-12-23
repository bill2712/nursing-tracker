import React, { useMemo, useState } from 'react';
import { AppState } from '../types';
import { HealthTab, getCareAlerts, getDueReminders } from '../services/care';
import { TrackerSummary, getCompletedMonths } from '../utils';
import { DEVELOPMENT_DATA } from '../data/developmentData';

export type NavigateToCare = (view: 'health' | 'checklist' | 'one-year' | 'settings', tab?: HealthTab) => void;

interface Props {
  appState: AppState;
  summary: TrackerSummary;
  now: number;
  onNavigate: NavigateToCare;
}

const DISMISSED_KEY = 'nurturetrack-dismissed-alerts';
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

const loadDismissed = (): Record<string, number> => {
  try { return JSON.parse(window.localStorage.getItem(DISMISSED_KEY) || '{}') || {}; }
  catch { return {}; }
};

const REMINDER_ICONS = { feeding: '🍼', diaper: '🧷', bath: '🛁' };

// One suggestion a day, going through the list for the baby's age.
const getDailyTip = (ageMonths: number, now: number) => {
  const month = [...DEVELOPMENT_DATA].reverse().find(item => item.month <= ageMonths);
  if (!month) return null;
  const tips = [...month.exercises, ...month.careTasks];
  const dayNumber = Math.floor((now - new Date(now).getTimezoneOffset() * 60000) / 86400000);
  return tips[dayNumber % tips.length] || null;
};

const ReminderPanel: React.FC<Props> = ({ appState, summary, now, onNavigate }) => {
  const [dismissed, setDismissed] = useState(loadDismissed);
  // One at a time, so the feed and diaper buttons stay near the top.
  const [expanded, setExpanded] = useState(false);
  const due = getDueReminders(summary.lastActivities, appState.reminders, now, appState.activeTimer);

  const { babyProfile, health, growth, allergens, logs, sharedLoaded } = appState;
  const day = new Date(now).toDateString();
  const alerts = useMemo(
    () => (sharedLoaded ? getCareAlerts({ babyProfile, health, growth, allergens, logs }, now) : []),
    [sharedLoaded, babyProfile, health, growth, allergens, logs, day]
  ).filter(alert => !(now - (dismissed[alert.id] || 0) < SNOOZE_MS));
  const tip = sharedLoaded ? getDailyTip(getCompletedMonths(babyProfile.birthDate, now), now) : null;

  const dismiss = (id: string) => {
    const next = Object.fromEntries(Object.entries({ ...dismissed, [id]: now }).filter(([, at]) => now - Number(at) < SNOOZE_MS)) as Record<string, number>;
    setDismissed(next);
    try { window.localStorage.setItem(DISMISSED_KEY, JSON.stringify(next)); } catch { /* lasts for this visit */ }
  };

  if (!due.length && !alerts.length && !tip) return null;

  return (
    <section aria-label="提醒" className="ui-card shrink-0 divide-y divide-slate-100 overflow-hidden dark:divide-slate-800">
      {due.map(item => (
        <div key={item.key} className="flex items-center gap-3 bg-amber-50 px-3.5 py-2.5 dark:bg-amber-950/40">
          <span className="text-xl" aria-hidden="true">{REMINDER_ICONS[item.key]}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-black text-slate-800 dark:text-slate-100">{item.title}</p>
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{item.detail}</p>
          </div>
        </div>
      ))}
      {(expanded ? alerts : alerts.slice(0, 1)).map(alert => (
        <div key={alert.id} className="flex items-center">
          <button onClick={() => onNavigate(alert.view, alert.healthTab)} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3.5 text-left">
            <span className="text-xl" aria-hidden="true">{alert.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-black text-slate-800 dark:text-slate-100">{alert.title}</span>
              <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">{alert.detail}</span>
            </span>
          </button>
          <button onClick={() => dismiss(alert.id)} aria-label={`一星期內唔再顯示：${alert.title}`} className="grid h-11 w-11 shrink-0 place-items-center text-lg text-slate-400">×</button>
        </div>
      ))}
      {alerts.length > 1 && (
        <button onClick={() => setExpanded(value => !value)} aria-expanded={expanded} className="min-h-10 w-full text-xs font-bold text-slate-600 dark:text-slate-300">
          {expanded ? '收起' : `仲有 ${alerts.length - 1} 項提醒`}
        </button>
      )}
      {tip && (expanded || !alerts.length) && (
        <button onClick={() => onNavigate('checklist')} className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
          <span className="text-xl" aria-hidden="true">💡</span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold text-slate-500 dark:text-slate-400">今日小貼士</span>
            <span className="block text-sm font-bold text-slate-700 dark:text-slate-200">{tip.title}</span>
          </span>
          <span className="text-slate-400" aria-hidden="true">›</span>
        </button>
      )}
    </section>
  );
};

export default ReminderPanel;
