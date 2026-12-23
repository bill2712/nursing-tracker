import { AppState, PushServer, ReminderConfig } from '../types';
import { getOpenVaccineGroups } from './care';
import { getTrackerSummary } from '../utils';
import { isIos, isStandalone } from './install';
import { addDays, format } from 'date-fns';

// Reminders while the app is closed. A small service in the family's own
// Cloudflare account (folder reminder-worker) sends them. Phones tell it the
// latest times; it never sees the rest of the records.
const STORE_KEY = 'nurturetrack-push';

interface LocalPush { id: string; on: boolean }

const randomKey = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const loadLocal = (): LocalPush => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORE_KEY) || 'null');
    if (typeof saved?.id === 'string') return { id: saved.id, on: !!saved.on };
  } catch { /* start again below */ }
  return { id: randomKey().slice(0, 24), on: false };
};

let local: LocalPush | null = null;
const getLocal = () => (local ??= loadLocal());
const setLocal = (on: boolean) => {
  local = { ...getLocal(), on };
  try { window.localStorage.setItem(STORE_KEY, JSON.stringify(local)); } catch { /* lasts for this visit */ }
};

// The permission can be taken away in the phone's settings at any time, and the
// service can be disconnected on another phone.
export const isPushOn = (server: PushServer | null) => !!server?.url && getLocal().on
  && 'Notification' in window && Notification.permission === 'granted';

// Looked up once per visit. Leaving the app right after saving gives only a
// moment to send the new time.
let currentSubscription: { url: string; value: PushSubscriptionJSON } | null = null;

export type PushSupport = 'ok' | 'install-first' | 'unsupported';
export const getPushSupport = (): PushSupport => {
  if (typeof window === 'undefined') return 'unsupported';
  // iPhones only allow notifications for apps on the home screen.
  if (isIos() && !isStandalone()) return 'install-first';
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window ? 'ok' : 'unsupported';
};

export class PushError extends Error {}

// "name.workers.dev/" -> "https://name.workers.dev"
export const parseServerUrl = (text: string): string | null => {
  const trimmed = text.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !local) || (!local && !url.hostname.includes('.'))) return null;
    return url.origin;
  } catch { return null; }
};

