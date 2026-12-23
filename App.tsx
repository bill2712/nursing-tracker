import React, { Suspense, lazy, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { AppState, LogEntry, ActivityType } from './types';
import Tracker from './components/Tracker';
import { ClockIcon, ListIcon, BarChartIcon, SettingsIcon, HeartIcon, BabyIcon } from './components/Icons';
import { INITIAL_VACCINES, INITIAL_MILESTONES } from './data/healthData';
import { ToastHost } from './components/Toast';
import { MODAL_ROOT_ID } from './components/ModalPortal';
import { watchForFatalSyncErrors } from './services/browser';
import { startUpdateCheck } from './services/updateCheck';
import ErrorBoundary from './components/ErrorBoundary';
import { normalizeTimer } from './services/timer';
import { HealthTab, normalizeReminders, getDueReminders } from './services/care';
import { normalizeAllergens } from './services/allergens';
import { getPushFacts, isPushOn, syncPush } from './services/push';
import { showSystemNotification } from './services/notifications';
import { getTrackerSummary, normalizeLog } from './utils';

const pageLoaders = {
  history: () => import('./components/History'),
  analysis: () => import('./components/Analysis'),
  settings: () => import('./components/Settings'),
  growth: () => import('./components/Growth'),
  health: () => import('./components/Health'),
  checklist: () => import('./components/DevelopmentChecklist')
};

const History = lazy(pageLoaders.history);
const Analysis = lazy(pageLoaders.analysis);
const Settings = lazy(pageLoaders.settings);
const Growth = lazy(pageLoaders.growth);
const Health = lazy(pageLoaders.health);
const DevelopmentChecklist = lazy(pageLoaders.checklist);

// Download the other tabs in the background once the first screen is shown,
// so switching tabs does not flash a loading state.
const preloadPages = () => {
  const run = () => Object.values(pageLoaders).forEach(load => { load().catch(() => {}); });
  const idle = (window as any).requestIdleCallback as ((cb: () => void) => void) | undefined;
  if (idle) idle(run); else window.setTimeout(run, 1200);
};

type View = 'tracker' | 'history' | 'analysis' | 'checklist' | 'settings' | 'health' | 'growth';

import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { collection, onSnapshot, query, orderBy, doc, setDoc, where } from 'firebase/firestore';
import { RECENT_CUTOFF, getOlderState, subscribeOlder, loadOlder, loadAllOlder, mergeLogs, OlderLogsState } from './services/olderLogs';
import { auth, db } from './services/firebase';
import Login from './components/Login';

const ALERT_emails = ["bill27122002@gmail.com", "suet0806@gmail.com"];

const PREFS_KEY = 'nurturetrack-local-prefs';

const loadPrefs = (): any => {
  try { return JSON.parse(window.localStorage.getItem(PREFS_KEY) || '{}') || {}; }
  catch { return {}; }
};

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Initialize with default state
  const [appState, setAppState] = useState<AppState>(() => {
    const prefs = loadPrefs();
    return {
    logs: [], 
    activeTimer: null,
    logsLoaded: false,
    sharedLoaded: false,
    reminders: normalizeReminders(prefs.reminders),
    darkMode: !!prefs.darkMode,
    growth: [],
    babyProfile: {
        name: 'Baby',
        gender: 'boy',
        birthDate: Date.now(),
        weightUnit: 'kg',
        lengthUnit: 'cm'
    },
    health: {
        vaccines: INITIAL_VACCINES.map(v => ({ ...v, completed: false })),
        milestones: INITIAL_MILESTONES.map(m => ({ ...m, completed: false }))
    },
    completedChecklistItems: [],
    allergens: {},
    visitQuestions: '',
    push: null
    };
  });

  // Save purely local settings whenever they change
  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify({
        darkMode: appState.darkMode,
        reminders: appState.reminders
      }));
    } catch {
      // Storage can be full or blocked; the settings then last for this visit.
    }
  }, [appState.darkMode, appState.reminders]);

  const [currentView, setCurrentView] = useState<View>('tracker');

  // Offer a reload when a newer version has been deployed (long-open desktop tabs).
  const [updateReady, setUpdateReady] = useState(false);
  useEffect(() => startUpdateCheck(() => setUpdateReady(true)), []);

  const [online, setOnline] = useState(() => navigator.onLine !== false);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  // Firestore stops a listener for good after an error, which left the screen
  // frozen on old data without saying so. Show it and let the user reconnect.
  const [syncError, setSyncError] = useState(false);
  const [syncAttempt, setSyncAttempt] = useState(0);

  // Firestore can also stop altogether; only a reload helps then.
  const [syncDead, setSyncDead] = useState(false);
  useEffect(() => watchForFatalSyncErrors(() => setSyncDead(true)), []);

  // What shows around the app on a phone: behind the clock and browser bars.
  useEffect(() => {
    document.documentElement.classList.toggle('dark-page', appState.darkMode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', appState.darkMode ? '#0b1020' : '#f8fafc');
  }, [appState.darkMode]);

  // Desktop browsers can show a system notification while this tab is open.
  const latestState = useRef(appState);
  latestState.current = appState;
  useEffect(() => {
    if (!appState.reminders.enabled) return;
    const check = () => {
      const { logs, reminders, activeTimer, push } = latestState.current;
      const now = Date.now();
      const fresh = getDueReminders(getTrackerSummary(logs, now).lastActivities, reminders, now, activeTimer)
        .filter(item => reminders.lastNotified[item.key] !== item.dueAt);
      if (!fresh.length) return;
      if (!isPushOn(push)) fresh.forEach(item => showSystemNotification(item.title, item.detail, item.key));
      setAppState(prev => ({
        ...prev,
        reminders: {
          ...prev.reminders,
          lastNotified: { ...prev.reminders.lastNotified, ...Object.fromEntries(fresh.map(item => [item.key, item.dueAt])) }
        }
      }));
    };
    check();
    const intervalId = window.setInterval(check, 30000);
    return () => window.clearInterval(intervalId);
  }, [appState.reminders.enabled, appState.logsLoaded]);

  // Tell the family's reminder service about new times, so it can also remind
  // phones where the app is closed. Not from this phone's stored copy: that can
  // be hours behind what another phone already reported.
  const [logsSynced, setLogsSynced] = useState(false);
  const { logs, activeTimer, health, babyProfile, reminders, push, sharedLoaded } = appState;
  const pushFacts = useMemo(
    () => (push?.url && logsSynced && sharedLoaded ? getPushFacts({ logs, activeTimer, health, babyProfile }) : null),
    [push, logsSynced, sharedLoaded, logs, activeTimer, health, babyProfile]
  );
  useEffect(() => {
    if (!pushFacts || !push) return;
    const send = () => { syncPush(push, pushFacts, reminders).catch(error => console.warn(error)); };
    const timeoutId = window.setTimeout(send, 1500);
    // Phones are often put away right after saving, before the timeout; and
    // coming back is a good moment to repeat what failed.
    document.addEventListener('visibilitychange', send);
    window.addEventListener('online', send);
    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', send);
      window.removeEventListener('online', send);
    };
  }, [pushFacts, push, reminders]);

  // Recent logs come from the live listener; older ones are loaded on demand.
  const recentLogsRef = useRef<LogEntry[]>([]);
  const [olderState, setOlderState] = useState<OlderLogsState>(getOlderState);
  const publishLogs = useCallback(() => {
    const merged = mergeLogs(recentLogsRef.current, getOlderState().logs);
    setAppState(prev => ({ ...prev, logs: merged }));
  }, []);
  useEffect(() => subscribeOlder(() => { setOlderState(getOlderState()); publishLogs(); }), [publishLogs]);
  const getAllLogs = useCallback(async () => {
    await loadAllOlder();
    return mergeLogs(recentLogsRef.current, getOlderState().logs);
  }, []);

  const [healthTab, setHealthTab] = useState<HealthTab>('growth');
  const [openPlan, setOpenPlan] = useState(false);
  const openCareView = (view: 'health' | 'checklist' | 'one-year' | 'settings', tab?: HealthTab) => {
    setHealthTab(tab || 'growth');
    setOpenPlan(view === 'one-year');
    changeView(view === 'one-year' ? 'checklist' : view);
  };

  const changeView = (view: View) => {
    setCurrentView(view);
    document.querySelector('.app-main')?.scrollTo({ top: 0 });
  };

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Data Sync Listeners (Only when logged in AND permitted)
  useEffect(() => {
    if (!user || !ALERT_emails.includes(user.email || '')) return;

    preloadPages();

    setSyncError(false);
    const onListenError = (error: unknown) => {
      console.error(error);
      setSyncError(true);
    };

    // 1. Listen to Logs (only the recent days; older logs load on demand)
    const q = query(collection(db, 'logs'), where('startTime', '>=', RECENT_CUTOFF), orderBy('startTime', 'desc'));
    let shown = false;
    const unsubLogs = onSnapshot(q, { includeMetadataChanges: true }, (snapshot) => {
      setLogsSynced(!snapshot.metadata.fromCache);
      // An empty answer from this device's own cache only means "nothing stored yet".
      const answered = !snapshot.empty || !snapshot.metadata.fromCache;
      // Only the connection state changed.
      if (shown && !snapshot.docChanges().length) return;
      shown = answered;
      recentLogsRef.current = snapshot.docs
        .map(item => normalizeLog(item.id, item.data()))
        .filter((log): log is LogEntry => log !== null);
      const logs = mergeLogs(recentLogsRef.current, getOlderState().logs);
      setAppState(prev => ({ ...prev, logs, logsLoaded: prev.logsLoaded || answered }));
    }, onListenError);

    // 2. Listen to Active Timer (Global Singleton)
    const unsubTimer = onSnapshot(doc(db, 'system', 'activeTimer'), (docSnap) => {
      setAppState(prev => ({ ...prev, activeTimer: docSnap.exists() ? normalizeTimer(docSnap.data()) : null }));
    }, onListenError);

    // 3. Listen to Shared State (Growth, Health, Checklist)
    const sharedRef = doc(db, 'system', 'sharedState');
    const unsubShared = onSnapshot(sharedRef, (docSnap) => {
      const { fromCache } = docSnap.metadata;
      if (docSnap.exists()) {
        const data = docSnap.data();
        const mergedVaccines = INITIAL_VACCINES.map(v => {
            const saved = data.health?.vaccines?.find((sv: any) => sv.id === v.id);
            const res: any = { ...v, completed: saved?.completed || false };
            if (saved?.date) res.date = saved.date;
            if (saved?.notes) res.notes = saved.notes;
            return res;
        });

        const mergedMilestones = INITIAL_MILESTONES.map(m => {
            const saved = data.health?.milestones?.find((sm: any) => sm.id === m.id);
            const res: any = { ...m, completed: saved?.completed || false };
            if (saved?.date) res.date = saved.date;
            return res;
        });

        setAppState(prev => ({
          ...prev,
          growth: data.growth || prev.growth,
          health: { vaccines: mergedVaccines, milestones: mergedMilestones },
          completedChecklistItems: data.completedChecklistItems || prev.completedChecklistItems,
          babyProfile: { ...prev.babyProfile, ...data.babyProfile },
          allergens: normalizeAllergens(data.allergens),
          visitQuestions: typeof data.visitQuestions === 'string' ? data.visitQuestions : '',
          push: typeof data.push?.url === 'string' && typeof data.push?.key === 'string' ? { url: data.push.url, key: data.push.key } : null,
          sharedLoaded: true
        }));
      } else if (!fromCache) {
        // Only the server can say the document really doesn't exist yet. Going
        // by the local copy could replace the real data with these defaults.
        setDoc(sharedRef, {
          growth: [],
          health: {
            vaccines: INITIAL_VACCINES.map(v => ({ ...v, completed: false })),
            milestones: INITIAL_MILESTONES.map(m => ({ ...m, completed: false }))
          },
          completedChecklistItems: []
        }, { merge: true }).catch(onListenError);
      }
    }, onListenError);

    return () => {
      unsubLogs();
      unsubTimer();
      unsubShared();
    };
  }, [user, syncAttempt]);

  // Handle Logout
  const handleLogout = () => signOut(auth);

  if (loading) return (
    <div className="h-[100dvh] flex flex-col items-center justify-center gap-3 text-sm font-semibold text-slate-400">
      <div className="spinner" aria-hidden="true" />
      載入中…
    </div>
  );
  if (!user) return <Login />;

  // ACCESS CHECK
  if (!ALERT_emails.includes(user.email || '')) {
      return (
          <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 p-6 space-y-6 text-center">
              <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl shadow-xl border border-slate-100 dark:border-slate-800 max-w-sm w-full">
                  <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                      🔒
                  </div>
                  <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100 mb-2">存取被拒 Access Denied</h1>
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                      抱歉，帳號 <strong>{user.email}</strong> 沒有權限查看此資料。
                  </p>
                  <button 
                      onClick={handleLogout}
                      className="w-full py-3 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold rounded-xl hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
                  >
                      登出 (Sign Out)
                  </button>
              </div>
          </div>
      );
  }

  // Render view based on state
  const renderView = () => {
    // Until the data is here these pages would show "no records" and a baby
    // born today, which looks like everything was lost.
    const ready = currentView === 'history' || currentView === 'analysis' ? appState.logsLoaded : appState.sharedLoaded;
    if (currentView !== 'tracker' && !ready) return (
      <div role="status" className="flex min-h-full flex-col items-center justify-center gap-3 p-6 text-sm font-semibold text-slate-500 dark:text-slate-400">
        <div className="spinner" aria-hidden="true" />
        {online ? '載入緊資料…' : '呢部機未有資料，連線後會自動載入'}
      </div>
    );
    switch (currentView) {
      case 'tracker':
        return <Tracker appState={appState} setAppState={setAppState} onNavigate={openCareView} />;
      case 'history':
        return <History logs={appState.logs} setAppState={setAppState} older={olderState} onLoadOlder={loadOlder} getAllLogs={getAllLogs} />;
      case 'analysis':
        return <Analysis appState={appState} older={olderState} onLoadOlder={loadOlder} />;
      case 'growth':
        return <Growth appState={appState} setAppState={setAppState} />;
      case 'settings':
        return <Settings appState={appState} setAppState={setAppState} getAllLogs={getAllLogs} />;
      case 'health':
        return <Health appState={appState} setAppState={setAppState} initialTab={healthTab} older={olderState} onLoadOlder={loadOlder} />;
      case 'checklist':
        return <DevelopmentChecklist appState={appState} startWithPlan={openPlan} />;
      default:
        return <Tracker appState={appState} setAppState={setAppState} onNavigate={openCareView} />;
    }
  };

  return (
    <div className={`app-shell h-[100dvh] w-full flex flex-col mx-auto max-w-lg sm:my-4 sm:h-[calc(100dvh-2rem)] overflow-hidden relative ${appState.darkMode ? 'dark' : ''}`}>
      <div className="app-frame flex flex-col h-full text-slate-900 dark:text-slate-100 transition-colors duration-200">
          {updateReady && (
            <button
              onClick={() => window.location.reload()}
              className="update-banner shrink-0"
            >
              有新版本，撳此重新載入
            </button>
          )}
          {syncDead ? (
            <button onClick={() => window.location.reload()} className="status-banner status-banner--error shrink-0">
              同步停咗，新紀錄未必儲存到。撳此重新載入
            </button>
          ) : syncError ? (
            <button onClick={() => setSyncAttempt(n => n + 1)} className="status-banner status-banner--error shrink-0">
              同步中斷咗，撳此重新連線
            </button>
          ) : !online && (
            <p role="status" className="status-banner shrink-0">離線中：可以照記錄，返上網會自動同步</p>
          )}
          <main className="app-main flex-1 overflow-y-auto no-scrollbar relative">
             <ErrorBoundary resetKey={currentView}>
             <Suspense fallback={<div className="flex min-h-full items-center justify-center p-6"><div className="spinner" aria-label="載入頁面中" /></div>}>
               {renderView()}
             </Suspense>
             </ErrorBoundary>
          </main>

          <nav aria-label="主要導覽" className="bottom-nav flex justify-around items-center px-1 z-10 shrink-0 safe-area-pb transition-colors duration-200">
            <NavButton 
              active={currentView === 'tracker'} 
              onClick={() => changeView('tracker')} 
              icon={<ClockIcon />} 
              label="追蹤" 
            />
            <NavButton 
              active={currentView === 'history'} 
              onClick={() => changeView('history')} 
              icon={<ListIcon />} 
              label="紀錄" 
            />
            <NavButton 
              active={currentView === 'analysis'} 
              onClick={() => changeView('analysis')} 
              icon={<BarChartIcon />} 
              label="分析" 
            />
            <NavButton 
              active={currentView === 'checklist'} 
              onClick={() => openCareView('checklist')} 
              icon={<BabyIcon />} 
              label="發展" 
            />
            <NavButton 
              active={currentView === 'health'} 
              onClick={() => openCareView('health')} 
              icon={<HeartIcon />} 
              label="健康" 
            />
            <NavButton 
              active={currentView === 'settings'} 
              onClick={() => changeView('settings')} 
              icon={<SettingsIcon />} 
              label="設定" 
            />
          </nav>
          <ToastHost />
      </div>
      {/* Modals render here, outside the scrolling area and above the nav bar. */}
      <div id={MODAL_ROOT_ID} className="modal-root" />
    </div>
  );
};

const NavButton = ({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) => (
  <button 
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    aria-label={label}
    className={`nav-button flex flex-col items-center justify-center min-w-0 min-h-16 py-2 space-y-1 rounded-xl ${active ? 'text-pink-600 dark:text-pink-400' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'}`}
  >
    <div className="nav-icon">
      {React.cloneElement(icon as React.ReactElement, { className: "w-6 h-6" })}
    </div>
    <span className="text-[11px] font-semibold truncate">{label}</span>
  </button>
);

export default App;
