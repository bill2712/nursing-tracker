import { describe, expect, it } from 'vitest';
import { INITIAL_MILESTONES, INITIAL_VACCINES } from '../data/healthData';
import { ALLERGENS } from './allergens';
import { LogEntry, Vaccine } from '../types';
import {
  DEFAULT_REMINDERS, buildVaccineCalendar, getCareAlerts, getDueReminders, getOpenVaccineGroups, normalizeReminders
} from './care';

const at = (text: string) => new Date(text).getTime();
const BIRTH = at('2026-02-20T00:00:00');
const log = (type: LogEntry['type'], start: string, end?: string): LogEntry => ({ id: type, type, startTime: at(start), ...(end ? { endTime: at(end) } : {}), details: {} });
const vaccines = (done: (v: Vaccine) => boolean, date = BIRTH): Vaccine[] =>
  INITIAL_VACCINES.map(v => ({ ...v, completed: done(v as Vaccine), ...(done(v as Vaccine) ? { date } : {}) })) as Vaccine[];
const TRIED = Object.fromEntries(ALLERGENS.map(item => [item.id, { firstOn: BIRTH }]));
const state = (list: Vaccine[], growthDate = '2026-12-01T00:00:00') => ({
  babyProfile: { name: 'BB', gender: 'boy' as const, birthDate: BIRTH, weightUnit: 'kg' as const, lengthUnit: 'cm' as const },
  health: { vaccines: list, milestones: INITIAL_MILESTONES.map(m => ({ ...m, completed: false })) },
  growth: [{ id: 'g', date: at(growthDate), weight: 9 }],
  allergens: TRIED, logs: []
});

describe('reminder settings', () => {
  it('gives old settings that were never used the defaults, but keeps real choices', () => {
    expect(normalizeReminders({ enabled: false, feeding: 0, sleep: 0, diaper: 180, lastNotified: {} }))
      .toMatchObject({ feeding: 240, diaper: 180, bathDays: 3, quietNight: true });
    expect(normalizeReminders({ ...DEFAULT_REMINDERS, feeding: 0, bathDays: 0 })).toMatchObject({ feeding: 0, bathDays: 0 });
    expect(normalizeReminders(null)).toEqual(DEFAULT_REMINDERS);
    expect(normalizeReminders({ feeding: 'x', bathDays: -1 })).toMatchObject({ feeding: 240, bathDays: 3 });
  });
});

describe('due reminders', () => {
  const last = { feeding: log('feeding', '2026-12-22T09:40:00', '2026-12-22T10:00:00'), diaper: log('diaper', '2026-12-22T12:00:00'), sleep: log('sleep', '2026-12-19T19:00:00') };

  it('counts from the end of the feed and only fires once the time is up', () => {
    const keys = (now: string) => getDueReminders(last, DEFAULT_REMINDERS, at(now)).map(item => item.key);
    expect(keys('2026-12-22T13:59:00')).toEqual(['bath']);
    expect(keys('2026-12-22T14:00:00')).toEqual(['feeding', 'bath']);
    expect(keys('2026-12-22T16:00:00')).toEqual(['feeding', 'diaper', 'bath']);
  });
  it('stays quiet at night, when switched off, and while the feed is running', () => {
    expect(getDueReminders(last, DEFAULT_REMINDERS, at('2026-12-22T22:30:00'))).toEqual([]);
    expect(getDueReminders(last, { ...DEFAULT_REMINDERS, quietNight: false }, at('2026-12-22T22:30:00'))).toHaveLength(3);
    expect(getDueReminders(last, { ...DEFAULT_REMINDERS, feeding: 0, diaper: 0, bathDays: 0 }, at('2026-12-22T18:00:00'))).toEqual([]);
    const timer = { type: 'feeding' as const, startTime: at('2026-12-22T14:30:00'), details: {} };
    expect(getDueReminders(last, DEFAULT_REMINDERS, at('2026-12-22T14:40:00'), timer).map(item => item.key)).toEqual(['bath']);
    expect(getDueReminders({}, DEFAULT_REMINDERS, at('2026-12-22T18:00:00'))).toEqual([]);
  });
});

describe('care alerts', () => {
  const NOW = at('2026-12-22T12:00:00');

  it('announces the 12-month shots and the flu shot for a 10-month-old', () => {
    const alerts = getCareAlerts(state(vaccines(v => v.ageMonths < 12 && !v.seasonal && !v.optional)), NOW);
    expect(alerts.map(alert => alert.id)).toEqual(['vaccine-next-12', 'flu-2026']);
    expect(alerts[0].title).toContain('2月20日');
    expect(alerts[0].detail).toContain('仲有 60 日');
  });
  it('never nags about rotavirus once the baby is too old for it', () => {
    const list = vaccines(v => v.ageMonths < 12 && !v.name.includes('Rotavirus') && v.id !== 'v8' && !v.seasonal);
    expect(getCareAlerts(state(list), NOW).some(alert => alert.id.startsWith('vaccine-overdue'))).toBe(false);
  });
  it('groups missed doses in one alert', () => {
    const overdue = getCareAlerts(state(vaccines(() => false)), NOW).filter(alert => alert.id.startsWith('vaccine-overdue'));
    expect(overdue).toHaveLength(1);
    expect(overdue[0].detail).toContain('2 個月');
  });
  it('asks for the flu shot again next season, and not in summer', () => {
    const has = (list: Vaccine[], now: string) => getCareAlerts(state(list), at(now)).some(alert => alert.id.startsWith('flu'));
    const thisSeason = vaccines(() => true, at('2026-11-05T00:00:00'));
    expect(has(thisSeason, '2027-01-15T12:00:00')).toBe(false);
    expect(has(thisSeason, '2027-07-15T12:00:00')).toBe(false);
    expect(has(thisSeason, '2027-10-15T12:00:00')).toBe(true);
  });
  it('notices when growth has not been measured for a while', () => {
    const done = vaccines(() => true, NOW);
    expect(getCareAlerts(state(done, '2026-10-27T00:00:00'), NOW).map(alert => alert.healthTab)).toContain('growth');
    expect(getCareAlerts(state(done), NOW)).toEqual([]);
  });
});

describe('vaccine calendar', () => {
  it('writes an all-day event with alarms two weeks and one day before', () => {
    const groups = getOpenVaccineGroups(vaccines(v => v.ageMonths !== 12), BIRTH, at('2026-12-22T12:00:00'));
    const text = buildVaccineCalendar(groups, 'B,B', at('2026-12-22T12:00:00'));
    expect(text).toContain('DTSTART;VALUE=DATE:20270220\r\nDTEND;VALUE=DATE:20270221');
    expect(text).toContain('SUMMARY:B\\,B 12 個月疫苗');
    expect(text).toContain('TRIGGER:-P14D');
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });
});
