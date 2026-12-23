import { arrayUnion, doc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { AllergenEntry, AppState, GrowthEntry, LogEntry, Milestone, Vaccine } from '../types';
import { normalizeLog } from '../utils';
import { addOlder } from './olderLogs';
import { normalizeAllergens } from './allergens';
import { sharedRef } from './sharedState';

const BATCH_SIZE = 400; // Firestore allows 500 writes per batch

export const buildBackup = (logs: LogEntry[], state: AppState, now: number = Date.now()) => ({
  app: 'nurturetrack',
  version: 2,
  exportedAt: new Date(now).toISOString(),
  babyProfile: state.babyProfile,
  growth: state.growth,
  health: state.health,
  completedChecklistItems: state.completedChecklistItems,
  allergens: state.allergens,
  visitQuestions: state.visitQuestions,
  logs
});

export interface ParsedBackup {
  logs: LogEntry[];
  skipped: number; // entries that could not be read
  growth: GrowthEntry[];
  vaccines: Vaccine[];
  milestones: Milestone[];
  checklist: string[];
  allergens: Record<string, AllergenEntry>;
  visitQuestions: string;
}

const asArray = (value: unknown): any[] => (Array.isArray(value) ? value : []);

// Reads both the full backup and the older format, which was only a list of logs.
export const parseBackup = (text: string): ParsedBackup => {
  const data = JSON.parse(text);
  const rawLogs = Array.isArray(data) ? data : data?.logs;
  if (!Array.isArray(rawLogs)) throw new Error('not a backup');

  const logs = new Map<string, LogEntry>();
  let skipped = 0;
  rawLogs.forEach(raw => {
    const given = raw?.id === undefined || raw?.id === null ? '' : String(raw.id);
    const id = given && !given.includes('/') ? given : `import-${raw?.type}-${raw?.startTime}`;
    const log = normalizeLog(id, raw);
    if (log) logs.set(log.id, log); else skipped++;
  });
  return {
    logs: Array.from(logs.values()),
    skipped,
    growth: asArray(data.growth).filter(g => g && g.id && Number.isFinite(g.date)),
    vaccines: asArray(data.health?.vaccines).filter(v => v?.completed),
    milestones: asArray(data.health?.milestones).filter(m => m?.completed),
    checklist: asArray(data.completedChecklistItems).filter(id => typeof id === 'string'),
    allergens: normalizeAllergens(data.allergens),
    visitQuestions: typeof data.visitQuestions === 'string' ? data.visitQuestions : ''
  };
};

const mergeCompleted = <T extends { id: string; completed: boolean; date?: number }>(current: T[], saved: T[]) => {
  let added = 0;
  const merged = current.map(item => {
    const match = saved.find(other => other.id === item.id);
    if (item.completed || !match) return item;
    added++;
    return { ...item, completed: true, ...(match.date ? { date: match.date } : {}) };
  });
  return { merged, added };
};

export interface RestorePlan {
  logs: LogEntry[];
  growth: GrowthEntry[];
  checklist: string[];
  vaccines: { merged: Vaccine[]; added: number };
  milestones: { merged: Milestone[]; added: number };
  allergens: Record<string, AllergenEntry>;
  visitQuestions: string;
  otherCount: number; // everything except logs
}

// Only adds what is missing. Nothing already stored is changed or removed.
export const planRestore = (backup: ParsedBackup, allLogs: LogEntry[], state: AppState): RestorePlan => {
  const logIds = new Set(allLogs.map(log => String(log.id)));
  const growthIds = new Set(state.growth.map(entry => entry.id));
  const logs = backup.logs.filter(log => !logIds.has(log.id));
  const growth = backup.growth.filter(entry => !growthIds.has(entry.id));
  const checklist = backup.checklist.filter(id => !state.completedChecklistItems.includes(id));
  const vaccines = mergeCompleted(state.health.vaccines, backup.vaccines);
  const milestones = mergeCompleted(state.health.milestones, backup.milestones);
  const allergens = Object.fromEntries(Object.entries(backup.allergens).filter(([id]) => !state.allergens[id]));
  const visitQuestions = state.visitQuestions.trim() ? '' : backup.visitQuestions;
  return {
    logs, growth, checklist, vaccines, milestones, allergens, visitQuestions,
    otherCount: growth.length + checklist.length + vaccines.added + milestones.added + Object.keys(allergens).length + (visitQuestions ? 1 : 0)
  };
};

// Resolves only when the server has everything, so "done" really means saved.
export const applyRestore = async (plan: RestorePlan) => {
  for (let i = 0; i < plan.logs.length; i += BATCH_SIZE) {
    const part = plan.logs.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);
    part.forEach(log => batch.set(doc(db, 'logs', log.id), log));
    await batch.commit();
    addOlder(part);
  }
  if (plan.otherCount > 0) {
    const batch = writeBatch(db);
    batch.set(sharedRef(), {
      ...(plan.growth.length ? { growth: arrayUnion(...plan.growth) } : {}),
      ...(plan.checklist.length ? { completedChecklistItems: arrayUnion(...plan.checklist) } : {}),
      ...(Object.keys(plan.allergens).length ? { allergens: plan.allergens } : {}),
      ...(plan.visitQuestions ? { visitQuestions: plan.visitQuestions } : {}),
      ...(plan.vaccines.added || plan.milestones.added
        ? { health: { vaccines: plan.vaccines.merged, milestones: plan.milestones.merged } }
        : {})
    }, { merge: true });
    await batch.commit();
  }
};
