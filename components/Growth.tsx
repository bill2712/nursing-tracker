import React, { useState, useMemo } from 'react';
import { AppState, GrowthEntry } from '../types';
import { generateId, kgToLb, lbToKg, cmToIn, inToCm, formatWeight, formatLength, getAgeInMonths, calculatePercentile, getGrowthViewMaxAge, getWhoDatasetKey, interpolateLms, isFutureTime, toLocalInputValue } from '../utils';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { WHO_STANDARDS } from './WHOStandards';
import { differenceInCalendarDays, format } from 'date-fns';
import { addGrowth, removeGrowth, replaceGrowth, saveProfile } from '../services/sharedState';
import { showToast, vibrate } from './Toast';
import ModalPortal from './ModalPortal';
import { CHART_COLORS } from './chartTheme';

interface GrowthProps {
  appState: AppState;
  setAppState: React.Dispatch<React.SetStateAction<AppState>>;
}

const RECENT_MONTHS = 6;

// Names each WHO line at its right end, so no colour key is needed.
const endLabel = (text: string, count: number, color: string) => ({ x, y, index }: any) => (
  index === count - 1 ? <text x={x + 4} y={y + 4} fontSize={11} fontWeight={700} fill={color}>{text}</text> : <g />
);

const Growth: React.FC<GrowthProps> = ({ appState }) => {
  const [showAll, setShowAll] = useState(false);
  const [activeTab, setActiveTab] = useState<'weight' | 'length' | 'head'>('weight');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [date, setDate] = useState(() => toLocalInputValue(Date.now()));
  const [weight, setWeight] = useState(''); // User input value
  const [length, setLength] = useState(''); // User input value
  const [head, setHead] = useState(''); // User input value
  const [notes, setNotes] = useState('');

  const profile = appState.babyProfile;

  const sortedGrowth = useMemo(() => {
    return [...(appState.growth || [])].sort((a, b) => a.date - b.date);
  }, [appState.growth]);

  const toggleUnit = (type: 'weight' | 'length') => saveProfile(type === 'weight'
    ? { weightUnit: profile.weightUnit === 'kg' ? 'lb' : 'kg' }
    : { lengthUnit: profile.lengthUnit === 'cm' ? 'in' : 'cm' });

  const initAdd = () => {
    setDate(toLocalInputValue(Date.now()));
    setWeight('');
    setLength('');
    setHead('');
    setNotes('');
    setEditingId(null);
    setIsAdding(true);
  };

  const handleEdit = (entry: GrowthEntry) => {
    setDate(toLocalInputValue(entry.date));
    
    // Convert stored metric values to display unit
    if (entry.weight) {
        setWeight(profile.weightUnit === 'kg' ? entry.weight.toString() : kgToLb(entry.weight).toFixed(2));
    } else {
        setWeight('');
    }

    if (entry.length) {
        setLength(profile.lengthUnit === 'cm' ? entry.length.toString() : cmToIn(entry.length).toFixed(1));
    } else {
        setLength('');
    }

    if (entry.headCircumference) {
        setHead(profile.lengthUnit === 'cm' ? entry.headCircumference.toString() : cmToIn(entry.headCircumference).toFixed(1));
    } else {
        setHead('');
    }

    setNotes(entry.notes || '');
    setEditingId(entry.id);
    setIsAdding(true);
  };

  const saveEntry = () => {
    const entryDate = new Date(date).getTime();
    if (!date || !Number.isFinite(entryDate)) {
      alert('請選擇日期');
      return;
    }
    if (isFutureTime(entryDate)) {
      alert('日期不能遲於現在');
      return;
    }

    // Parse inputs based on current unit settings
    let finalWeight = parseFloat(weight);
    let finalLength = parseFloat(length);
    let finalHead = parseFloat(head);

    if (profile.weightUnit === 'lb' && !isNaN(finalWeight)) finalWeight = lbToKg(finalWeight);
    if (profile.lengthUnit === 'in') {
        if (!isNaN(finalLength)) finalLength = inToCm(finalLength);
        if (!isNaN(finalHead)) finalHead = inToCm(finalHead);
    }

    const newEntry = {
        id: editingId || generateId(),
        date: entryDate,
    } as GrowthEntry;
    if (finalWeight > 0) newEntry.weight = finalWeight;
    if (finalLength > 0) newEntry.length = finalLength;
    if (finalHead > 0) newEntry.headCircumference = finalHead;
    if (notes.trim()) newEntry.notes = notes.trim();

    if (!newEntry.weight && !newEntry.length && !newEntry.headCircumference) {
      alert('請最少輸入體重、身高或頭圍其中一項');
      return;
    }

    // Usually a slip of the decimal point or the wrong unit.
    const outside = (value: number | undefined, min: number, max: number) => value !== undefined && (value < min || value > max);
    if (outside(newEntry.weight, 1, 40) || outside(newEntry.length, 30, 130) || outside(newEntry.headCircumference, 25, 60)) {
      alert(`數字好似唔啱，請檢查小數點同單位（而家用 ${profile.weightUnit} / ${profile.lengthUnit}）`);
      return;
    }

    const previous = editingId ? appState.growth.find(g => g.id === editingId) : undefined;

    // Close right away. Waiting for the server kept the sheet open on a slow
    // connection, and tapping save again added the same measurement twice.
    setIsAdding(false);
    vibrate();
    showToast({ message: editingId ? '已更新成長紀錄' : '已新增成長紀錄' });
    if (previous) replaceGrowth(previous, newEntry); else addGrowth(newEntry);
  };

  const deleteEntry = (id: string) => {
    const entry = appState.growth.find(g => g.id === id);
    if (entry && confirm("確定要刪除此成長紀錄？")) {
        setIsAdding(false);
        setEditingId(null);
        showToast({ message: '已刪除成長紀錄' });
        removeGrowth(entry);
    }
  };

  // Chart Data Preparation
  const chartData = useMemo(() => {
    const standards = WHO_STANDARDS;
    const gender = getWhoDatasetKey(profile.gender);
    
    const dataPoints = sortedGrowth.map(g => {
       const ageMonths = getAgeInMonths(profile.birthDate, g.date);
       
       let val = 0;
       if (activeTab === 'weight') val = g.weight || 0;
       if (activeTab === 'length') val = g.length || 0;
       if (activeTab === 'head') val = g.headCircumference || 0;

       // Filter out empty values for the active chart
       if (!val) return null;

       // Convert for display on chart if needed
       let displayVal = val;
       if (activeTab === 'weight' && profile.weightUnit === 'lb') displayVal = kgToLb(val);
       if ((activeTab === 'length' || activeTab === 'head') && profile.lengthUnit === 'in') displayVal = cmToIn(val);

       return {
           age: ageMonths,
           date: g.date,
           value: displayVal,
           originalValue: val,
           details: g
       };
    }).filter(d => d !== null) as any[];

    let standardSource;
    if (activeTab === 'weight') standardSource = standards.weightForAge[gender];
    else if (activeTab === 'length') standardSource = standards.lengthForAge[gender];
    else standardSource = standards.headCircumferenceForAge[gender];

    // Create a combined dataset for the chart
    // We simply use the age as the X-axis (linear).
    // The simplified WHO data is monthly. We can just plot the WHO lines.
    // To mix user data (irregular times) with WHO data (regular months), 
    // we ideally need a Scatter chart with connecting lines, but Recharts LineChart works if we format it right.
    // Easier approach: Use XAxis type="number" dataKey="age".
    
    const refLines = standardSource.map(s => {
        let p3 = s.p3, p50 = s.p50, p97 = s.p97;
        
        if (activeTab === 'weight' && profile.weightUnit === 'lb') {
            p3 = kgToLb(p3); p50 = kgToLb(p50); p97 = kgToLb(p97);
        }
        if ((activeTab === 'length' || activeTab === 'head') && profile.lengthUnit === 'in') {
            p3 = cmToIn(p3); p50 = cmToIn(p50); p97 = cmToIn(p97);
        }

        return { age: s.month, p3, p50, p97, isRef: true };
    });
    
    // Keep the view close to the baby's current age. Recharts otherwise expands
    // the numeric axis to include the whole WHO dataset and compresses early data.
    const maxUserAge = dataPoints.length > 0 ? Math.max(...dataPoints.map(d => d.age)) : 0;
    const viewMaxAge = showAll ? getGrowthViewMaxAge(maxUserAge) : Math.min(60, Math.max(RECENT_MONTHS, Math.ceil(maxUserAge) + 1));
    const viewMinAge = showAll ? 0 : Math.max(0, viewMaxAge - RECENT_MONTHS - 1);

    const inView = (point: { age: number }) => point.age >= viewMinAge && point.age <= viewMaxAge;
    const visibleRef = refLines.filter(inView);
    const visibleUser = dataPoints.filter(inView);
    // Keep earlier points too: the line then enters from the left edge.
    const userLine = dataPoints.filter(point => point.age >= 0 && point.age <= viewMaxAge);
    const yValues = [
      ...visibleRef.flatMap(point => [point.p3, point.p50, point.p97]),
      ...visibleUser.map(point => point.value)
    ].filter(value => Number.isFinite(value));
    const minValue = yValues.length ? Math.min(...yValues) : 0;
    const maxValue = yValues.length ? Math.max(...yValues) : 10;
    // Round steps, so the scale reads 6, 7, 8 and not 4.7, 7.7.
    const step = [0.5, 1, 2, 5, 10, 20].find(size => (maxValue - minValue) / size <= 7) || 50;
    const low = Math.max(0, Math.floor(minValue / step - 0.2) * step);
    const high = Math.ceil(maxValue / step + 0.2) * step;
    const yTicks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step);

    return { user: userLine, ref: visibleRef, viewMinAge, viewMaxAge, yTicks };
  }, [sortedGrowth, activeTab, profile, showAll]);

  const getPercentileStr = (age: number, value: number | undefined, tab: 'weight' | 'length' | 'head') => {
      if (!value) return null;
      const standards = WHO_STANDARDS;
      const gender = getWhoDatasetKey(profile.gender);
      let source;
      if (tab === 'weight') source = standards.weightForAge[gender];
      else if (tab === 'length') source = standards.lengthForAge[gender];
      else source = standards.headCircumferenceForAge[gender];
      
      const lms = interpolateLms(source, age);
      const p = lms && calculatePercentile(value, lms.L, lms.M, lms.S);
      if (p === null) return null;
      if (p < 1) return '低過第 1 百分位';
      if (p > 99) return '高過第 99 百分位';
      return `第 ${Math.round(p)} 百分位`;
  };

  // Change since the previous measurement of the same kind.
  const getChange = (entry: GrowthEntry): string | null => {
      const field = activeTab === 'weight' ? 'weight' : activeTab === 'length' ? 'length' : 'headCircumference';
      const previous = sortedGrowth.filter(g => g.date < entry.date && g[field]).pop();
      if (!entry[field] || !previous) return null;
      const change = entry[field]! - previous[field]!;
      const text = activeTab === 'weight' ? formatWeight(Math.abs(change), profile.weightUnit) : formatLength(Math.abs(change), profile.lengthUnit);
      return `${change < 0 ? '−' : '+'}${text}（${differenceInCalendarDays(entry.date, previous.date)} 日）`;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
      if (active && payload && payload.length) {
          const userPoint = payload.find((item: any) => item.payload?.originalValue !== undefined)?.payload;
          const p = userPoint || payload.find((item: any) => item.payload?.isRef)?.payload;
          if (!p) return null;
          if (!userPoint && p.isRef) {
              return (
                 <div className="rounded-2xl border border-slate-200 bg-white p-3 text-xs shadow-xl dark:border-slate-700 dark:bg-slate-800">
                     <p className="mb-1 font-bold text-slate-700 dark:text-slate-200">{p.age.toFixed(1)} 個月 WHO 參考</p>
                     <p className="font-semibold text-slate-600 dark:text-slate-300">第 97 百分位：{p.p97.toFixed(1)}</p>
                     <p className="font-semibold text-slate-600 dark:text-slate-300">第 50 百分位：{p.p50.toFixed(1)}</p>
                     <p className="font-semibold text-slate-600 dark:text-slate-300">第 3 百分位：{p.p3.toFixed(1)}</p>
                 </div>
              );
          }
          
          const percentile = getPercentileStr(p.age, p.originalValue, activeTab);
          
          return (
             <div className="rounded-2xl border border-slate-200 bg-white p-3 text-xs shadow-xl dark:border-slate-700 dark:bg-slate-800">
                  <p className="font-bold text-slate-700 dark:text-slate-200">{format(new Date(p.date), 'yyyy年M月d日')}</p>
                  <p className="mt-1 text-slate-500">年齡：{p.age.toFixed(1)} 個月</p>
                  <p className="text-base font-black text-pink-600">
                      {p.value.toFixed(1)}
                      {activeTab === 'weight' ? profile.weightUnit : profile.lengthUnit}
                  </p>
                  {percentile && <p className="mt-1 font-bold text-indigo-600">WHO {percentile}</p>}
             </div>
          );
      }
      return null;
  };

  const tickColor = appState.darkMode ? '#94a3b8' : '#64748b';
  const refColor = appState.darkMode ? '#64748b' : '#94a3b8';
  const surface = appState.darkMode ? '#131c31' : '#ffffff';
  const latestPoint = chartData.user[chartData.user.length - 1];
  const activeUnit = activeTab === 'weight' ? profile.weightUnit : profile.lengthUnit;
  const latestPercentile = latestPoint
    ? getPercentileStr(latestPoint.age, latestPoint.originalValue, activeTab)
    : null;
  const activeLabel = activeTab === 'weight' ? '體重' : activeTab === 'length' ? '身高' : '頭圍';
  const whoSexLabel = getWhoDatasetKey(profile.gender) === 'boys' ? '男嬰' : '女嬰';

  return (
    <div className="page-shell space-y-5 p-4 pb-24 sm:p-5 sm:pb-24">
      <header className="page-header flex justify-between items-center">
        <div>
           <p className="text-xs font-bold tracking-[0.18em] text-pink-500">成長趨勢</p>
           <h1 className="mt-1 text-2xl font-black text-slate-800 dark:text-slate-100">成長紀錄</h1>
           <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{profile.name} 的成長進度</p>
        </div>
        <button
            onClick={initAdd}
            className="primary-action min-h-11 rounded-2xl px-4 py-2 text-sm font-black text-white transition-all active:scale-[0.98]"
        >
            ＋ 紀錄
        </button>
      </header>

      {/* Tabs */}
      <div className="segmented-control flex rounded-2xl p-1.5 dark:bg-slate-800">
          {[
              { id: 'weight', label: '體重' },
              { id: 'length', label: '身高' },
              { id: 'head', label: '頭圍' }
          ].map((tab: any) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-11 flex-1 rounded-xl py-2 text-sm font-black transition-all ${activeTab === tab.id ? 'bg-white text-pink-600 shadow-sm dark:bg-slate-700 dark:text-pink-400' : 'text-slate-500 dark:text-slate-400'}`}
              >
                  {tab.label}
              </button>
          ))}
      </div>

      <section className="ui-card rounded-3xl p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400">最新{activeLabel}</p>
            {latestPoint ? (
              <>
                <p className="mt-0.5 text-3xl font-black tabular-nums text-pink-600">{latestPoint.value.toFixed(1)}<span className="ml-1 text-sm">{activeUnit}</span></p>
                <p className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {latestPoint.age.toFixed(1)} 個月 · WHO {whoSexLabel}標準{latestPercentile ? ` · ${latestPercentile}` : ''}
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm font-bold text-slate-400">尚未有紀錄</p>
            )}
          </div>
          <button 
             onClick={() => toggleUnit(activeTab === 'weight' ? 'weight' : 'length')}
             aria-label={`切換${activeLabel}單位，目前為 ${activeUnit}`}
             className="min-h-10 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-black uppercase tracking-wide text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          >
             單位 {activeUnit} ⇄
          </button>
        </div>

        <div className="mb-2 flex items-center justify-between gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS.milk }} />{profile.name}</span>
          <button onClick={() => setShowAll(value => !value)} aria-pressed={showAll} className="min-h-10 rounded-full px-3 font-bold text-pink-600 dark:text-pink-400">
            {showAll ? '只睇近 6 個月' : '睇由出生起'}
          </button>
        </div>

        <div className="h-[340px] w-full" role="img" aria-label={`${activeLabel}成長曲線，顯示 ${chartData.viewMinAge} 至 ${chartData.viewMaxAge} 個月，數字喺下面歷史紀錄`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart margin={{ top: 12, right: 44, bottom: 28, left: 2 }} accessibilityLayer>
             <CartesianGrid vertical={false} stroke={appState.darkMode ? '#334155' : '#e2e8f0'} />
             <XAxis 
                type="number" 
                dataKey="age" 
                name="年齡 (月)" 
                domain={[chartData.viewMinAge, chartData.viewMaxAge]} 
                allowDataOverflow
                ticks={Array.from({length: chartData.viewMaxAge + 1}, (_, i) => i).filter(i => i >= chartData.viewMinAge).filter(i => chartData.viewMaxAge <= 12 || i % (chartData.viewMaxAge <= 24 ? 2 : 6) === 0)}
                label={{ value: '年齡（月）', position: 'bottom', offset: 8, fontSize: 12, fill: tickColor, fontWeight: 700 }}
                tick={{fontSize: 12, fill: tickColor, fontWeight: 700}}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
                tickMargin={10}
             />
             <YAxis 
                domain={[chartData.yTicks[0], chartData.yTicks[chartData.yTicks.length - 1]]}
                ticks={chartData.yTicks}
                allowDataOverflow
                width={42}
                tick={{fontSize: 12, fill: tickColor, fontWeight: 700}}
                axisLine={false}
                tickLine={false}
             />
             <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '3 3' }} />
             
             {/* Reference Lines (WHO) */}
             <Line isAnimationActive={false} data={chartData.ref} type="monotone" dataKey="p97" stroke={refColor} strokeDasharray="6 4" dot={false} activeDot={false} strokeWidth={1.5} label={endLabel('第97', chartData.ref.length, tickColor)} />
             <Line isAnimationActive={false} data={chartData.ref} type="monotone" dataKey="p50" stroke={refColor} dot={false} activeDot={false} strokeWidth={1.5} label={endLabel('第50', chartData.ref.length, tickColor)} />
             <Line isAnimationActive={false} data={chartData.ref} type="monotone" dataKey="p3" stroke={refColor} strokeDasharray="6 4" dot={false} activeDot={false} strokeWidth={1.5} label={endLabel('第3', chartData.ref.length, tickColor)} />

             {/* User Data */}
             <Line isAnimationActive={false}
                data={chartData.user} 
                type="monotone" 
                dataKey="value" 
                stroke={CHART_COLORS.milk}
                name="寶寶紀錄"
                strokeWidth={2.5}
                dot={{ r: 5, strokeWidth: 2, fill: CHART_COLORS.milk, stroke: surface }}
                activeDot={{ r: 7, strokeWidth: 2, fill: CHART_COLORS.milk, stroke: surface }}
             />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">灰線係 WHO {whoSexLabel}{activeLabel}標準。第 50 百分位即係同齡寶寶嘅中間數；重點係長期大致跟住同一條線走，如果明顯跌落或者升高，問下醫生。</p>
      </section>

      {/* History List */}
      <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">歷史紀錄</h3>
          {sortedGrowth.slice().reverse().map(entry => (
              <div 
                key={entry.id}
                onClick={() => handleEdit(entry)}
                className="ui-card rounded-2xl p-4 flex justify-between items-center group cursor-pointer transition-transform active:scale-[0.99]"
              >
                  <div>
                      <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                          {format(new Date(entry.date), 'yyyy年M月d日')}
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                          {getAgeInMonths(profile.birthDate, entry.date).toFixed(1)} 個月
                      </div>
                      {/* WHO Percentiles */}
                      {(() => {
                          const age = getAgeInMonths(profile.birthDate, entry.date);
                          const pWeight = getPercentileStr(age, entry.weight, 'weight');
                          const pLength = getPercentileStr(age, entry.length, 'length');
                          const pHead = getPercentileStr(age, entry.headCircumference, 'head');
                          
                          if (!pWeight && !pLength && !pHead) return null;

                          return (
                              <div className="flex flex-wrap gap-1.5 mt-1.5">
                                  {pWeight && <span className="text-[10px] bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded font-bold">體重 {pWeight}</span>}
                                  {pLength && <span className="text-[10px] bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded font-bold">身高 {pLength}</span>}
                                  {pHead && <span className="text-[10px] bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded font-bold">頭圍 {pHead}</span>}
                              </div>
                          );
                      })()}
                  </div>
                  <div className="flex flex-col items-end text-sm">
                      {activeTab === 'weight' && entry.weight && (
                          <span className="font-mono font-bold text-pink-600 dark:text-pink-400">
                             {formatWeight(entry.weight, profile.weightUnit)}
                          </span>
                      )}
                      {activeTab === 'length' && entry.length && (
                          <span className="font-mono font-bold text-pink-600 dark:text-pink-400">
                              {formatLength(entry.length, profile.lengthUnit)}
                          </span>
                      )}
                      {activeTab === 'head' && entry.headCircumference && (
                          <span className="font-mono font-bold text-pink-600 dark:text-pink-400">
                              {formatLength(entry.headCircumference, profile.lengthUnit)}
                          </span>
                      )}
                      
                      {getChange(entry) && <span className="mt-1 whitespace-nowrap text-[11px] font-semibold text-slate-500 dark:text-slate-400">{getChange(entry)}</span>}

                      {/* Show other stats in small text if present */}
                      <div className="flex space-x-2 mt-1 text-[10px] text-slate-400">
                         {entry.weight && activeTab !== 'weight' && <span>重 {formatWeight(entry.weight, profile.weightUnit)}</span>}
                         {entry.length && activeTab !== 'length' && <span>高 {formatLength(entry.length, profile.lengthUnit)}</span>}
                      </div>
                  </div>
              </div>
          ))}
      </div>

      {/* Add/Edit Modal */}
      {isAdding && (
         <ModalPortal>
         <div className="modal-backdrop pt-3 sm:items-center sm:p-4" onClick={() => setIsAdding(false)}>
             <div role="dialog" aria-modal="true" aria-label={editingId ? '編輯成長紀錄' : '新增成長紀錄'} className="modal-sheet bg-white dark:bg-slate-900 w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl shadow-xl overflow-hidden animate-slide-up sm:animate-fade-in" onClick={e => e.stopPropagation()}>
                 <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 shrink-0">
                     <h3 className="font-bold text-slate-700 dark:text-slate-200">{editingId ? '編輯成長紀錄' : '新增成長紀錄'}</h3>
                     {editingId && (
                         <button onClick={() => deleteEntry(editingId)} className="text-red-500 text-xs font-bold px-2">刪除</button>
                     )}
                 </div>
                 
                 <div className="modal-body p-6 space-y-4">
                     <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">日期</label>
                        <input 
                          type="datetime-local" 
                          value={date}
                          onChange={e => setDate(e.target.value)}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm dark:text-white"
                        />
                     </div>
                     
                     <div className="grid grid-cols-2 gap-4">
                         <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-500 uppercase">體重 ({profile.weightUnit})</label>
                            <input 
                                type="number" step="0.01" inputMode="decimal"
                                value={weight}
                                onChange={e => setWeight(e.target.value)}
                                placeholder="0.00"
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-lg font-mono dark:text-white"
                            />
                         </div>
                         <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-500 uppercase">身高 ({profile.lengthUnit})</label>
                            <input 
                                type="number" step="0.1" inputMode="decimal"
                                value={length}
                                onChange={e => setLength(e.target.value)}
                                placeholder="0.0"
                                className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-lg font-mono dark:text-white"
                            />
                         </div>
                     </div>
                     
                     <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">頭圍 ({profile.lengthUnit})</label>
                        <input 
                            type="number" step="0.1" inputMode="decimal"
                            value={head}
                            onChange={e => setHead(e.target.value)}
                            placeholder="0.0"
                            className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-lg font-mono dark:text-white"
                        />
                     </div>

                     <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-500 uppercase">備註</label>
                        <textarea
                            value={notes}
                            onChange={e => setNotes(e.target.value)}
                            className="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm"
                            rows={2}
                        />
                     </div>

                 </div>
                 <div className="modal-footer flex gap-3">
                    <button onClick={() => setIsAdding(false)} className="flex-1 py-3 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold rounded-xl">取消</button>
                    <button onClick={saveEntry} className="flex-1 py-3 bg-pink-500 text-white font-bold rounded-xl shadow-lg shadow-pink-200 dark:shadow-none">儲存</button>
                 </div>
             </div>
         </div>
         </ModalPortal>
      )}
    </div>
  );
};

export default Growth;
