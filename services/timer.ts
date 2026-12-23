import { deleteDoc, doc, FieldValue, setDoc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { ActiveTimer } from '../types';
import { reportSyncError } from './sharedState';

const timerRef = () => doc(db, 'system', 'activeTimer');

export const startActiveTimer = (timer: ActiveTimer) => {
  setDoc(timerRef(), timer).catch(reportSyncError);
};

// Changes only the given fields. If the other phone already finished this timer
// the document is gone and the change is dropped, rather than bringing it back.
export const updateActiveTimer = (fields: Record<string, FieldValue | number | string>) => {
  updateDoc(timerRef(), fields).catch(error => {
    if (error?.code !== 'not-found') reportSyncError(error);
  });
};

export const clearActiveTimer = () => {
  deleteDoc(timerRef()).catch(reportSyncError);
};

export const normalizeTimer = (data: any): ActiveTimer | null => {
  if (!data || typeof data.startTime !== 'number' || !Number.isFinite(data.startTime)) return null;
  return { ...data, details: data.details && typeof data.details === 'object' ? data.details : {} };
};
