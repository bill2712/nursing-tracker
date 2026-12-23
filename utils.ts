import { format, differenceInMinutes, differenceInCalendarDays, intervalToDuration, startOfDay, startOfWeek } from 'date-fns';
import { ActiveTimer, ActivityType, LogEntry } from './types';
import { ACTIVITY_LABELS } from './constants';

export const generateId = (): string => {
  return Math.random().toString(36).substring(2, 9) + Date.now().toString(36);
};

// Events that happen at one moment, so they have no end time.
const POINT_EVENTS: ActivityType[] = ['diaper', 'solids', 'clear_snot', 'clean_mouth'];
export const isPointEvent = (type: ActivityType): boolean => POINT_EVENTS.includes(type);

// A minute of slack covers clocks that differ slightly between phones.
export const isFutureTime = (timestamp: number, now: number = Date.now()): boolean => timestamp > now + 60 * 1000;

// Stored logs can be incomplete (old versions, imported files). One bad entry
// used to blank the whole app, so clean them on the way in. Null = unusable.
export const normalizeLog = (id: unknown, data: any): LogEntry | null => {
  if (!data || typeof data !== 'object' || !(data.type in ACTIVITY_LABELS)) return null;
  if (typeof data.startTime !== 'number' || !Number.isFinite(data.startTime)) return null;
  const details = data.details && typeof data.details === 'object' && !Array.isArray(data.details) ? { ...data.details } : {};
  if (details.foods !== undefined && !Array.isArray(details.foods)) delete details.foods;
  const log: LogEntry = { ...data, id: String(id), details };
  if (typeof log.endTime !== 'number' || !Number.isFinite(log.endTime)) delete log.endTime;
  if (typeof log.durationSeconds !== 'number' || !Number.isFinite(log.durationSeconds)) delete log.durationSeconds;
  return log;
};

// "南瓜，三文魚" -> ['南瓜', '三文魚']
export const parseFoods = (text: string): string[] =>
  text.split(/[,，、;；\n]+/).map(food => food.trim()).filter(Boolean);

export const mergeFoods = (current: string[] | undefined, text: string): string[] =>
  Array.from(new Set([...(current || []), ...parseFoods(text)]));

export const toLocalInputValue = (timestamp: number): string => format(timestamp, "yyyy-MM-dd'T'HH:mm");

// Buttons for the amounts this baby actually drinks lately, topped up with defaults.
export const getQuickAmounts = (logs: LogEntry[], defaults = [110, 140, 170, 200], count = 4): number[] => {
  const uses = new Map<number, number>();
  logs.filter(log => log.type === 'feeding').slice(0, 40).forEach(log => {
    const amount = normalizeMl(log.details.amountMl);
    if (amount) uses.set(amount, (uses.get(amount) || 0) + 1);
  });
  const common = Array.from(uses.entries()).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([amount]) => amount);
  const fallback = [...defaults].reverse().filter(amount => !common.includes(amount));
  return [...common, ...fallback].slice(0, count).sort((a, b) => a - b);
};

export const formatDuration = (seconds: number): string => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  
  if (h > 0) {
    return `${h}時 ${m}分 ${s}秒`;
  }
  return `${m}分 ${s}秒`;
};

export const formatTimer = (totalSeconds: number): string => {
  const h = Math.floor(totalSeconds / 3600).toString().padStart(2, '0');
  const m = Math.floor((totalSeconds % 3600) / 60).toString().padStart(2, '0');
  const s = (totalSeconds % 60).toString().padStart(2, '0');
  return `${h}:${m}:${s}`;
};

export const formatTimeAgo = (timestamp: number): string => {
  const now = Date.now();
  const calendarDaysDiff = differenceInCalendarDays(now, timestamp);

  if (calendarDaysDiff > 0) {
    return `${calendarDaysDiff}天前`;
  }

  const mins = Math.max(0, differenceInMinutes(now, timestamp));
  if (mins < 1) return '剛剛';
  if (mins < 60) return `${mins}分鐘前`;
  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;
  
  return `${hours}小時 ${remainingMins}分鐘前`;
};

export const formatTimeAgoAbsolute = (timestamp: number, now: number = Date.now()): string => {
  const mins = Math.max(0, differenceInMinutes(now, timestamp));
  
  if (mins < 1) return '剛剛';
  if (mins < 60) return `${mins}分鐘前`;
  
  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;
  
  return `${hours}小時 ${remainingMins}分鐘前`;
};

export const normalizeMl = (value: unknown, max = 2000): number | null => {
  const amount = typeof value === 'string' && value.trim() === '' ? NaN : Number(value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > max) return null;
  return Math.round(amount);
};

