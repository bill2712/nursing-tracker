import React, { useState, useMemo, useEffect, useRef } from 'react';
import { AppState } from '../types';
import { DEVELOPMENT_DATA } from '../data/developmentData';
import { ONE_YEAR_FROM_MONTH, ONE_YEAR_PLAN, ONE_YEAR_UNTIL_MONTH } from '../data/oneYearPlan';
import { setChecklistItem } from '../services/sharedState';
import { getCompletedMonths } from '../utils';

const chipClass = (selected: boolean) => `snap-start shrink-0 px-4 py-2 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${selected
  ? 'bg-indigo-500 text-white shadow-md shadow-indigo-200 dark:shadow-none'
  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'}`;

interface DevelopmentChecklistProps {
  appState: AppState;
  startWithPlan?: boolean;
}

const DevelopmentChecklist: React.FC<DevelopmentChecklistProps> = ({ appState, startWithPlan = false }) => {
  // Opens at the baby's age; a tapped month wins after that.
  const age = getCompletedMonths(appState.babyProfile.birthDate);
  const currentMonth = [...DEVELOPMENT_DATA].reverse().find(d => d.month <= age)?.month ?? 0;
  const [pickedMonth, setSelectedMonth] = useState<number | null>(null);
  const [showPlan, setShowPlan] = useState(startWithPlan);
  const planIsNow = age >= ONE_YEAR_FROM_MONTH && age < ONE_YEAR_UNTIL_MONTH;
  const selectedMonth = showPlan ? null : pickedMonth ?? currentMonth;
  const selectedChip = useRef<HTMLButtonElement>(null);
  useEffect(() => { selectedChip.current?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [selectedMonth, showPlan]);

  const completedItems = appState.completedChecklistItems || [];

  const handleToggle = (id: string) => setChecklistItem(id, !completedItems.includes(id));

  const currentData = useMemo(() => {
    return DEVELOPMENT_DATA.find(d => d.month === selectedMonth) || DEVELOPMENT_DATA[0];
  }, [selectedMonth]);

  // Warning signs are things to watch for, not things to complete.
  const calculateProgress = (all: any[]) => {
    const items = all.filter(item => !item.id.includes('warn'));
    if (items.length === 0) return 0;
    const completed = items.filter(item => completedItems.includes(item.id)).length;
    return Math.round((completed / items.length) * 100);
  };

  const renderSection = (title: string, items: any[], icon: string, bgColor: string, textColor: string) => {
    if (!items || items.length === 0) return null;
    
    return (
      <div className="ui-card mb-6 overflow-hidden">
        <div className={`px-4 py-3 ${bgColor} border-b border-slate-100 dark:border-slate-800 flex justify-between items-center`}>
          <div className="flex items-center gap-2">
            <span className="text-xl">{icon}</span>
            <span className={`font-bold ${textColor}`}>{title}</span>
          </div>
          <span className="text-xs font-bold text-slate-600 bg-white/50 dark:bg-slate-800 dark:text-slate-300 px-2 py-1 rounded-full">
            {calculateProgress(items)}%
          </span>
        </div>
        
        <div className="divide-y divide-slate-50 dark:divide-slate-800/50">
          {items.map(item => {
            const isCompleted = completedItems.includes(item.id);
            const isWarning = item.id.includes('warn');
            
            return (
              <label 
                key={item.id} 
                className={`flex items-start gap-3 p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${isCompleted ? 'opacity-60' : ''}`}
              >
                <div className="relative flex items-center justify-center mt-0.5">
                  <input 
                    type="checkbox" 
                    checked={isCompleted}
                    onChange={() => handleToggle(item.id)}
                    className="peer sr-only"
                  />
                  <div className={`w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all
                    ${isCompleted 
                      ? 'bg-indigo-500 border-indigo-500 text-white' 
                      : 'border-slate-300 dark:border-slate-600 bg-transparent'}`}
                  >
                    {isCompleted && (
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                </div>
                
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`font-bold text-sm ${isCompleted ? 'text-slate-500 line-through' : isWarning ? 'text-amber-600 dark:text-amber-500' : 'text-slate-800 dark:text-slate-200'}`}>
                      {item.title}
                    </span>
                    {isWarning && !isCompleted && (
                      <span className="text-[10px] bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded font-bold">注意</span>
                    )}
                  </div>
                  <p className={`text-xs mt-1 leading-relaxed ${isCompleted ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
                    {item.description}
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="page-shell flex flex-col h-full">
      {/* Month Selector Header */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 pb-2 pt-4 px-4 shrink-0 z-10 sticky top-0 shadow-sm">
        <p className="page-eyebrow px-1">按年齡睇</p>
        <h1 className="page-title mb-4 mt-1 px-1">成長發展</h1>
        
        <div className="flex overflow-x-auto no-scrollbar gap-2 pb-2 -mx-2 px-2 snap-x">
          {DEVELOPMENT_DATA.map(data => (
            <React.Fragment key={data.month}>
            {/* Sits just before the first birthday. */}
            {data.month === 12 && (
              <button ref={showPlan ? selectedChip : undefined} aria-pressed={showPlan} onClick={() => setShowPlan(true)} className={chipClass(showPlan)}>
                1 歲過渡{appState.sharedLoaded && planIsNow ? ' · 而家' : ''}
              </button>
            )}
            <button
              ref={selectedMonth === data.month ? selectedChip : undefined}
              aria-pressed={selectedMonth === data.month}
              onClick={() => { setShowPlan(false); setSelectedMonth(data.month); }}
              className={chipClass(selectedMonth === data.month)}
            >
              {data.month === 0 ? '初生' : `${data.month}個月`}{appState.sharedLoaded && data.month === currentMonth ? ' · 而家' : ''}
            </button>
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 pb-24 max-w-md mx-auto w-full">
        {/* Month Summary Card */}
        <div className="rounded-3xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 p-5 text-white shadow-xl shadow-indigo-200/60 dark:shadow-none mb-6">
          <h2 className="text-xl font-bold mb-2">{showPlan ? '1 歲過渡清單' : currentData.title}</h2>
          <p className="text-sm opacity-90 leading-relaxed">{showPlan ? '由奶同糊仔，慢慢轉做杯同家常飯。唔使一次過做晒，由 9 個月到歲半逐樣嚟。如果有敏感、早產或者體重問題，先問醫生。' : currentData.description}</p>
        </div>

        {/* Categories */}
        {showPlan ? ONE_YEAR_PLAN.map(group => (
          <React.Fragment key={group.title}>
            {renderSection(group.title, group.items, group.icon, "bg-rose-50 dark:bg-rose-900/10", "text-rose-800 dark:text-rose-400")}
          </React.Fragment>
        )) : <>
        {renderSection("能力與表現", currentData.abilities, "✨", "bg-amber-50 dark:bg-amber-900/10", "text-amber-800 dark:text-amber-500")}
        {renderSection("每日互動與運動", currentData.exercises, "🏃‍♂️", "bg-emerald-50 dark:bg-emerald-900/10", "text-emerald-800 dark:text-emerald-500")}
        {renderSection("照顧指南", currentData.careTasks, "❤️", "bg-rose-50 dark:bg-rose-900/10", "text-rose-800 dark:text-rose-400")}
        </>}
      </div>
    </div>
  );
};

export default DevelopmentChecklist;
