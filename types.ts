export type ActivityType = 'feeding' | 'sleep' | 'diaper' | 'pumping' | 'solids' | 'colic' | 'clear_snot' | 'clean_mouth';

export type FeedingType = 'nursing' | 'bottle';
export type FeedingSide = 'left' | 'right' | 'both';

export type MeasurementUnit = 'cm' | 'in' | 'kg' | 'lb';

export interface GrowthEntry {
  id: string;
  date: number; // timestamp
  weight?: number; // always stored in kg
  length?: number; // always stored in cm
  headCircumference?: number; // always stored in cm
  notes?: string;
}

export interface BabyProfile {
  name: string;
  gender: 'boy' | 'girl';
  birthDate: number; // timestamp
  weightUnit: 'kg' | 'lb';
  lengthUnit: 'cm' | 'in';
}

export interface LogEntry {
  id: string;
  type: ActivityType;
  startTime: number;
  endTime?: number; // If null, it's a point-in-time event (like diaper) or currently running
  durationSeconds?: number;
  details: {
    feedingType?: FeedingType;
    side?: FeedingSide;
    amountMl?: number;
    diaperState?: 'wet' | 'dirty' | 'mixed' | 'dry';
    urineMl?: number;
    foods?: string[];
    reaction?: string;
    notes?: string;
  };
}

export interface ReminderConfig {
  enabled: boolean; // system notifications; the home screen list always shows
  feeding: number; // minutes since the last feed, 0 disabled
  diaper: number; // minutes since the last change, 0 disabled
  bathDays: number; // days since the last bath, 0 disabled
  quietNight: boolean; // no reminders between 22:00 and 07:00
  lastNotified: Record<string, number>; // due time already shown as a system notification
}

export interface ActiveTimer {
  type: ActivityType;
  startTime: number;
  details: LogEntry['details'];
  pauseStartTime?: number; // If set, the timer is currently paused starting at this timestamp
  snoozeEndTime?: number; // If set, the timer is paused and will auto-resume at this timestamp
  ignoredDurationMs?: number; // Accumulated duration in ms that should be subtracted from total time
  addedDurationMs?: number; // Manually added time in ms
}

export interface Vaccine {
  id: string;
  name: string;
  ageMonths: number; // 0 for birth
  maxAgeMonths?: number; // too old for this dose after this age, so stop reminding
  optional?: boolean; // listed, but never reminded about
  seasonal?: boolean; // yearly flu shot
  completed: boolean;
  date?: number;
  notes?: string;
}

export interface Milestone {
  id: string;
  category: 'motor' | 'language' | 'cognitive' | 'social';
  description: string;
  ageMonths: number;
  completed: boolean;
  date?: number;
}

export interface ChecklistItem {
  id: string; // e.g. "m2-social-1" "m1-care-1"
  category: 'ability' | 'exercise' | 'care';
  title: string;
  description: string;
}

export interface MonthChecklistData {
  month: number;
  title: string; // e.g., "第 2 個月"
  description: string;
  abilities: ChecklistItem[];
  exercises: ChecklistItem[];
  careTasks: ChecklistItem[];
}

// A common allergen the baby has tried.
export interface AllergenEntry {
  firstOn: number; // timestamp
  reaction?: string;
}

// The family's own reminder service (folder reminder-worker). An empty url means
// disconnected; the key is kept so the same service can be connected again.
export interface PushServer {
  url: string;
  key: string;
}

export interface AppState {
  logs: LogEntry[];
  activeTimer: ActiveTimer | null;
  reminders: ReminderConfig;
  darkMode: boolean;
  growth: GrowthEntry[];
  babyProfile: BabyProfile;
  health: {
    vaccines: Vaccine[];
    milestones: Milestone[];
  };
  completedChecklistItems: string[];
  allergens: Record<string, AllergenEntry>;
  visitQuestions: string; // to ask at the next check-up
  push: PushServer | null;
  // False until the first data arrives. Saving lists before then would write
  // the built-in defaults over what is stored.
  logsLoaded: boolean;
  sharedLoaded: boolean;
}