// New manual entries: timed activities get a typical length ending at `endMs`,
// so saving straight away doesn't fail with "end must be after start". Point
// events (diaper, solids) just use the time.
export const DEFAULT_ENTRY_MINUTES: Partial<Record<ActivityType, number>> = { feeding: 20, sleep: 10, pumping: 20 };

export const getDefaultEntryTimes = (type: ActivityType, endMs: number) => {
  const minutes = DEFAULT_ENTRY_MINUTES[type];
  return { startTime: minutes ? endMs - minutes * 60 * 1000 : endMs, endTime: endMs };
};

// Value typed into an ml box. An empty box means "no amount" (undefined), not 0.
export const parseMlInput = (value: string): number | undefined => {
  if (value.trim() === '') return undefined;
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount) : undefined;
};

// Firestore rejects fields set to undefined, so drop them before writing.
export const withoutUndefined = <T extends object>(value: T): T => {
  const result = { ...value };
  (Object.keys(result) as (keyof T)[]).forEach(key => {
    if (result[key] === undefined) delete result[key];
  });
  return result;
};

export const getTodayVolumeTotals = (logs: LogEntry[], now: number = Date.now()) => {
  const dayStart = startOfDay(now).getTime();
  return logs.reduce((totals, log) => {
    if (log.startTime < dayStart || log.startTime > now) return totals;
    if (log.type === 'solids') totals.solidsMl += normalizeMl(log.details.amountMl) || 0;
    if (log.type === 'diaper') totals.urineMl += normalizeMl(log.details.urineMl) || 0;
    return totals;
  }, { solidsMl: 0, urineMl: 0 });
};

export const getFoodIntakeTotals = (logs: LogEntry[]) => {
  const totals = logs.reduce((result, log) => {
    const amountMl = normalizeMl(log.details.amountMl) || 0;
    if (log.type === 'feeding') result.feedingMl += amountMl;
    if (log.type === 'solids') result.solidsMl += amountMl;
    return result;
  }, { feedingMl: 0, solidsMl: 0 });

  return { ...totals, totalMl: totals.feedingMl + totals.solidsMl };
};

export const getTodayFoodIntakeTotals = (logs: LogEntry[], now: number = Date.now()) => {
  const dayStart = startOfDay(now).getTime();
  return getFoodIntakeTotals(logs.filter(log => log.startTime >= dayStart && log.startTime <= now));
};

// Times to save when a timer is finished. Matches what the timer shows:
// paused time is left out and manually added minutes are counted. Added time
// moves the start earlier so the saved start/end span shows it too.
export const getFinishedTimerTimes = (
  timer: Pick<ActiveTimer, 'startTime' | 'pauseStartTime' | 'ignoredDurationMs' | 'addedDurationMs'>,
  now: number = Date.now()
) => {
  const endTime = timer.pauseStartTime || now;
  const addedMs = Math.max(0, timer.addedDurationMs || 0);
  const startTime = timer.startTime - addedMs;
  const durationSeconds = Math.floor((endTime - startTime - (timer.ignoredDurationMs || 0)) / 1000);
  return { startTime, endTime, durationSeconds };
};

export interface TrackerSummary {
  lastActivities: Partial<Record<'feeding' | 'sleep' | 'diaper' | 'solids', LogEntry>>;
  weeklyBathCount: number;
  dailyFeedingCount: number;
  dailyDiaperCounts: { wet: number; dirty: number; total: number };
  dailyVolumeTotals: { solidsMl: number; urineMl: number };
  dailyFoodTotals: { feedingMl: number; solidsMl: number; totalMl: number };
  dailySnotCount: number;
  dailyMouthCount: number;
}

