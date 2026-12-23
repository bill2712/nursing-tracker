import { differenceInCalendarDays, format } from 'date-fns';
import { AppState, GrowthEntry } from '../types';
import { DEVELOPMENT_DATA } from '../data/developmentData';
import { formatAge, formatLength, formatWeight, getAgeInMonths, getCompletedMonths } from '../utils';
import { ALLERGENS } from './allergens';
import { getOpenVaccineGroups } from './care';
import { getPercentileText, GrowthMetric } from './growth';
import { buildDailyStats, formatAverage, getFoodSummary, summarizePeriod } from './stats';

export const VISIT_DAYS = 14;

export interface VisitSection { title: string; lines: string[] }

type VisitState = Pick<AppState, 'logs' | 'growth' | 'babyProfile' | 'health' | 'completedChecklistItems' | 'allergens' | 'visitQuestions'>;

const METRICS: { label: string; metric: GrowthMetric; field: 'weight' | 'length' | 'headCircumference' }[] = [
  { label: '體重', metric: 'weight', field: 'weight' },
  { label: '身高', metric: 'length', field: 'length' },
  { label: '頭圍', metric: 'head', field: 'headCircumference' }
];

const day = (time: number | Date) => format(time, 'M月d日');

// One page for the doctor, from what has been logged. States facts only.
export const buildVisitSummary = (state: VisitState, now: number): VisitSection[] => {
  const { babyProfile: baby, growth, health } = state;
  const sections: VisitSection[] = [];
  const add = (title: string, lines: (string | null | false | undefined)[]) => {
    const kept = lines.filter((line): line is string => !!line);
    if (kept.length) sections.push({ title, lines: kept });
  };

  add('寶寶', [`${baby.name}，${baby.gender === 'girl' ? '女' : '男'}，${formatAge(baby.birthDate, now)}（${format(baby.birthDate, 'yyyy年M月d日')}出生）`]);

  // The questions come first, so they are not forgotten in the room.
  add('想問醫生', state.visitQuestions.split('\n').map(line => line.trim()));

  const measured = [...growth].sort((a, b) => a.date - b.date);
  add('成長', METRICS.map(({ label, metric, field }) => {
    const entries = measured.filter((entry): entry is GrowthEntry => !!entry[field]);
    const last = entries[entries.length - 1];
    if (!last) return null;
    const show = (value: number) => (metric === 'weight' ? formatWeight(value, baby.weightUnit) : formatLength(value, baby.lengthUnit));
    const previous = entries[entries.length - 2];
    const change = previous && last[field]! - previous[field]!;
    const percentile = getPercentileText(baby.gender, getAgeInMonths(baby.birthDate, last.date), last[field], metric);
    return [
      `${label} ${show(last[field]!)}（${day(last.date)}）`,
      percentile && `WHO ${percentile}`,
      previous && `${differenceInCalendarDays(last.date, previous.date)} 日內 ${change! < 0 ? '−' : '+'}${show(Math.abs(change!))}`
    ].filter(Boolean).join('，');
  }));

  const stats = buildDailyStats(state.logs, VISIT_DAYS, now);
  const summary = summarizePeriod(stats);
  if (summary.days) {
    add(`飲食同大小便（近 ${VISIT_DAYS} 日，${summary.days} 日有紀錄，每日平均）`, [
      summary.feeds > 0 && `奶 ${summary.milkMl ? `${summary.milkMl}ml，` : ''}${formatAverage(summary.feeds)} 次${summary.nightFeeds >= 0.1 ? `（凌晨 ${formatAverage(summary.nightFeeds)} 次）` : ''}`,
      summary.solidMeals > 0 && `副食 ${formatAverage(summary.solidMeals)} 次`,
      `濕片 ${formatAverage(summary.wet)} 次，便便 ${formatAverage(summary.dirty)} 次`
    ]);
  }

  const reacted = ALLERGENS.filter(({ id }) => state.allergens[id]?.reaction);
  const fine = ALLERGENS.filter(({ id }) => state.allergens[id] && !state.allergens[id].reaction);
  const untried = ALLERGENS.filter(({ id }) => !state.allergens[id]);
  const mealReactions = getFoodSummary(stats).filter(food => food.reaction);
  add('食物反應', [
    ...reacted.map(({ id, name }) => `${name}：${state.allergens[id].reaction}（${day(state.allergens[id].firstOn)}第一次食）`),
    ...mealReactions.map(food => `食過「${food.name}」嗰餐有反應：${food.reaction}`),
    fine.length > 0 && `致敏食物試過冇事：${fine.map(item => item.name).join('、')}`,
    // Without any entry the list is simply not in use yet.
    fine.length + reacted.length > 0 && untried.length > 0 && `致敏食物未試：${untried.map(item => item.name).join('、')}`
  ]);

  const open = getOpenVaccineGroups(health.vaccines, baby.birthDate, now);
  const late = open.filter(group => group.daysLeft < 0);
  const next = open.find(group => group.daysLeft >= 0);
  add('疫苗', [
    ...late.map(group => `${group.ageMonths} 個月疫苗未剔完成：${group.missing.map(vaccine => vaccine.name).join('；')}`),
    !late.length && '到期嘅疫苗全部已經剔完成',
    next && `下一次：${format(next.dueDate, 'yyyy年M月d日')}起（${next.ageMonths} 個月）`
  ]);

  const age = getCompletedMonths(baby.birthDate, now);
  const month = [...DEVELOPMENT_DATA].reverse().find(item => item.month <= age);
  const done = new Set(state.completedChecklistItems);
  const skills = (month?.abilities || []).filter(item => !item.id.includes('warn'));
  // Nothing ticked means the list isn't being used, not that the baby can do nothing.
  if (month && skills.some(item => done.has(item.id))) {
    const names = (ticked: boolean) => skills.filter(item => done.has(item.id) === ticked).map(item => item.title).join('、');
    add(`發展（${month.title}）`, [names(true) && `識做：${names(true)}`, names(false) && `未剔：${names(false)}`]);
  }
  return sections;
};

export const visitSummaryText = (sections: VisitSection[], now: number): string => [
  `覆診摘要 ${format(now, 'yyyy年M月d日')}`,
  ...sections.map(section => `\n【${section.title}】\n${section.lines.map(line => `• ${line}`).join('\n')}`)
].join('\n');
