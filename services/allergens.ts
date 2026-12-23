import { differenceInCalendarDays } from 'date-fns';
import { AllergenEntry, LogEntry } from '../types';
import { getReaction } from './stats';

// HealthLink BC, "Reducing risk of food allergy in your baby" and file 69c:
// peanut, egg and the rest from about 6 months, one at a time, then several
// times a week. Saved entries are matched by id, so never change one.
export interface Allergen {
  id: string;
  name: string;
  icon: string;
  idea: string; // a safe way to serve it
  match: RegExp;
  ignore?: RegExp; // food names that only look like a match
}

export const ALLERGENS: Allergen[] = [
  { id: 'peanut', name: '花生', icon: '🥜', idea: '幼滑花生醬開稀，拌入米糊；唔好俾原粒', match: /花生|\bpeanut/i },
  { id: 'egg', name: '蛋', icon: '🥚', idea: '全熟，例如烚蛋壓碎', match: /蛋|\beggs?\b/i, ignore: /蛋白質|雞蛋果/g },
  { id: 'milk', name: '奶類製品', icon: '🧀', idea: '原味乳酪、芝士碎', match: /奶|芝士|乳酪|酪|優格|忌廉|牛油|\bmilk|cheese|yogh?urt/i, ignore: /牛油果|酪梨|(椰|豆|杏仁|燕麥|米|人|母)奶|人乳|母乳|奶醬/g },
  { id: 'wheat', name: '小麥', icon: '🍞', idea: '軟意粉、多士條', match: /麵|面包|小麥|全麥|麥包|多士|意粉|通粉|饅頭|烏冬|蛋糕|\bwheat|\bbread|\bpasta|\btoast/i, ignore: /麵豉|蕎麥麵|米麵/g },
  { id: 'soy', name: '大豆', icon: '🫘', idea: '軟豆腐', match: /豆腐|黃豆|大豆|豆漿|豆奶|枝豆|腐皮|腐竹|麵豉|味噌|納豆|\btofu|\bsoy/i },
  { id: 'sesame', name: '芝麻', icon: '🥣', idea: '芝麻醬開稀，拌入米糊或乳酪', match: /芝麻|麻醬|\bsesame|\btahini/i },
  { id: 'nuts', name: '果仁（杏仁、腰果、合桃）', icon: '🌰', idea: '幼滑果仁醬開稀；唔好俾原粒', match: /果仁|杏仁|腰果|合桃|核桃|榛子|開心果|\balmond|\bcashew|\bwalnut/i },
  { id: 'fish', name: '魚', icon: '🐟', idea: '煮熟、挑清骨，壓碎', match: /魚|三文|吞拿|鱈|鯛|\bfish|\bsalmon|\btuna|\bcod\b/i, ignore: /(魷|墨|章|鮑)魚|魚肝油/g },
  { id: 'shellfish', name: '蝦、蟹、貝類', icon: '🦐', idea: '煮熟、剁碎', match: /蝦|蟹|蜆|蠔|帶子|扇貝|元貝|瑤柱|青口|(魷|墨|章|鮑)魚|\bshrimp|\bprawn|\bcrab/i }
];

const matches = (allergen: Allergen, food: string) =>
  allergen.match.test(allergen.ignore ? food.replace(allergen.ignore, ' ') : food);

export const getAllergensIn = (foods: string[] | undefined): string[] =>
  ALLERGENS.filter(allergen => foods?.some(food => matches(allergen, food))).map(allergen => allergen.id);

export interface AllergenLogs { firstAt: number; lastAt: number; reaction?: string }

// When each allergen shows up in the loaded logs.
export const findAllergensInLogs = (logs: LogEntry[], now: number): Record<string, AllergenLogs> => {
  const found: Record<string, AllergenLogs> = {};
  logs.forEach(log => {
    if (log.type !== 'solids' || log.startTime > now) return;
    getAllergensIn(log.details.foods).forEach(id => {
      const entry = found[id] ??= { firstAt: log.startTime, lastAt: log.startTime };
      entry.firstAt = Math.min(entry.firstAt, log.startTime);
      entry.lastAt = Math.max(entry.lastAt, log.startTime);
      if (getReaction(log)) entry.reaction = getReaction(log);
    });
  });
  return found;
};

export const normalizeAllergens = (raw: any): Record<string, AllergenEntry> => {
  const result: Record<string, AllergenEntry> = {};
  ALLERGENS.forEach(({ id }) => {
    const entry = raw?.[id];
    if (typeof entry?.firstOn !== 'number' || !Number.isFinite(entry.firstOn)) return;
    result[id] = { firstOn: entry.firstOn, ...(typeof entry.reaction === 'string' && entry.reaction ? { reaction: entry.reaction } : {}) };
  });
  return result;
};

export const KEEP_OFFERING_DAYS = 7;
const MIN_NAMED_MEALS = 5;

// Tried without trouble but not eaten lately. Says nothing for families who
// don't write down what was eaten, since every food would look forgotten.
export const getForgottenAllergens = (entries: Record<string, AllergenEntry>, logs: LogEntry[], now: number): Allergen[] => {
  const since = (time: number) => differenceInCalendarDays(now, time);
  const named = logs.filter(log => log.type === 'solids' && log.details.foods?.length && log.startTime <= now && since(log.startTime) < KEEP_OFFERING_DAYS);
  if (named.length < MIN_NAMED_MEALS) return [];
  const eaten = new Set(named.flatMap(log => getAllergensIn(log.details.foods)));
  return ALLERGENS.filter(({ id }) => {
    const entry = entries[id];
    return entry && !entry.reaction && since(entry.firstOn) >= KEEP_OFFERING_DAYS && !eaten.has(id);
  });
};