// Everything the home screen shows, computed in a single pass over the logs.
export const getTrackerSummary = (logs: LogEntry[], now: number = Date.now()): TrackerSummary => {
  const dayStart = startOfDay(now).getTime();
  const weekStart = startOfWeek(now, { weekStartsOn: 1 }).getTime();
  const summary: TrackerSummary = {
    lastActivities: {},
    weeklyBathCount: 0,
    dailyFeedingCount: 0,
    dailyDiaperCounts: { wet: 0, dirty: 0, total: 0 },
    dailyVolumeTotals: { solidsMl: 0, urineMl: 0 },
    dailyFoodTotals: { feedingMl: 0, solidsMl: 0, totalMl: 0 },
    dailySnotCount: 0,
    dailyMouthCount: 0
  };

  for (const log of logs) {
    // A mistyped future time must not count as the latest feed.
    if (isFutureTime(log.startTime, now)) continue;
    if (log.type === 'feeding' || log.type === 'sleep' || log.type === 'diaper' || log.type === 'solids') {
      const previous = summary.lastActivities[log.type];
      if (!previous || log.startTime > previous.startTime) summary.lastActivities[log.type] = log;
    }
    if (log.type === 'sleep' && log.startTime >= weekStart) summary.weeklyBathCount++;
    if (log.startTime < dayStart) continue;

    const inTodaySoFar = log.startTime <= now;
    const details = log.details || {};
    switch (log.type) {
      case 'feeding':
        summary.dailyFeedingCount++;
        if (inTodaySoFar) summary.dailyFoodTotals.feedingMl += normalizeMl(details.amountMl) || 0;
        break;
      case 'solids':
        if (inTodaySoFar) {
          const amount = normalizeMl(details.amountMl) || 0;
          summary.dailyFoodTotals.solidsMl += amount;
          summary.dailyVolumeTotals.solidsMl += amount;
        }
        break;
      case 'diaper':
        summary.dailyDiaperCounts.total++;
        if (details.diaperState === 'wet' || details.diaperState === 'mixed') summary.dailyDiaperCounts.wet++;
        if (details.diaperState === 'dirty' || details.diaperState === 'mixed') summary.dailyDiaperCounts.dirty++;
        if (inTodaySoFar) summary.dailyVolumeTotals.urineMl += normalizeMl(details.urineMl) || 0;
        break;
      case 'clear_snot':
        summary.dailySnotCount++;
        break;
      case 'clean_mouth':
        summary.dailyMouthCount++;
        break;
    }
  }

  summary.dailyFoodTotals.totalMl = summary.dailyFoodTotals.feedingMl + summary.dailyFoodTotals.solidsMl;
  return summary;
};

export interface ExportColumn {
  key: string;
  label: string;
  enabled: boolean;
  value: (log: LogEntry) => string;
}

