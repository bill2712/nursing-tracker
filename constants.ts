import { ActivityType } from './types';

export const GEMINI_MODEL = 'gemini-3-flash-preview';

// 'sleep' is stored in old data but means "bath" (沖涼) throughout the app.
export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  feeding: '餵奶', sleep: '沖涼', diaper: '換片', pumping: '擠奶', solids: '副食品',
  colic: 'Colic', clear_snot: '清鼻涕', clean_mouth: '清潔口腔'
};
