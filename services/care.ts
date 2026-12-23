import { addMonths, differenceInCalendarDays, format, startOfDay } from 'date-fns';
import { ActiveTimer, AppState, GrowthEntry, LogEntry, ReminderConfig, Vaccine } from '../types';
import { ONE_YEAR_FROM_MONTH } from '../data/oneYearPlan';
import { ALLERGENS, getForgottenAllergens } from './allergens';
import { formatTimeAgoAbsolute, getCompletedMonths } from '../utils';

export const DEFAULT_REMINDERS: ReminderConfig = {
  enabled: false, feeding: 240, diaper: 240, bathDays: 3, quietNight: true, lastNotified: {}
};

// Reminders were stored before anything ever read them, with 0 as "never set".
// Those get the defaults; a config saved by this version keeps its own zeros.
export const normalizeReminders = (raw: any): ReminderConfig => {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_REMINDERS };
  const current = typeof raw.bathDays === 'number';
  const amount = (value: unknown, fallback: number) => {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) return fallback;
    return n === 0 && !current ? fallback : n;
  };
  return {
    enabled: !!raw.enabled,
    feeding: amount(raw.feeding, DEFAULT_REMINDERS.feeding),
    diaper: amount(raw.diaper, DEFAULT_REMINDERS.diaper),
    bathDays: amount(raw.bathDays, DEFAULT_REMINDERS.bathDays),
    quietNight: raw.quietNight !== false,
    lastNotified: raw.lastNotified && typeof raw.lastNotified === 'object' ? raw.lastNotified : {}
  };
};

export interface DueReminder {
  key: 'feeding' | 'diaper' | 'bath';
  dueAt: number;
  title: string;
  detail: string;
}

export const isQuietTime = (now: number) => {
  const hour = new Date(now).getHours();
  return hour >= 22 || hour < 7;
};

type LastActivities = Partial<Record<'feeding' | 'sleep' | 'diaper' | 'solids', LogEntry>>;

export const getDueReminders = (
  last: LastActivities, config: ReminderConfig, now: number, activeTimer: ActiveTimer | null = null
): DueReminder[] => {
  if (config.quietNight && isQuietTime(now)) return [];
  const due: DueReminder[] = [];
  const MINUTE = 60 * 1000;

  if (config.feeding > 0 && last.feeding && activeTimer?.type !== 'feeding') {
    const since = last.feeding.endTime || last.feeding.startTime;
    const dueAt = since + config.feeding * MINUTE;
    if (now >= dueAt) due.push({ key: 'feeding', dueAt, title: '可以餵奶喇', detail: `上次餵奶係${formatTimeAgoAbsolute(since, now)}` });
  }
  if (config.diaper > 0 && last.diaper) {
    const since = last.diaper.startTime;
    const dueAt = since + config.diaper * MINUTE;
    if (now >= dueAt) due.push({ key: 'diaper', dueAt, title: '睇下使唔使換片', detail: `上次換片係${formatTimeAgoAbsolute(since, now)}` });
  }
  if (config.bathDays > 0 && last.sleep && activeTimer?.type !== 'sleep') {
    const days = differenceInCalendarDays(now, last.sleep.startTime);
    const dueAt = startOfDay(last.sleep.startTime).getTime() + config.bathDays * 24 * 60 * MINUTE;
    if (days >= config.bathDays) due.push({ key: 'bath', dueAt, title: '今日記得沖涼', detail: `上次沖涼係 ${days} 日前` });
  }
  return due;
};

export type HealthTab = 'growth' | 'vaccines' | 'foods' | 'milestones' | 'visit';

export interface CareAlert {
  id: string;
  icon: string;
  title: string;
  detail: string;
  view: 'health' | 'checklist' | 'one-year';
  healthTab?: HealthTab;
}

export const getVaccineDueDate = (birthDate: number, ageMonths: number) => addMonths(birthDate, ageMonths);

// The flu shot is offered from October and has to be repeated every season.
const getFluSeasonStart = (now: number): number | null => {
  const date = new Date(now);
  const month = date.getMonth();
  if (month >= 9) return new Date(date.getFullYear(), 9, 1).getTime();
  if (month <= 2) return new Date(date.getFullYear() - 1, 9, 1).getTime();
  return null;
};

export const isVaccineTooLate = (vaccine: Vaccine, ageMonths: number) =>
  !vaccine.completed && vaccine.maxAgeMonths !== undefined && ageMonths >= vaccine.maxAgeMonths;

export interface VaccineGroup { ageMonths: number; dueDate: Date; daysLeft: number; missing: Vaccine[] }

// Unfinished scheduled doses by age. Leaves out the flu shot, optional doses
// and doses the baby is now too old for.
export const getOpenVaccineGroups = (vaccines: Vaccine[], birthDate: number, now: number): VaccineGroup[] => {
  const age = getCompletedMonths(birthDate, now);
  const groups = new Map<number, Vaccine[]>();
  vaccines
    .filter(v => !v.completed && !v.optional && !v.seasonal && !isVaccineTooLate(v, age))
    .forEach(v => groups.set(v.ageMonths, [...(groups.get(v.ageMonths) || []), v]));
  return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]).map(([ageMonths, missing]) => {
    const dueDate = getVaccineDueDate(birthDate, ageMonths);
    return { ageMonths, dueDate, daysLeft: differenceInCalendarDays(dueDate, now), missing };
  });
};

