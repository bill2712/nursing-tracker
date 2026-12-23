import { describe, expect, it } from 'vitest';
import { LogEntry } from '../types';
import { buildDailyStats, getFoodSummary, getInsights, summarizePeriod } from './stats';

const NOW = new Date('2026-12-22T15:00:00').getTime();
let nextId = 0;
const entry = (type: LogEntry['type'], daysAgo: number, hour: number, details: LogEntry['details'] = {}, durationSeconds?: number): LogEntry => {
  const date = new Date(NOW);
  date.setDate(date.getDate() - daysAgo);
  date.setHours(hour, 0, 0, 0);
  return { id: String(nextId++), type, startTime: date.getTime(), details, ...(durationSeconds ? { durationSeconds } : {}) };
};
const milk = (daysAgo: number, hour: number, amountMl: number) => entry('feeding', daysAgo, hour, { amountMl });

describe('daily stats', () => {
  it('puts each log on its own local day and splits night feeds', () => {
    const stats = buildDailyStats([
      milk(0, 8, 200), milk(1, 0, 150), milk(1, 5, 150), milk(1, 6, 200),
      entry('solids', 1, 12, { amountMl: 80 }), entry('diaper', 1, 9, { diaperState: 'mixed', urineMl: 50 }),
      entry('sleep', 1, 19, {}, 600), milk(9, 8, 999)
    ], 7, NOW);
    expect(stats).toHaveLength(7);
    expect(stats[6]).toMatchObject({ isToday: true, milkMl: 200, feeds: 1 });
    expect(stats[5]).toMatchObject({ milkMl: 500, solidsMl: 80, totalMl: 580, nightFeeds: 2, dayFeeds: 1, wet: 1, dirty: 1, urineMl: 50, baths: 1, bathSeconds: 600 });
    expect(stats.reduce((sum, day) => sum + day.milkMl, 0)).toBe(700);
  });
  it('ignores entries dated in the future', () => {
    expect(buildDailyStats([milk(0, 23, 200)], 7, NOW)[6].feeds).toBe(0);
  });
});

describe('averages', () => {
  it('leaves out today and days with nothing recorded', () => {
    const summary = summarizePeriod(buildDailyStats([milk(0, 8, 50), milk(1, 8, 200), milk(1, 12, 200), milk(3, 8, 100), milk(3, 14, 100)], 7, NOW));
    expect(summary).toMatchObject({ days: 2, milkMl: 300, feeds: 2, mlPerFeed: 150, feedGapMinutes: 300 });
  });
  it('handles no data', () => {
    expect(summarizePeriod(buildDailyStats([], 7, NOW))).toMatchObject({ days: 0, milkMl: 0, feedGapMinutes: null });
    expect(getInsights(buildDailyStats([], 14, NOW), 10, [], NOW)).toEqual([]);
  });
});

describe('insights', () => {
  const days = (from: number, to: number, ml: number) => Array.from({ length: to - from + 1 }, (_, i) => milk(from + i, 9, ml));
  it('compares the two halves of the range', () => {
    const drop = [...days(1, 6, 600), ...days(7, 13, 800)];
    expect(getInsights(buildDailyStats(drop, 14, NOW), 10, drop, NOW)[0]).toContain('少咗 25%');
    const steady = days(1, 13, 800);
    expect(getInsights(buildDailyStats(steady, 14, NOW), 10, steady, NOW)[0]).toContain('奶量穩定');
  });
  it('mentions meals against the usual advice and a long gap without stool', () => {
    const logs = [1, 2, 3].flatMap(day => [milk(day, 8, 200), entry('solids', day, 12)]).concat(entry('diaper', 4, 9, { diaperState: 'dirty' }));
    const text = getInsights(buildDailyStats(logs, 7, NOW), 10, logs, NOW).join('');
    expect(text).toContain('少過 8 個月起');
    expect(text).toContain('已經 4 日冇便便紀錄');
  });
});

describe('foods', () => {
  it('counts foods and keeps the reaction', () => {
    const logs = [entry('solids', 1, 12, { foods: ['蛋', '粥'], reaction: '紅疹' }), entry('solids', 2, 12, { foods: ['粥'] })];
    expect(getFoodSummary(buildDailyStats(logs, 7, NOW))).toMatchObject([{ name: '粥', count: 2 }, { name: '蛋', count: 1, reaction: '紅疹' }]);
  });
});