const post = async (server: PushServer, path: string, body: object) => {
  const response = await fetch(`${server.url}${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
    body: JSON.stringify({ key: server.key, id: getLocal().id, ...body })
  });
  return { status: response.status, data: await response.json().catch(() => ({})) as any };
};

const getServerKey = async (url: string): Promise<string> => {
  const data = await fetch(`${url}/key`, { cache: 'no-store' }).then(response => response.json()).catch(() => null);
  if (data?.service !== 'nurturetrack-reminders' || typeof data.publicKey !== 'string') {
    throw new PushError('連唔到呢個網址。請檢查有冇複製齊，或者等一分鐘再試。');
  }
  return data.publicKey;
};

// Checks the address and makes this family its owner.
export const connectServer = async (text: string, previousKey?: string): Promise<PushServer> => {
  const url = parseServerUrl(text);
  if (!url) throw new PushError('網址唔啱，應該好似 https://….workers.dev');
  await getServerKey(url);
  const server = { url, key: previousKey || randomKey() };
  const { status } = await post(server, '/claim', {}).catch(() => ({ status: 0 }));
  if (status === 403) throw new PushError('呢個服務已經屬於另一組資料。請喺 Cloudflare 刪除佢，再部署一次。');
  if (status !== 200) throw new PushError('連接唔到，請再試一次。');
  return server;
};

const decodeKey = (text: string) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));

const subscribe = async (server: PushServer): Promise<PushSubscription> => {
  const worker = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL);
  if (!worker) throw new PushError('App 未準備好，請重新載入再試。');
  await navigator.serviceWorker.ready;
  const publicKey = decodeKey(await getServerKey(server.url));
  const current = await worker.pushManager.getSubscription();
  if (current) {
    const used = current.options.applicationServerKey;
    if (used && new Uint8Array(used).join() === publicKey.join()) return current;
    await current.unsubscribe(); // made for an earlier service
  }
  return worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
};

const deviceDetails = (reminders: ReminderConfig) => ({
  prefs: {
    feeding: reminders.feeding, diaper: reminders.diaper, bathDays: reminders.bathDays, quietNight: reminders.quietNight
  },
  utcOffset: -new Date().getTimezoneOffset()
});

export const enablePush = async (server: PushServer, state: AppState) => {
  // Has to come first: iPhones only ask right after the tap.
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new PushError('未允許通知。請去手機設定 → 通知，揀呢個 app 開返。');
  }
  const subscription = (await subscribe(server)).toJSON();
  const { status, data } = await post(server, '/register', {
    subscription, ...deviceDetails(state.reminders), facts: getPushFacts(state)
  });
  if (status !== 200) throw new PushError(data.error === 'too many devices' ? '已經有 10 部裝置，請喺唔用嘅裝置熄咗先。' : '登記唔到，請再試一次。');
  currentSubscription = { url: server.url, value: subscription };
  setLocal(true);
};

export const disablePush = async (server: PushServer | null) => {
  setLocal(false);
  currentSubscription = null;
  if (server?.url) await post(server, '/unregister', {}).catch(() => {});
  const worker = await navigator.serviceWorker?.getRegistration(import.meta.env.BASE_URL);
  await (await worker?.pushManager.getSubscription())?.unsubscribe();
};

export const testPush = async (server: PushServer) => {
  const { status } = await post(server, '/test', {}).catch(() => ({ status: 0 }));
  if (status !== 200) throw new PushError('傳唔到測試通知。請熄咗再開過，再試一次。');
};

export interface PushFacts {
  feeding: number; diaper: number; bath: number; timer: string;
  events: { id: string; date: string; title: string; body: string }[];
}

export const getPushFacts = (
  state: Pick<AppState, 'logs' | 'activeTimer' | 'health' | 'babyProfile'>, now: number = Date.now()
): PushFacts => {
  const last = getTrackerSummary(state.logs, now).lastActivities;
  const next = getOpenVaccineGroups(state.health.vaccines, state.babyProfile.birthDate, now).filter(group => group.daysLeft > 0).slice(0, 2);
  return {
    feeding: last.feeding ? last.feeding.endTime || last.feeding.startTime : 0,
    diaper: last.diaper?.startTime || 0,
    bath: last.sleep?.startTime || 0,
    timer: state.activeTimer?.type || '',
    events: next.flatMap(({ ageMonths, dueDate, missing }) => [
      { days: 14, title: `${ageMonths} 個月疫苗：仲有兩星期`, body: `${format(dueDate, 'M月d日')}起可以打，共 ${missing.length} 項，記得約時間。` },
      { days: 1, title: `${ageMonths} 個月疫苗：聽日可以打`, body: '以診所約咗嘅時間為準。' }
    ].map(({ days, title, body }) => ({ id: `vaccine-${ageMonths}-${days}`, date: format(addDays(dueDate, -days), 'yyyy-MM-dd'), title, body })))
  };
};

let lastSent = '';

// Every phone reports new times, also those without notifications themselves,
// so a feed logged on one phone moves the reminder on the other.
export const syncPush = async (server: PushServer, facts: PushFacts, reminders: ReminderConfig) => {
  const on = isPushOn(server);
  const details = deviceDetails(reminders);
  const content = JSON.stringify([server, facts, on && details]);
  if (content === lastSent) return;

  let result: { status: number };
  if (on) {
    // Browsers replace the address now and then; registering again keeps up.
    if (currentSubscription?.url !== server.url) {
      currentSubscription = { url: server.url, value: (await subscribe(server)).toJSON() };
    }
    result = await post(server, '/register', { subscription: currentSubscription.value, ...details, facts });
  } else {
    result = await post(server, '/facts', { facts });
  }
  if (result.status === 200) lastSent = content;
};