const VACCINE_NOTICE_DAYS = 70; // enough time to book the appointment
const GROWTH_STALE_DAYS = 45;

export const getCareAlerts = (
  { babyProfile, health, growth, allergens, logs }: Pick<AppState, 'babyProfile' | 'health' | 'growth' | 'allergens' | 'logs'>, now: number
): CareAlert[] => {
  const alerts: CareAlert[] = [];
  const birth = babyProfile.birthDate;
  const age = getCompletedMonths(birth, now);
  const groups = getOpenVaccineGroups(health.vaccines, birth, now);

  const overdue = groups.filter(group => group.daysLeft < -14);
  if (overdue.length) {
    const count = overdue.reduce((total, group) => total + group.missing.length, 0);
    alerts.push({
      id: `vaccine-overdue-${overdue.map(group => group.ageMonths).join('-')}-${count}`, icon: '💉',
      title: `有 ${count} 項疫苗未剔做完成`,
      detail: `${overdue.map(group => `${group.ageMonths} 個月`).join('、')}嘅。打咗就剔返；未打就問診所點補。`,
      view: 'health', healthTab: 'vaccines'
    });
  }

  const next = groups.find(group => group.daysLeft >= -14);
  if (next && next.daysLeft <= VACCINE_NOTICE_DAYS) {
    const when = next.daysLeft > 0 ? `仲有 ${next.daysLeft} 日` : '到期可以打';
    alerts.push({
      id: `vaccine-next-${next.ageMonths}`, icon: '📅',
      title: `${next.ageMonths} 個月疫苗：${format(next.dueDate, 'M月d日')}起`,
      detail: `${when}，共 ${next.missing.length} 項，可以預約定時間。`,
      view: 'health', healthTab: 'vaccines'
    });
  }

  const seasonStart = getFluSeasonStart(now);
  const flu = health.vaccines.find(v => v.seasonal);
  if (flu && seasonStart && age >= flu.ageMonths && (!flu.completed || (flu.date || 0) < seasonStart)) {
    alerts.push({
      id: `flu-${new Date(seasonStart).getFullYear()}`, icon: '🤧',
      title: '今季流感針未有紀錄',
      detail: '6 個月起每年可以打；第一次打要兩劑，相隔 4 個星期。',
      view: 'health', healthTab: 'vaccines'
    });
  }

  const lastGrowth = growth.reduce<GrowthEntry | null>((latest, entry) => (!latest || entry.date > latest.date ? entry : latest), null);
  if (lastGrowth) {
    const days = differenceInCalendarDays(now, lastGrowth.date);
    if (days >= GROWTH_STALE_DAYS) {
      alerts.push({
        id: `growth-${lastGrowth.id}`, icon: '📏',
        title: `已經 ${days} 日冇更新身高體重`,
        detail: '度一次，成長曲線先會準。', view: 'health', healthTab: 'growth'
      });
    }
  }

  const forgotten = getForgottenAllergens(allergens, logs, now);
  if (forgotten.length) {
    alerts.push({
      id: 'allergen-again', icon: '🥚',
      title: `一星期冇食過${forgotten.slice(0, 3).map(item => item.name).join('、')}${forgotten.length > 3 ? '等' : ''}`,
      detail: '試過冇事嘅致敏食物，每星期食幾次好啲。', view: 'health', healthTab: 'foods'
    });
  }
  const untried = ALLERGENS.filter(item => !allergens[item.id]);
  if (age >= 6 && age < 24 && untried.length) {
    alerts.push({
      id: 'allergen-new', icon: '🥜',
      title: `有 ${untried.length} 種致敏食物未剔做試過`,
      detail: '撳入去睇點樣試；食過嘅可以由紀錄搵返。', view: 'health', healthTab: 'foods'
    });
  }

  if (age >= ONE_YEAR_FROM_MONTH && age < 13) {
    alerts.push({
      id: 'one-year-plan', icon: '🎂',
      title: age < 12 ? '就快 1 歲：睇下要準備咩' : '1 歲喇：睇下要轉咩',
      detail: '奶、杯、家常飯、睇牙醫，一張清單跟住做。', view: 'one-year'
    });
  }
  return alerts;
};

const icsEscape = (text: string) => text.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');

// Calendar file, so the phone's own calendar gives the reminder even when this
// app is closed.
export const buildVaccineCalendar = (groups: VaccineGroup[], babyName: string, now: number = Date.now()): string => {
  const stamp = new Date(now).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const events = groups.flatMap(group => {
    const next = new Date(group.dueDate);
    next.setDate(next.getDate() + 1);
    return [
      'BEGIN:VEVENT',
      `UID:vaccine-${group.ageMonths}-${format(group.dueDate, 'yyyyMMdd')}@nurturetrack`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${format(group.dueDate, 'yyyyMMdd')}`,
      `DTEND;VALUE=DATE:${format(next, 'yyyyMMdd')}`,
      `SUMMARY:${icsEscape(`${babyName} ${group.ageMonths} 個月疫苗`)}`,
      `DESCRIPTION:${icsEscape(group.missing.map(v => v.name).join('\n'))}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:預約疫苗', 'TRIGGER:-P14D', 'END:VALARM',
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:疫苗', 'TRIGGER:-P1D', 'END:VALARM',
      'END:VEVENT'
    ];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NurtureTrack//ZH', ...events, 'END:VCALENDAR', ''].join('\r\n');
};
