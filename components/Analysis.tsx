import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { startOfDay, subDays } from 'date-fns';
import { AppState } from '../types';
import { OlderLogsState } from '../services/olderLogs';
import {
  DayStats, buildDailyStats, formatAverage, getFoodSummary, getInsights, summarizePeriod
} from '../services/stats';
import { getCompletedMonths } from '../utils';
import { CHART_COLORS } from './chartTheme';
import RhythmChart from './RhythmChart';
import { SparklesIcon } from './Icons';

interface AnalysisProps {
  appState: AppState;
  older: OlderLogsState;
  onLoadOlder: (untilTs?: number) => Promise<void>;
}

const RANGES = [7, 14, 30] as const;
const RANGE_KEY = 'nurturetrack-analysis-range';
const loadRange = (): number => {
  try {
    const saved = Number(window.localStorage.getItem(RANGE_KEY));
    return (RANGES as readonly number[]).includes(saved) ? saved : 7;
  } catch { return 7; }
};

// The AI coach needs a key at build time. Without one it could only ever fail.
const HAS_AI_COACH = !!process.env.API_KEY;

const cardClass = 'ui-card chart-card p-4 sm:p-5 rounded-3xl';
const headingClass = 'text-base font-black text-slate-800 dark:text-slate-100';
const noteClass = 'mt-0.5 text-xs text-slate-500 dark:text-slate-400';

