import { describe, expect, it } from 'vitest';
import { ALLERGENS, findAllergensInLogs, getAllergensIn, getForgottenAllergens, normalizeAllergens } from './allergens';
import { buildVisitSummary, visitSummaryText } from './visit';
import { getCareAlerts } from './care';
import { getPushFacts, parseServerUrl } from './push';
import { INITIAL_VACCINES } from '../data/healthData';
import { ONE_YEAR_PLAN } from '../data/oneYearPlan';
import { DEVELOPMENT_DATA } from '../data/developmentData';
import { LogEntry, Vaccine } from '../types';

const at = (text: string) => new Date(text).getTime();
const NOW = at('2026-12-22T17:00:00');
const DAY = 86400000;
let id = 0;
const meal = (daysAgo: number, foods?: string[], reaction?: string): LogEntry =>
  ({ id: `s${id++}`, type: 'solids', startTime: NOW - daysAgo * DAY, details: { ...(foods ? { foods } : {}), ...(reaction ? { reaction } : {}) } });

describe('spotting allergens in food names', () => {
  it.each([
    ['雞蛋', ['egg']], ['蛋糕', ['egg', 'wheat']], ['花生醬', ['peanut']], ['牛油果', []], ['椰奶', []], ['豆奶', ['soy']],
    ['芝士通粉', ['milk', 'wheat']], ['原味乳酪', ['milk']], ['米糊', []], ['燕麥', []], ['蕎麥麵', []], ['米粉', []], ['三文魚粥', ['fish']],
    ['魷魚', ['shellfish']], ['鮮蝦', ['shellfish']], ['豆腐', ['soy']], ['麵豉湯', ['soy']], ['芝麻醬', ['sesame']], ['eggplant', []],
    ['Scrambled eggs', ['egg']], ['杏仁奶', ['nuts']], ['母乳', []], ['南瓜', []], ['蛋白質粉', []], ['番茄', []]
  ])('%s', (food, expected) => { expect(getAllergensIn([food])).toEqual(expected); });

  it('finds the first and last time and any reaction, ignoring future entries', () => {
    const logs = [meal(3, ['蛋']), meal(9, ['蛋', '粥'], '口邊紅疹'), meal(-2, ['蛋']), { ...meal(1, ['蛋']), type: 'feeding' as const }];
    expect(findAllergensInLogs(logs, NOW).egg).toEqual({ firstAt: NOW - 9 * DAY, lastAt: NOW - 3 * DAY, reaction: '口邊紅疹' });
  });
  it.each(['冇', '無', '冇反應', '沒有', '正常。', 'OK', 'no', ' '])('does not take 「%s」 for a reaction', answer => {
    expect(findAllergensInLogs([meal(1, ['蛋'], answer)], NOW).egg.reaction).toBeUndefined();
  });
  it('keeps real reactions', () => {
    expect(['紅疹', '冇精神', '有事', '肚痾'].map(text => findAllergensInLogs([meal(1, ['蛋'], text)], NOW).egg.reaction)).toEqual(['紅疹', '冇精神', '有事', '肚痾']);
  });
  it('cleans what is stored', () => {
    expect(normalizeAllergens({ egg: { firstOn: 5, reaction: '' }, milk: { firstOn: 'x' }, other: { firstOn: 1 }, soy: null })).toEqual({ egg: { firstOn: 5 } });
    expect(normalizeAllergens(undefined)).toEqual({});
  });
});

describe('offering allergens again', () => {
  const tried = { egg: { firstOn: NOW - 60 * DAY }, fish: { firstOn: NOW - 60 * DAY }, peanut: { firstOn: NOW - 60 * DAY, reaction: '紅疹' }, soy: { firstOn: NOW - 2 * DAY } };
  it('lists foods not eaten this week, but never one with a reaction', () => {
    const logs = [0, 1, 2, 3, 4].map(days => meal(days, ['蛋', '粥']));
    expect(getForgottenAllergens(tried, logs, NOW).map(item => item.id)).toEqual(['fish']);
  });
  it('stays silent when foods are not being written down', () => {
    expect(getForgottenAllergens(tried, [0, 1, 2, 3, 4, 5].map(days => meal(days)), NOW)).toEqual([]);
  });
});

