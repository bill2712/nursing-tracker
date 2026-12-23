import { arrayRemove, arrayUnion, deleteField, doc, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { AllergenEntry, BabyProfile, GrowthEntry, PushServer } from '../types';
import { showToast } from '../components/Toast';

// Growth, vaccines, checklist and profile live in one shared document. Firestore
// updates the screen from its local cache right away and the promises below only
// settle once the server answers, so nothing here should be awaited by the UI.
export const sharedRef = () => doc(db, 'system', 'sharedState');

export const reportSyncError = (error: unknown) => {
  console.error(error);
  showToast({ message: '同步失敗，請檢查網絡後再試', tone: 'error' });
};

export const saveShared = (fields: Record<string, unknown>) => {
  setDoc(sharedRef(), fields, { merge: true }).catch(reportSyncError);
};

export const saveProfile = (profile: Partial<BabyProfile>) => saveShared({ babyProfile: profile });

// Add/remove single items instead of rewriting the whole list, so two phones
// editing at the same time don't wipe each other's changes.
export const addGrowth = (entry: GrowthEntry) => saveShared({ growth: arrayUnion(entry) });

export const removeGrowth = (entry: GrowthEntry) => saveShared({ growth: arrayRemove(entry) });

export const replaceGrowth = (previous: GrowthEntry, next: GrowthEntry) => {
  const batch = writeBatch(db);
  batch.set(sharedRef(), { growth: arrayRemove(previous) }, { merge: true });
  batch.set(sharedRef(), { growth: arrayUnion(next) }, { merge: true });
  batch.commit().catch(reportSyncError);
};

export const setChecklistItem = (id: string, completed: boolean) =>
  saveShared({ completedChecklistItems: completed ? arrayUnion(id) : arrayRemove(id) });

// One allergen at a time, for the same reason. Null = not tried after all.
export const saveAllergens = (entries: Record<string, AllergenEntry | null>) => saveShared({
  allergens: Object.fromEntries(Object.entries(entries).map(([id, entry]) => [
    id, entry ? { firstOn: entry.firstOn, reaction: entry.reaction || deleteField() } : deleteField()
  ]))
});

export const saveVisitQuestions = (text: string) => saveShared({ visitQuestions: text });

export const savePushServer = (server: PushServer) => saveShared({ push: server });

// Lists such as vaccines are saved whole, so refuse until the stored copy is here.
export const requireLoaded = (loaded: boolean): boolean => {
  if (!loaded) showToast({ message: '資料仲載入緊，請等一等再試', tone: 'error' });
  return loaded;
};
