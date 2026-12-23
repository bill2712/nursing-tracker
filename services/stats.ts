import { differenceInCalendarDays, eachDayOfInterval, format, startOfDay, subDays } from 'date-fns';
import { LogEntry } from '../types';
import { normalizeMl } from '../utils';

export interface DayStats {
  key: string; // yyyy-MM-dd
  label: string; // M/d
  isToday: boolean;
  milkMl: number;
  solidsMl: number;
  totalMl: number;
  feeds: number;
  dayFeeds: number;
  nightFeeds: number; // started between midnight and 6:00
  solidMeals: number;
  wet: number;
  dirty: number;
  urineMl: number;
  baths: number;
  bathSeconds: number;
  hasFood: boolean;
  logs: LogEntry[];
}

export const NIGHT_END_HOUR = 6;

// One entry per calendar day, oldest first, ending today.
export const buildDailyStats = (logs: LogEntry[], days: number, now: number): DayStats[] => {
  const end = startOfDay(now);
  const stats = eachDayOfInterval({ start: subDays(end, days - 1), end }).map((day): DayStats => ({
    key: format(day, 'yyyy-MM-dd'), label: format(day, 'M/d'), isToday: day.getTime() === end.getTime(),
    milkMl: 0, solidsMl: 0, totalMl: 0, feeds: 0, dayFeeds: 0, nightFeeds: 0, solidMeals: 0,
    wet: 0, dirty: 0, urineMl: 0, baths: 0, bathSeconds: 0, hasFood: false, logs: []
  }));
  const byKey = new Map(stats.map(day => [day.key, day]));

  for (const log of logs) {
    if (log.startTime > now) continue;
    const day = byKey.get(format(log.startTime, 'yyyy-MM-dd'));
    if (!day) continue;
    day.logs.push(log);
    if (log.type === 'feeding') {
      day.feeds++;
      if (new Date(log.startTime).getHours() < NIGHT_END_HOUR) day.nightFeeds++; else day.dayFeeds++;
      day.milkMl += normalizeMl(log.details.amountMl) || 0;
    } else if (log.type === 'solids') {
      day.solidMeals++;
      day.solidsMl += normalizeMl(log.details.amountMl) || 0;
    } else if (log.type === 'diaper') {
      if (log.details.diaperState === 'wet' || log.details.diaperState === 'mixed') day.wet++;
      if (log.details.diaperState === 'dirty' || log.details.diaperState === 'mixed') day.dirty++;
      day.urineMl += normalizeMl(log.details.urineMl) || 0;
    } else if (log.type === 'sleep') {
      day.baths++;
      day.bathSeconds += log.durationSeconds || 0;
    }
  }
  stats.forEach(day => {
    day.totalMl = day.milkMl + day.solidsMl;
    day.hasFood = day.feeds + day.solidMeals > 0;
    day.logs.sort((a, b) => a.startTime - b.startTime);
  });
  return stats;
};

export interface PeriodSummary {
  days: number; // full days with food logged
  milkMl: number;
  feeds: number;
  mlPerFeed: number;
  nightFeeds: number;
  solidMeals: number;
  wet: number;
  dirty: number;
  feedGapMinutes: number | null;
}

// Averages per day. Today is unfinished and days without any food logged were
// probably not recorded, so both would pull the averages down.
export const summarizePeriod = (stats: DayStats[]): PeriodSummary => {
  const full = stats.filter(day => !day.isToday && day.hasFood);
  const total = (pick: (day: DayStats) => number) => full.reduce((sum, day) => sum + pick(day), 0);
  const average = (pick: (day: DayStats) => number) => (full.length ? total(pick) / full.length : 0);

  let fedAmounts = 0;
  let gapTotal = 0;
  let gaps = 0;
  full.forEach(day => {
    const feeds = day.logs.filter(log => log.type === 'feeding');
    fedAmounts += feeds.filter(log => normalizeMl(log.details.amountMl)).length;
    const daytime = feeds.filter(log => new Date(log.startTime).getHours() >= NIGHT_END_HOUR);
    for (let i = 1; i < daytime.length; i++) {
      gapTotal += daytime[i].startTime - daytime[i - 1].startTime;
      gaps++;
    }
  });

  return {
    days: full.length,
    milkMl: Math.round(average(day => day.milkMl)),
    feeds: average(day => day.feeds),
    mlPerFeed: fedAmounts ? Math.round(total(day => day.milkMl) / fedAmounts) : 0,
    nightFeeds: average(day => day.nightFeeds),
    solidMeals: average(day => day.solidMeals),
    wet: average(day => day.wet),
    dirty: average(day => day.dirty),
    feedGapMinutes: gaps ? Math.round(gapTotal / gaps / 60000) : null
  };
};