const baby = (birthDate: number) => ({ name: 'BB', gender: 'boy' as const, birthDate, weightUnit: 'kg' as const, lengthUnit: 'cm' as const });
const state = {
  babyProfile: baby(at('2026-02-20T00:00:00')),
  health: { vaccines: INITIAL_VACCINES.map(v => ({ ...v, completed: v.ageMonths <= 6 })) as Vaccine[], milestones: [] },
  growth: [{ id: 'a', date: at('2026-11-20T10:00:00'), weight: 8.9 }, { id: 'b', date: at('2026-12-20T10:00:00'), weight: 9.3, length: 74 }],
  completedChecklistItems: ['m10-a-1'], visitQuestions: '夜奶點戒？\n\n 係咪要驗血 ',
  allergens: { egg: { firstOn: at('2026-08-25T12:00:00') }, peanut: { firstOn: at('2026-09-01T12:00:00'), reaction: '紅疹' } },
  activeTimer: null, logs: [meal(1, ['粥']), { id: 'f', type: 'feeding' as const, startTime: NOW - DAY, endTime: NOW - DAY + 600000, details: { amountMl: 180 } }]
};

describe('check-up summary', () => {
  it('lists the facts a doctor asks for', () => {
    const text = visitSummaryText(buildVisitSummary(state, NOW), NOW);
    expect(text).toContain('BB，男，10個月2日（2026年2月20日出生）');
    expect(text).toContain('• 夜奶點戒？\n• 係咪要驗血');
    expect(text).toMatch(/體重 9\.30kg（12月20日），WHO 第 \d+ 百分位，30 日內 \+0\.40kg/);
    expect(text).toContain('奶 180ml，1 次');
    expect(text).toContain('花生：紅疹（9月1日第一次食）');
    expect(text).toContain('致敏食物試過冇事：蛋');
    expect(text).toContain('下一次：2027年2月20日起（12 個月）');
    expect(text).toContain('識做：自己坐起身');
  });
  it('leaves out sections without data', () => {
    const sections = buildVisitSummary({ ...state, logs: [], growth: [], allergens: {}, completedChecklistItems: [], visitQuestions: ' ' }, NOW);
    expect(sections.map(section => section.title)).toEqual(['寶寶', '疫苗']);
  });
});

describe('alerts on the home screen', () => {
  const ids = (birth: string, allergens = {}) => getCareAlerts({ ...state, babyProfile: baby(at(birth)), allergens }, NOW).map(alert => alert.id);
  it('offers the one-year plan from 11 months until 13 months', () => {
    expect(ids('2026-02-20T00:00:00')).not.toContain('one-year-plan');
    expect(ids('2026-01-20T00:00:00')).toContain('one-year-plan');
    expect(ids('2025-11-20T00:00:00')).not.toContain('one-year-plan');
  });
  it('mentions untried allergens until all are ticked', () => {
    expect(ids('2026-02-20T00:00:00')).toContain('allergen-new');
    expect(ids('2026-02-20T00:00:00', Object.fromEntries(ALLERGENS.map(item => [item.id, { firstOn: 1 }])))).not.toContain('allergen-new');
  });
});

describe('what the reminder service is told', () => {
  it('sends times and vaccine dates only', () => {
    const facts = getPushFacts(state, NOW);
    expect(facts).toMatchObject({ feeding: NOW - DAY + 600000, diaper: 0, bath: 0, timer: '' });
    expect(facts.events.slice(0, 2).map(event => [event.id, event.date])).toEqual([['vaccine-12-14', '2027-02-06'], ['vaccine-12-1', '2027-02-19']]);
  });
  it('accepts a pasted address in any usual form', () => {
    expect(parseServerUrl(' a.b.workers.dev/ ')).toBe('https://a.b.workers.dev');
    expect(parseServerUrl('https://a.workers.dev/key?x=1')).toBe('https://a.workers.dev');
    expect(['', 'hello', 'http://a.workers.dev', 'javascript:alert(1)'].map(parseServerUrl)).toEqual([null, null, null, null]);
  });
});

it('never uses a checklist id twice', () => {
  const ids = [...DEVELOPMENT_DATA.flatMap(m => [...m.abilities, ...m.exercises, ...m.careTasks]), ...ONE_YEAR_PLAN.flatMap(group => group.items)].map(item => item.id);
  expect(new Set(ids).size).toBe(ids.length);
});
