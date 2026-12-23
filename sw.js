// Shows reminders sent while the app is closed, and keeps a copy of the app's
// files so it opens without a connection. The baby's records are not here;
// Firestore keeps its own copy.
const CACHE = 'nurturetrack-v1';
const HOME = self.registration.scope;
const MAX_FILES = 80;
const SLOW_MS = 4000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith('nurturetrack-') && name !== CACHE).map(name => caches.delete(name)));
  await self.clients.claim();
})()));

const keep = async (key, response) => {
  if (!response.ok) return;
  const cache = await caches.open(CACHE);
  await cache.put(key, response);
  const files = await cache.keys();
  // Oldest first; files of earlier versions pile up otherwise.
  await Promise.all(files.filter(file => file.url !== HOME).slice(0, Math.max(0, files.length - MAX_FILES)).map(file => cache.delete(file)));
};

// The page itself: the network first, so updates arrive. The stored copy is
// only for when there is no connection or it takes too long.
const openPage = async event => {
  const stored = await caches.match(HOME);
  const fresh = fetch(event.request);
  // Also stored when it arrives too late for this visit.
  event.waitUntil(fresh.then(response => keep(HOME, response.clone())).catch(() => {}));
  if (!stored) return fresh;
  const slow = new Promise(resolve => setTimeout(resolve, SLOW_MS, stored));
  return Promise.race([fresh.then(response => (response.ok ? response : stored)).catch(() => stored), slow]);
};

// Built files have their version in the name, so a stored copy is never old.
const openFile = async event => {
  const stored = await caches.match(event.request);
  if (stored) return stored;
  const response = await fetch(event.request);
  event.waitUntil(keep(event.request, response.clone()));
  return response;
};

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(HOME)) return;
  if (request.mode === 'navigate') event.respondWith(openPage(event));
  else if (request.url.startsWith(`${HOME}assets/`)) event.respondWith(openFile(event));
});

self.addEventListener('push', event => {
  let message = {};
  try { message = event.data.json(); } catch { /* still has to show something */ }
  event.waitUntil(self.registration.showNotification(message.title || 'NurtureTrack 提醒', {
    body: message.body || '',
    tag: message.tag || 'reminder',
    renotify: true,
    icon: `${HOME}icon-192.png`,
    badge: `${HOME}badge-96.png`
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = pages.find(page => page.url.startsWith(HOME));
    if (open) return open.focus();
    return self.clients.openWindow(HOME);
  })());
});
