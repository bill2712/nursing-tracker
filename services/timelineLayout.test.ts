import { describe, expect, it } from 'vitest';
import { LogEntry } from '../types';
import { layoutTimeline } from './timelineLayout';

const DAY = new Date('2026-12-22T00:00:00').getTime();
const log = (id: string, hour: number, minute = 0, minutes = 0): LogEntry =>
  ({ id, type: minutes ? 'feeding' : 'diaper', startTime: new Date(DAY).setHours(hour, minute), durationSeconds: minutes * 60, details: {} });

describe('timeline layout', () => {
  it('puts overlapping entries side by side and the rest at full width', () => {
    const blocks = layoutTimeline([log('a', 9, 0), log('b', 9, 10), log('c', 9, 20), log('d', 12)], DAY);
    expect(blocks.map(block => [block.log.id, block.lane, block.lanes])).toEqual([['a', 0, 3], ['b', 1, 3], ['c', 2, 3], ['d', 0, 1]]);
  });
  it('never draws outside the day', () => {
    layoutTimeline([log('a', 23, 58), log('b', 22, 0, 600)], DAY).forEach(block => {
      expect(block.start + block.length).toBeLessThanOrEqual(1440);
      expect(block.length).toBeGreaterThanOrEqual(26);
    });
  });
});
