import React, { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { AppState, Milestone, Vaccine } from '../types';
import { CheckIcon } from './Icons';
import Growth from './Growth';
import AllergenPanel from './AllergenPanel';
import VisitSummary from './VisitSummary';
import { OlderLogsState } from '../services/olderLogs';
import { requireLoaded, saveShared } from '../services/sharedState';
import { HealthTab, buildVaccineCalendar, getOpenVaccineGroups, getVaccineDueDate, isVaccineTooLate } from '../services/care';
import { downloadFile, getCompletedMonths } from '../utils';

type HealthItem = Vaccine | Milestone;

interface HealthProps {
  appState: AppState;
  setAppState: React.Dispatch<React.SetStateAction<AppState>>;
  initialTab?: HealthTab;
  older: OlderLogsState;
  onLoadOlder: (untilTs?: number) => Promise<void>;
}

const TABS: { id: HealthTab; label: string }[] = [
  { id: 'growth', label: '成長' }, { id: 'vaccines', label: '疫苗' }, { id: 'foods', label: '食物' },
  { id: 'milestones', label: '發展' }, { id: 'visit', label: '覆診' }
];

const CATEGORY_LABELS: Record<Milestone['category'], string> = { motor: '動作', language: '語言', cognitive: '認知', social: '社交' };

const ageLabel = (months: number) => {
  if (months === 0) return '出生時';
  if (months < 12) return `${months} 個月`;
  if (months % 12 === 0) return `${months / 12} 歲`;
  return `${Math.floor(months / 12)} 歲 ${months % 12} 個月`;
};

const complete = <T extends HealthItem>(items: T[], id: string): T[] => items.map(item => {
  if (item.id !== id) return item;
  if (!item.completed) return { ...item, completed: true, date: Date.now() };
  const { date, ...rest } = item;
  return { ...rest, completed: false } as T;
});

const Health: React.FC<HealthProps> = ({ appState, setAppState, initialTab = 'growth', older, onLoadOlder }) => {
  const [activeTab, setActiveTab] = useState<HealthTab>(initialTab);
  const { health, babyProfile, sharedLoaded } = appState;
  const now = Date.now();
  const ageMonths = getCompletedMonths(babyProfile.birthDate, now);
  const list = activeTab === 'vaccines' ? 'vaccines' : 'milestones';

  const saveList = (update: (items: HealthItem[]) => HealthItem[]) => {
    if (!requireLoaded(sharedLoaded)) return;
    saveShared({ health: { [list]: update(health[list]) } });
  };

  const toggle = (id: string) => saveList(items => complete(items, id));

  const changeDate = (id: string, value: string) => {
    const date = new Date(`${value}T00:00:00`);
    // Typing a year by hand passes through values like 0002 first.
    if (!value || Number.isNaN(date.getTime()) || date.getFullYear() < 2000) return;
    saveList(items => items.map(item => (item.id === id ? { ...item, date: date.getTime() } : item)));
  };

  const openGroups = useMemo(
    () => (sharedLoaded ? getOpenVaccineGroups(health.vaccines, babyProfile.birthDate, now) : []),
    [sharedLoaded, health.vaccines, babyProfile.birthDate]
  );
  const upcoming = openGroups.filter(group => group.daysLeft >= -14);
  const next = upcoming[0];

  const groups = useMemo(() => {
    const byAge = new Map<number, HealthItem[]>();
    (health[list] as HealthItem[])
      .filter(item => !('seasonal' in item && item.seasonal))
      .forEach(item => byAge.set(item.ageMonths, [...(byAge.get(item.ageMonths) || []), item]));
    return Array.from(byAge.entries()).sort((a, b) => a[0] - b[0]);
  }, [health, list]);
  const seasonal = health.vaccines.filter(vaccine => vaccine.seasonal);

  // Open the group that matters now; for vaccines also anything still missing.
  const focusAge = activeTab === 'vaccines'
    ? next?.ageMonths
    : groups.find(([age]) => age >= ageMonths)?.[0];
  const isOpen = (age: number) => age === focusAge
    || (activeTab === 'vaccines' && openGroups.some(group => group.ageMonths === age && group.daysLeft < 0));

  const saveCalendar = () => downloadFile(
    buildVaccineCalendar(upcoming, babyProfile.name), 'vaccines.ics', 'text/calendar'
  );

  const renderItem = (item: HealthItem) => {
    const tooLate = activeTab === 'vaccines' && isVaccineTooLate(item as Vaccine, ageMonths);
    const label = activeTab === 'vaccines' ? (item as Vaccine).name : (item as Milestone).description;
    return (
      <div key={item.id} className="flex items-start gap-2 border-t border-slate-100 py-2 pl-2 pr-4 dark:border-slate-800">
        <button
          onClick={() => toggle(item.id)}
          role="checkbox"
          aria-checked={item.completed}
          aria-label={label}
          className="grid h-11 w-11 shrink-0 place-items-center"
        >
          <span className={`grid h-6 w-6 place-items-center rounded-full border-2 ${item.completed ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-400 dark:border-slate-500'}`}>
            {item.completed && <CheckIcon className="h-3.5 w-3.5" />}
          </span>
        </button>
        <div className="min-w-0 flex-1 py-2.5">
          <p className={`text-sm font-medium ${item.completed ? 'text-slate-500 dark:text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>{label}</p>
          {activeTab === 'milestones' && (
            <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {CATEGORY_LABELS[(item as Milestone).category] || '其他'}
            </span>
          )}
          {tooLate && <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">已經過咗接種年齡，唔會再提醒</p>}
          {item.completed && (
            <label className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              日期
              <input
                type="date"
                value={item.date ? format(item.date, 'yyyy-MM-dd') : ''}
                onChange={event => changeDate(item.id, event.target.value)}
                className="rounded border border-slate-200 bg-transparent px-2 py-1 text-slate-700 dark:border-slate-700 dark:text-slate-200"
              />
            </label>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="page-shell h-full flex flex-col">
      <div className="segmented-control z-10 m-3 mb-0 flex shrink-0 justify-center gap-1 rounded-2xl p-1.5 dark:bg-slate-800">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            aria-pressed={activeTab === tab.id}
            className={`min-h-11 flex-1 whitespace-nowrap rounded-xl px-1 py-2 text-sm font-black transition-all ${activeTab === tab.id ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200 dark:shadow-none' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'growth' ? (
        <div className="flex-1 overflow-y-auto">
          <Growth appState={appState} setAppState={setAppState} />
        </div>
      ) : (
        <div key={activeTab} className="mx-auto w-full max-w-md flex-1 space-y-3 overflow-y-auto p-4 pb-24">
          {activeTab === 'foods' && <AllergenPanel appState={appState} older={older} onLoadOlder={onLoadOlder} />}
          {activeTab === 'visit' && <VisitSummary appState={appState} older={older} onLoadOlder={onLoadOlder} />}
          {activeTab === 'vaccines' && next && (
            <section className="ui-card rounded-3xl p-4">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">下一次疫苗</p>
              <h2 className="mt-0.5 text-lg font-black text-slate-800 dark:text-slate-100">
                {format(next.dueDate, 'yyyy年M月d日')}起（{ageLabel(next.ageMonths)}）
              </h2>
              <p className="mt-0.5 text-sm font-semibold text-slate-600 dark:text-slate-300">
                {next.daysLeft > 0 ? `仲有 ${next.daysLeft} 日` : '已經到期，可以打'} · 共 {next.missing.length} 項
              </p>
              <button onClick={saveCalendar} className="primary-action mt-3 w-full py-3 text-sm">加入手機日曆</button>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                日曆會喺 14 日前同 1 日前提醒你，唔使開住呢個 app。日期按年齡計，以診所安排為準。
              </p>
            </section>
          )}

          {activeTab === 'vaccines' && seasonal.length > 0 && (
            <section className="ui-card overflow-hidden rounded-3xl">
              <h2 className="bg-slate-50 px-4 py-3 font-bold text-slate-700 dark:bg-slate-900/50 dark:text-slate-300">每年</h2>
              {seasonal.map(renderItem)}
            </section>
          )}

          {(activeTab === 'vaccines' || activeTab === 'milestones') && groups.map(([age, items]) => {
            // Optional doses don't count towards "done".
            const needed = items.filter(item => !('optional' in item && item.optional));
            return (
            <AgeGroup
              // Start again once the saved data is in, so the right group opens.
              key={`${list}-${age}-${sharedLoaded}`}
              title={ageLabel(age)}
              subtitle={activeTab === 'vaccines' && sharedLoaded ? format(getVaccineDueDate(babyProfile.birthDate, age), 'yyyy年M月d日') : undefined}
              progress={`${needed.filter(item => item.completed).length} / ${needed.length} 完成`}
              startOpen={isOpen(age)}
            >
              {items.map(renderItem)}
            </AgeGroup>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface AgeGroupProps {
  title: string;
  subtitle?: string;
  progress: string;
  startOpen: boolean;
  children: React.ReactNode;
}

const AgeGroup: React.FC<AgeGroupProps> = ({ title, subtitle, progress, startOpen, children }) => {
  const [open, setOpen] = useState(startOpen);
  return (
    <section className="ui-card overflow-hidden rounded-3xl">
      <button
        onClick={() => setOpen(value => !value)}
        aria-expanded={open}
        className="flex min-h-12 w-full items-center gap-2 bg-slate-50 px-4 py-3 text-left dark:bg-slate-900/50"
      >
        <span className="font-bold text-slate-700 dark:text-slate-300">{title}</span>
        {subtitle && <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{subtitle}</span>}
        <span className="ml-auto text-xs font-medium text-slate-500 dark:text-slate-400">{progress}</span>
        <span aria-hidden="true" className={`text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}>⌄</span>
      </button>
      {open && children}
    </section>
  );
};

export default Health;