export const formatAverage = (value: number) => (Math.round(value * 10) / 10).toString();

const MIN_DAYS_TO_COMPARE = 4;

// Plain sentences about what the logs show. Describes; does not diagnose.
export const getInsights = (stats: DayStats[], ageMonths: number, logs: LogEntry[], now: number): string[] => {
  const lines: string[] = [];
  const full = stats.filter(day => !day.isToday);

  if (stats.length >= 14) {
    const half = Math.floor(full.length / 2);
    const before = summarizePeriod(full.slice(0, full.length - half));
    const after = summarizePeriod(full.slice(-half));
    if (before.days >= MIN_DAYS_TO_COMPARE && after.days >= MIN_DAYS_TO_COMPARE) {
      if (before.milkMl > 0) {
        const change = Math.round((after.milkMl - before.milkMl) / before.milkMl * 100);
        lines.push(Math.abs(change) < 10
          ? `奶量穩定：近 ${half} 日平均每日 ${after.milkMl}ml，同之前差唔多。`
          : `近 ${half} 日平均每日 ${after.milkMl}ml 奶，比之前${change > 0 ? '多' : '少'}咗 ${Math.abs(change)}%（之前 ${before.milkMl}ml）。`);
      }
      const nightChange = after.nightFeeds - before.nightFeeds;
      if (Math.abs(nightChange) >= 0.5) {
        lines.push(`凌晨餵奶${nightChange > 0 ? '多咗' : '少咗'}：由平均每晚 ${formatAverage(before.nightFeeds)} 次變 ${formatAverage(after.nightFeeds)} 次。`);
      }
      const mealChange = after.solidMeals - before.solidMeals;
      if (Math.abs(mealChange) >= 0.5) {
        lines.push(`副食${mealChange > 0 ? '多咗' : '少咗'}：由平均每日 ${formatAverage(before.solidMeals)} 次變 ${formatAverage(after.solidMeals)} 次。`);
      }
    }
  }

  // HealthLink BC file 69c: 2-3 meals + 1-2 snacks by 8 months, 3 meals + 2-3 snacks by 12.
  const summary = summarizePeriod(stats);
  if (summary.days >= 3 && summary.solidMeals > 0 && ageMonths >= 8 && ageMonths < 24) {
    const target = ageMonths >= 12 ? '3 餐加 2–3 次小食' : '2–3 餐加 1–2 次小食';
    const enough = summary.solidMeals >= (ageMonths >= 12 ? 3 : 2);
    lines.push(`副食平均每日 ${formatAverage(summary.solidMeals)} 次，${enough ? '符合' : '少過'}${ageMonths >= 12 ? ' 1 歲' : ' 8 個月起'}嘅一般建議（${target}）。`);
  }

  const lastStool = logs
    .filter(log => log.type === 'diaper' && log.startTime <= now && (log.details.diaperState === 'dirty' || log.details.diaperState === 'mixed'))
    .reduce((latest, log) => Math.max(latest, log.startTime), 0);
  if (lastStool) {
    const days = differenceInCalendarDays(now, lastStool);
    if (days >= 3) lines.push(`已經 ${days} 日冇便便紀錄。如果寶寶唔舒服、肚脹或者便便好硬，問下醫生。`);
  }
  return lines;
};

// The form asks 「有冇反應？」, so people also answer that there was none.
const NO_REACTION = /^(冇|無|沒有?|冇乜|冇咩)?(反應|事|問題|特別|異常)?$|^(正常|ok(ay)?|good|no(ne|pe)?|nil|n\/a|-+)$/i;
export const getReaction = (log: LogEntry): string => {
  const text = log.details.reaction?.trim() || '';
  return NO_REACTION.test(text.replace(/[。.！!，,\s]+$/, '')) ? '' : text;
};

export interface FoodSummary { name: string; count: number; lastTime: number; reaction?: string }

export const getFoodSummary = (stats: DayStats[]): FoodSummary[] => {
  const foods = new Map<string, FoodSummary>();
  stats.flatMap(day => day.logs).filter(log => log.type === 'solids').forEach(log => {
    (log.details.foods || []).forEach(name => {
      const food = foods.get(name) || { name, count: 0, lastTime: 0 };
      food.count++;
      food.lastTime = Math.max(food.lastTime, log.startTime);
      if (getReaction(log)) food.reaction = getReaction(log);
      foods.set(name, food);
    });
  });
  return Array.from(foods.values()).sort((a, b) => b.count - a.count || b.lastTime - a.lastTime);
};
