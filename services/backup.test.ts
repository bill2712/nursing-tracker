import { describe, expect, it, vi } from 'vitest';

vi.mock('./firebase', () => ({ db: {} }));
import { AppState, LogEntry } from '../types';
import { buildBackup, parseBackup, planRestore } from './backup';

const log = (id: string): LogEntry => ({ id, type: 'feeding', startTime: 1000, details: { amountMl: 100 } });
const state = (over: Partial<AppState> = {}) => ({
  growth: [], completedChecklistItems: [], allergens: {}, visitQuestions: '',
  health: { vaccines: [{ id: 'v1', name: 'A', ageMonths: 2, completed: false }], milestones: [] }, ...over
} as unknown as AppState);

describe('backup', () => {
  it('restores into an empty account everything that was backed up', () => {
    const full = state({
      growth: [{ id: 'g1', date: 5, weight: 9 }], completedChecklistItems: ['m1'],
      allergens: { egg: { firstOn: 9, reaction: '紅疹' } }, visitQuestions: '問題', push: { url: 'https://x', key: 'secret' },
      health: { vaccines: [{ id: 'v1', name: 'A', ageMonths: 2, completed: true, date: 7 }], milestones: [] }
    });
    const plan = planRestore(parseBackup(JSON.stringify(buildBackup([log('a'), log('b')], full))), [], state());
    expect(plan.logs.map(item => item.id)).toEqual(['a', 'b']);
    expect(plan.growth).toHaveLength(1);
    expect(plan.vaccines.merged[0]).toMatchObject({ completed: true, date: 7 });
    expect(plan.allergens).toEqual({ egg: { firstOn: 9, reaction: '紅疹' } });
    expect(plan.visitQuestions).toBe('問題');
    expect(plan.otherCount).toBe(5);
  });
  it('never replaces allergens or questions, and leaves the reminder key out of the file', () => {
    const saved = state({ allergens: { egg: { firstOn: 1 } }, visitQuestions: 'A', push: { url: 'https://x', key: 'secret' } });
    const text = JSON.stringify(buildBackup([], saved));
    expect(text).not.toContain('secret');
    const plan = planRestore(parseBackup(text), [], state({ allergens: { egg: { firstOn: 5 } }, visitQuestions: 'B' }));
    expect([plan.allergens, plan.visitQuestions, plan.otherCount]).toEqual([{}, '', 0]);
  });
  it('adds nothing twice', () => {
    const plan = planRestore(parseBackup(JSON.stringify([log('a'), log('b')])), [log('a'), log('b')], state());
    expect(plan.logs).toEqual([]);
    expect(plan.otherCount).toBe(0);
  });
  it('reads the old list format, skips broken entries and repairs missing parts', () => {
    const backup = parseBackup(JSON.stringify([{ id: 5, type: 'diaper', startTime: 9 }, { type: 'nope', startTime: 1 }, null, { type: 'solids', startTime: 3 }, { id: 'a/b', type: 'sleep', startTime: 4 }]));
    expect(backup.skipped).toBe(2);
    expect(backup.logs.map(item => item.id)).toEqual(['5', 'import-solids-3', 'import-sleep-4']);
    expect(backup.logs[0].details).toEqual({});
  });
  it('refuses something that is not a backup', () => {
    expect(() => parseBackup('{"a":1}')).toThrow();
    expect(() => parseBackup('null')).toThrow();
    expect(() => parseBackup('hello')).toThrow();
  });
});