export const downloadFile = (content: string, filename: string, type: string) => {
  const blob = new Blob([content], { type: `${type};charset=utf-8;` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // iPhone reads the file after the click returns, so don't free it right away.
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
};

export const defaultExportColumns: ExportColumn[] = [
  { key: 'id', label: 'ID', enabled: true, value: (l) => l.id },
  { key: 'type', label: '類型', enabled: true, value: (l) => ACTIVITY_LABELS[l.type] || l.type },
  { key: 'start', label: '開始時間', enabled: true, value: (l) => format(new Date(l.startTime), 'yyyy-MM-dd HH:mm:ss') },
  { key: 'end', label: '結束時間', enabled: true, value: (l) => l.endTime ? format(new Date(l.endTime), 'yyyy-MM-dd HH:mm:ss') : '' },
  { key: 'duration', label: '持續時間 (秒)', enabled: true, value: (l) => (l.durationSeconds || 0).toString() },
  { key: 'details', label: '詳情', enabled: true, value: (l) => {
      const det: string[] = [];
      if (l.details.feedingType) det.push(l.details.feedingType === 'nursing' ? '親餵' : (l.details.feedingType === 'bottle' ? '瓶餵' : l.details.feedingType));
      if (l.details.side) det.push(l.details.side === 'left' ? '左' : (l.details.side === 'right' ? '右' : (l.details.side === 'both' ? '雙邊' : l.details.side)));
      if (l.details.amountMl) det.push(`${l.details.amountMl}ml`);
      if (l.details.diaperState) det.push(l.details.diaperState === 'wet' ? '濕' : (l.details.diaperState === 'dirty' ? '髒' : (l.details.diaperState === 'mixed' ? '混合' : l.details.diaperState)));
      if (l.details.urineMl) det.push(`尿量 ${l.details.urineMl}ml`);
      if (l.details.foods?.length) det.push(l.details.foods.join('、'));
      if (l.details.reaction) det.push(`反應：${l.details.reaction}`);
      return det.join('; ');
  }},
  { key: 'notes', label: '備註', enabled: true, value: (l) => l.details.notes || '' }
];

export const exportToCSV = (logs: LogEntry[], columns: ExportColumn[] = defaultExportColumns) => {
  const activeCols = columns.filter(c => c.enabled);

  const escapeCsvValue = (value: string) => {
    if (!/[",\n\r]/.test(value)) return value;
    return `"${value.replace(/"/g, '""')}"`;
  };

  const headers = activeCols.map(c => escapeCsvValue(c.label)).join(',');
  const rows = logs.map(log => {
    return activeCols.map(c => escapeCsvValue(c.value(log))).join(',');
  });

  const csvContent = `\uFEFF${[headers, ...rows].join('\r\n')}`;
  downloadFile(csvContent, `nurturetrack_export_${format(new Date(), 'yyyyMMdd')}.csv`, 'text/csv');
};

// Unit Conversions
export const kgToLb = (kg: number): number => kg * 2.20462;
export const lbToKg = (lb: number): number => lb / 2.20462;
export const cmToIn = (cm: number): number => cm / 2.54;
export const inToCm = (inches: number): number => inches * 2.54;

export const formatWeight = (kg: number, unit: 'kg' | 'lb'): string => {
  if (unit === 'kg') return `${kg.toFixed(2)}kg`;
  return `${kgToLb(kg).toFixed(2)}lb`;
};

export const formatLength = (cm: number, unit: 'cm' | 'in'): string => {
  if (unit === 'cm') return `${cm.toFixed(1)}cm`;
  return `${cmToIn(cm).toFixed(1)}in`;
};

export const getAgeInMonths = (birthDate: number, targetDate: number = Date.now()): number => {
    // Precise calculation including partial months for smoother plotting
    const diff = targetDate - birthDate;
    const days = diff / (1000 * 60 * 60 * 24);
    return days / 30.437; // Average days per month
};

// "10個月2日", or "1歲2個月" from the first birthday.
export const formatAge = (birthDate: number, now: number = Date.now()): string => {
  if (!Number.isFinite(birthDate) || birthDate > now) return '';
  const { years = 0, months = 0, days = 0 } = intervalToDuration({ start: birthDate, end: now });
  if (years > 0) return `${years}歲${months ? `${months}個月` : ''}`;
  if (months > 0) return `${months}個月${days ? `${days}日` : ''}`;
  return `${days}日`;
};

export const getCompletedMonths = (birthDate: number, now: number = Date.now()): number => {
  if (!Number.isFinite(birthDate) || birthDate > now) return 0;
  const { years = 0, months = 0 } = intervalToDuration({ start: birthDate, end: now });
  return years * 12 + months;
};

interface LmsPoint { month: number; L?: number; M?: number; S?: number }

// WHO reference between two monthly points. Using the nearest month gave a
// percentile for the wrong age by up to two weeks.
export const interpolateLms = (points: LmsPoint[], age: number): { L: number; M: number; S: number } | null => {
  const usable = points.filter(p => p.L !== undefined && p.M !== undefined && p.S !== undefined) as Required<LmsPoint>[];
  if (!usable.length || age < usable[0].month || age > usable[usable.length - 1].month) return null;
  const upper = usable.find(p => p.month >= age)!;
  const lower = [...usable].reverse().find(p => p.month <= age)!;
  const t = upper.month === lower.month ? 0 : (age - lower.month) / (upper.month - lower.month);
  const mix = (a: number, b: number) => a + (b - a) * t;
  return { L: mix(lower.L, upper.L), M: mix(lower.M, upper.M), S: mix(lower.S, upper.S) };
};

export const getGrowthViewMaxAge = (maxUserAge: number): 6 | 12 | 24 | 36 | 60 => {
  if (maxUserAge > 30) return 60;
  if (maxUserAge > 20) return 36;
  if (maxUserAge > 10) return 24;
  if (maxUserAge > 4) return 12;
  return 6;
};

export const getWhoDatasetKey = (gender: 'boy' | 'girl' | undefined): 'boys' | 'girls' => {
  return gender === 'girl' ? 'girls' : 'boys';
};

// Error function approximation
function erf(x: number): number {
    const sign = (x >= 0) ? 1 : -1;
    x = Math.abs(x);
    const a1 =  0.254829592;
    const a2 = -0.284496736;
    const a3 =  1.421413741;
    const a4 = -1.453152027;
    const a5 =  1.061405429;
    const p  =  0.3275911;
    const t = 1.0/(1.0 + p*x);
    const y = 1.0 - (((((a5*t + a4)*t) + a3)*t + a2)*t + a1)*t*Math.exp(-x*x);
    return sign * y;
}

// Calculate percentile based on L, M, S
export const calculatePercentile = (val: number, L: number | undefined, M: number | undefined, S: number | undefined): number | null => {
    if (L === undefined || M === undefined || S === undefined) return null;
    let Z;
    if (L === 0) {
        Z = Math.log(val / M) / S;
    } else {
        Z = (Math.pow(val / M, L) - 1) / (L * S);
    }
    // cumulative normal distribution
    const cdf = (1.0 + erf(Z / Math.sqrt(2.0))) / 2.0;
    return cdf * 100;
};
