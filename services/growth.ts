import { WHO_STANDARDS } from '../components/WHOStandards';
import { BabyProfile } from '../types';
import { calculatePercentile, getWhoDatasetKey, interpolateLms } from '../utils';

export type GrowthMetric = 'weight' | 'length' | 'head';

// "第 55 百分位" on the WHO curve, or null when the age is outside it.
export const getPercentileText = (gender: BabyProfile['gender'], ageMonths: number, value: number | undefined, metric: GrowthMetric): string | null => {
  if (!value) return null;
  const key = getWhoDatasetKey(gender);
  const source = metric === 'weight' ? WHO_STANDARDS.weightForAge[key]
    : metric === 'length' ? WHO_STANDARDS.lengthForAge[key]
    : WHO_STANDARDS.headCircumferenceForAge[key];
  const lms = interpolateLms(source, ageMonths);
  const percentile = lms && calculatePercentile(value, lms.L, lms.M, lms.S);
  if (percentile === null) return null;
  if (percentile < 1) return '低過第 1 百分位';
  if (percentile > 99) return '高過第 99 百分位';
  return `第 ${Math.round(percentile)} 百分位`;
};