const formatGap = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${hours ? `${hours}小時` : ''}${rest ? `${rest}分` : ''}`;
};

const Analysis: React.FC<AnalysisProps> = ({ appState, older, onLoadOlder }) => {
  const [range, setRange] = useState(loadRange);
  const [loadFailed, setLoadFailed] = useState(false);
  const now = Date.now();
  const todayStart = startOfDay(now).getTime();
  const rangeStart = startOfDay(subDays(todayStart, range - 1)).getTime();
  const missingOlder = older.hasMore && rangeStart < older.loadedFrom;

  // Only the last 10 days are kept live; fetch the rest once when it is asked for.
  const fetchRange = () => {
    setLoadFailed(false);
    onLoadOlder(rangeStart).catch(error => { console.error(error); setLoadFailed(true); });
  };
  useEffect(() => { if (missingOlder && !older.loading) fetchRange(); }, [range, missingOlder]);

  const selectRange = (days: number) => {
    setRange(days);
    try { window.localStorage.setItem(RANGE_KEY, String(days)); } catch { /* lasts for this visit */ }
  };

  const stats = useMemo(() => buildDailyStats(appState.logs, range, Date.now()), [appState.logs, range, todayStart]);
  const summary = useMemo(() => summarizePeriod(stats), [stats]);
  const ageMonths = getCompletedMonths(appState.babyProfile.birthDate, now);
  const insights = useMemo(
    () => (missingOlder ? [] : getInsights(stats, ageMonths, appState.logs, Date.now())),
    [stats, ageMonths, appState.logs, missingOlder]
  );
  const foods = useMemo(() => getFoodSummary(stats), [stats]);

  const today = stats[stats.length - 1];
  const hasUrine = stats.some(day => day.urineMl > 0);
  const bathCount = stats.reduce((total, day) => total + day.baths, 0);
  const bathMinutes = bathCount ? Math.round(stats.reduce((total, day) => total + day.bathSeconds, 0) / bathCount / 60) : 0;

  const chart = { stats, darkMode: appState.darkMode, range };
  const averageTiles = [
    { label: '每日奶量', value: summary.milkMl || '—', unit: 'ml' },
    { label: '每次奶量', value: summary.mlPerFeed || '—', unit: 'ml' },
    { label: '每日餵奶', value: summary.days ? formatAverage(summary.feeds) : '—', unit: '次' },
    { label: '日間餵奶相隔', value: summary.feedGapMinutes ? formatGap(summary.feedGapMinutes) : '—', unit: '' },
    { label: '每日副食', value: summary.days ? formatAverage(summary.solidMeals) : '—', unit: '次' },
    { label: '濕片／便便', value: summary.days ? `${formatAverage(summary.wet)}／${formatAverage(summary.dirty)}` : '—', unit: '次' }
  ];

  return (
    <div className="page-shell space-y-4 p-4 pb-24 sm:p-5 sm:pb-24">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">過去 {range} 日</p>
          <h1 className="page-title mt-1">數據分析</h1>
        </div>
      </header>

      <div className="segmented-control flex p-1" role="group" aria-label="日數">
        {RANGES.map(days => (
          <button
            key={days}
            onClick={() => selectRange(days)}
            aria-pressed={range === days}
            className={`min-h-11 flex-1 rounded-xl text-sm font-black transition-colors ${range === days ? 'bg-white text-pink-600 shadow-sm dark:bg-slate-700 dark:text-pink-400' : 'text-slate-500 dark:text-slate-400'}`}
          >
            {days} 日
          </button>
        ))}
      </div>

      {missingOlder && (loadFailed ? (
        <button onClick={fetchRange} className="w-full rounded-2xl bg-amber-100 px-4 py-3 text-sm font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
          舊紀錄載入唔到，下面只係近 10 日。撳此再試
        </button>
      ) : (
        <p role="status" className="flex items-center justify-center gap-2 py-1 text-xs font-bold text-slate-500 dark:text-slate-400">
          <span className="spinner spinner--small" aria-hidden="true" />載入緊較早嘅紀錄…
        </p>
      ))}

      <section aria-label="今日" className={cardClass}>
        <h2 className={headingClass}>今日到目前為止</h2>
        <div className="mt-2 grid grid-cols-3 gap-2 text-center">
          {[
            { label: '奶量', value: today.milkMl, unit: 'ml', note: `${today.feeds} 次` },
            { label: '副食', value: today.solidsMl, unit: 'ml', note: `${today.solidMeals} 次` },
            { label: '濕片／便便', value: `${today.wet}／${today.dirty}`, unit: '次', note: today.urineMl ? `尿量 ${today.urineMl}ml` : '' }
          ].map(item => (
            <div key={item.label}>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">{item.label}</p>
              <p className="text-2xl font-black tabular-nums text-slate-800 dark:text-slate-100">{item.value}<span className="ml-0.5 text-xs font-bold">{item.unit}</span></p>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{item.note}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 border-t border-slate-100 pt-2 text-center text-sm font-bold text-slate-600 dark:border-slate-800 dark:text-slate-300">總食量 {today.totalMl}ml（奶＋副食）</p>
      </section>

      {insights.length > 0 && (
        <section className={cardClass}>
          <h2 className={headingClass}>重點</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm font-medium leading-relaxed text-slate-700 dark:text-slate-200">
            {insights.map(line => <li key={line}>{line}</li>)}
          </ul>
        </section>
      )}

      <section className={cardClass}>
        <h2 className={headingClass}>平均數</h2>
        <p className={noteClass}>
          {summary.days ? `根據 ${summary.days} 個有紀錄嘅日子計算，唔計今日` : '仲未有足夠紀錄，要最少一整日'}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 min-[400px]:grid-cols-3">
          {averageTiles.map(tile => (
            <div key={tile.label}>
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">{tile.label}</p>
              <p className="text-lg font-black tabular-nums text-slate-800 dark:text-slate-100">{tile.value}<span className="ml-0.5 text-xs font-bold">{tile.unit}</span></p>
            </div>
          ))}
        </div>
      </section>

      <DailyBars
        {...chart}
        title="每日食量" unit="ml" stacked
        note={summary.milkMl ? `虛線係寶寶自己嘅平均奶量：${summary.milkMl}ml` : undefined}
        reference={summary.milkMl || undefined}
        series={[
          { key: 'milkMl', label: '奶', color: CHART_COLORS.milk },
          { key: 'solidsMl', label: '副食', color: CHART_COLORS.solids }
        ]}
      />

      <DailyBars
        {...chart}
        title="每日餵奶次數" unit="次" stacked
        note="凌晨即係 0 時至 6 時"
        series={[
          { key: 'dayFeeds', label: '日間', color: CHART_COLORS.milk },
          { key: 'nightFeeds', label: '凌晨', color: CHART_COLORS.night }
        ]}
      />

      <section className={cardClass}>
        <h2 className={headingClass}>作息時間</h2>
        <p className={`${noteClass} mb-3`}>每行一日，點排成直線就代表時間好固定{range > 14 ? '（最近 14 日）' : ''}</p>
        <RhythmChart stats={stats} />
      </section>

      <DailyBars
        {...chart}
        title="每日換片" unit="次"
        note="混合會同時計入濕片同便便"
        series={[
          { key: 'wet', label: '濕片', color: CHART_COLORS.wet },
          { key: 'dirty', label: '便便', color: CHART_COLORS.dirty }
        ]}
      />

      {hasUrine && (
        <DailyBars {...chart} title="每日尿量" unit="ml" note="只計有輸入 ml 嘅紀錄" series={[{ key: 'urineMl', label: '尿量', color: CHART_COLORS.wet }]} />
      )}

      <section className={cardClass}>
        <h2 className={headingClass}>食過嘅食物</h2>
        {foods.length ? (
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
            {foods.slice(0, 15).map(food => (
              <li key={food.name} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 font-bold text-slate-700 dark:text-slate-200">
                  {food.name}
                  {food.reaction && <span className="block text-xs font-semibold text-rose-700 dark:text-rose-300">⚠ 同餐有反應：{food.reaction}</span>}
                </span>
                <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-400">{food.count} 次</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={noteClass}>記錄副食時填埋食物名，就可以喺度睇到食過咩同有冇反應。</p>
        )}
      </section>

      <section className={cardClass}>
        <h2 className={headingClass}>沖涼</h2>
        <p className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
          {bathCount ? `${range} 日內沖咗 ${bathCount} 次${bathMinutes ? `，平均每次 ${bathMinutes} 分鐘` : ''}` : `${range} 日內冇沖涼紀錄`}
        </p>
      </section>

      <NumbersTable stats={stats} hasUrine={hasUrine} />

      {HAS_AI_COACH && <AiCoach appState={appState} />}
    </div>
  );
};

type NumberKey = 'milkMl' | 'solidsMl' | 'dayFeeds' | 'nightFeeds' | 'wet' | 'dirty' | 'urineMl';

interface DailyBarsProps {
  stats: DayStats[];
  darkMode: boolean;
  range: number;
  title: string;
  unit: string;
  note?: string;
  stacked?: boolean;
  reference?: number;
  series: { key: NumberKey; label: string; color: string }[];
}

const DailyBars: React.FC<DailyBarsProps> = ({ stats, darkMode, range, title, unit, note, stacked, reference, series }) => {
  const tick = { fill: darkMode ? '#94a3b8' : '#64748b', fontSize: 11, fontWeight: 600 };
  const surface = darkMode ? '#131c31' : '#ffffff';

  return (
    <section className={cardClass}>
      <h2 className={headingClass}>{title} <span className="text-xs text-slate-500 dark:text-slate-400">({unit})</span></h2>
      {note && <p className={noteClass}>{note}</p>}
      {series.length > 1 && (
        <div className="mt-2 flex flex-wrap gap-x-4 text-xs font-semibold text-slate-600 dark:text-slate-300">
          {series.map(item => (
            <span key={item.key} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: item.color }} />{item.label}
            </span>
          ))}
        </div>
      )}
      <div className="mt-3 h-56" role="img" aria-label={`過去 ${range} 日${title}柱狀圖，數字喺頁底「每日數字」`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={stats} margin={{ top: 8, right: 4, bottom: 0, left: 0 }} barGap={range > 14 ? 1 : 2} barCategoryGap={range > 14 ? '12%' : '22%'} accessibilityLayer>
            <CartesianGrid vertical={false} stroke={darkMode ? '#273449' : '#e8edf3'} />
            <XAxis dataKey="label" interval={range === 7 ? 0 : range === 14 ? 2 : 5} tick={tick} tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis width={38} allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
            <Tooltip
              isAnimationActive={false}
              cursor={{ fill: darkMode ? '#1e293b' : '#f1f5f9' }}
              content={<BarsTooltip series={series} unit={unit} stacked={stacked} />}
            />
            {series.map((item, index) => (
              <Bar
                key={item.key}
                isAnimationActive={false}
                dataKey={item.key}
                stackId={stacked ? 'day' : undefined}
                fill={item.color}
                // The outline in the card colour is the gap between stacked parts.
                stroke={stacked ? surface : undefined}
                strokeWidth={stacked ? 1 : 0}
                maxBarSize={24}
                radius={!stacked || index === series.length - 1 ? [4, 4, 0, 0] : 0}
              />
            ))}
            {reference !== undefined && (
              <ReferenceLine y={reference} stroke={darkMode ? '#e2e8f0' : '#334155'} strokeWidth={1.5} strokeDasharray="5 4" />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};

const BarsTooltip = ({ active, payload, series, unit, stacked }: any) => {
  const day: DayStats | undefined = payload?.[0]?.payload;
  if (!active || !day) return null;
  const total = series.reduce((sum: number, item: { key: NumberKey }) => sum + day[item.key], 0);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 text-sm shadow-xl dark:border-slate-700 dark:bg-slate-800">
      <p className="mb-1 font-bold text-slate-700 dark:text-slate-200">{day.isToday ? '今日（未完）' : day.label}</p>
      {series.map((item: DailyBarsProps['series'][number]) => (
        <p key={item.key} className="flex items-center gap-2 font-semibold text-slate-600 dark:text-slate-300">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: item.color }} />
          {item.label} <span className="ml-auto pl-3 font-black tabular-nums text-slate-800 dark:text-slate-100">{day[item.key]} {unit}</span>
        </p>
      ))}
      {stacked && series.length > 1 && (
        <p className="mt-1 flex border-t border-slate-100 pt-1 font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300">
          合共 <span className="ml-auto pl-3 font-black tabular-nums text-slate-800 dark:text-slate-100">{total} {unit}</span>
        </p>
      )}
    </div>
  );
};

const NumbersTable: React.FC<{ stats: DayStats[]; hasUrine: boolean }> = ({ stats, hasUrine }) => (
  <details className={`group ${cardClass}`}>
    <summary className="cursor-pointer list-none text-center text-sm font-bold text-slate-600 dark:text-slate-300">
      每日數字 <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-180">⌄</span>
    </summary>
    <div className="mt-3 overflow-x-auto">
      <table className="w-full whitespace-nowrap text-right text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
        <thead className="text-slate-500 dark:text-slate-400">
          <tr>
            {['日期', '奶 ml', '餵奶', '副食 ml', '副食', '濕', '便', ...(hasUrine ? ['尿 ml'] : [])].map((label, i) => (
              <th key={label} scope="col" className={`px-1.5 py-1.5 font-bold ${i === 0 ? 'text-left' : ''}`}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...stats].reverse().map(day => (
            <tr key={day.key} className="border-t border-slate-100 dark:border-slate-800">
              <th scope="row" className="px-1.5 py-1.5 text-left font-bold">{day.isToday ? '今日' : day.label}</th>
              {[day.milkMl, day.feeds, day.solidsMl, day.solidMeals, day.wet, day.dirty, ...(hasUrine ? [day.urineMl] : [])].map((value, i) => (
                <td key={i} className="px-1.5 py-1.5">{value || '—'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </details>
);

const AiCoach: React.FC<{ appState: AppState }> = ({ appState }) => {
  const [insight, setInsight] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const ask = async () => {
    setLoading(true);
    try {
      const { getGeminiInsights } = await import('../services/geminiService');
      setInsight(await getGeminiInsights(appState.logs));
    } catch (error) {
      console.error(error);
      setInsight('暫時未能取得分析，請稍後再試。');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className={cardClass}>
      <div className="mb-3 flex items-center gap-2">
        <SparklesIcon className="h-5 w-5 text-violet-600 dark:text-violet-400" />
        <h2 className={headingClass}>詢問 AI 教練</h2>
      </div>
      {insight
        ? <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700 dark:text-slate-200">{insight}</p>
        : <button onClick={ask} disabled={loading} className="w-full rounded-xl border border-violet-200 py-3 font-bold text-violet-700 dark:border-violet-800 dark:text-violet-300">{loading ? '分析中…' : '分析作息'}</button>}
    </section>
  );
};

export default Analysis;
