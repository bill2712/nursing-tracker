import { cleanFacts, cleanPrefs, cleanOffset, planFor, MINUTE, TOO_LATE } from './plan.js';
import { createVapidKeys, isPushEndpoint, sendPush, toBase64Url } from './webpush.js';

const MAX_DEVICES = 10;
const RETRY_AFTER = 5 * MINUTE;
const NO_FACTS = { feeding: 0, diaper: 0, bath: 0, timer: '', events: [] };

const hash = async text => toBase64Url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

// Holds one family's phones and latest times. The alarm goes off exactly when
// the next reminder is due.
export class FamilyReminders {
  constructor(storage, appOrigin) {
    this.storage = storage;
    this.appOrigin = appOrigin;
  }

  async vapid() {
    let vapid = await this.storage.get('vapid');
    if (!vapid) {
      vapid = await createVapidKeys();
      await this.storage.put('vapid', vapid);
    }
    return vapid;
  }

  async publicKey() { return (await this.vapid()).publicKey; }

  async devices() { return (await this.storage.get('devices')) || {}; }

  async handle(path, body, now = Date.now()) {
    // The first family to connect owns this service.
    const keyHash = await hash(body.key);
    const owner = await this.storage.get('owner');
    if (owner && owner !== keyHash) return { status: 403, body: { error: 'other family' } };

    const devices = await this.devices();
    const id = typeof body.id === 'string' ? body.id.slice(0, 60) : '';

    if (path === '/claim') {
      await this.storage.put('owner', keyHash);
      return { status: 200, body: { ok: true } };
    }
    if (!owner) return { status: 403, body: { error: 'not connected' } };

    if (path === '/register') {
      const { endpoint, keys } = body.subscription || {};
      if (!id || !isPushEndpoint(endpoint) || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string') {
        return { status: 400, body: { error: 'bad subscription' } };
      }
      // The same phone after reinstalling has a new id but can keep its address.
      Object.keys(devices).forEach(other => { if (other !== id && devices[other].subscription.endpoint === endpoint) delete devices[other]; });
      if (!devices[id] && Object.keys(devices).length >= MAX_DEVICES) return { status: 409, body: { error: 'too many devices' } };
      devices[id] = {
        subscription: { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } },
        prefs: cleanPrefs(body.prefs), utcOffset: cleanOffset(body.utcOffset), sent: devices[id]?.sent || {}
      };
      if (body.facts) await this.storage.put('facts', cleanFacts(body.facts));
      await this.save(devices, now, id);
      return { status: 200, body: { ok: true } };
    }
    if (path === '/facts') {
      await this.storage.put('facts', cleanFacts(body.facts));
      await this.save(devices, now);
      // Tells a phone that was dropped here to register again.
      return { status: 200, body: { ok: true, known: !!devices[id] } };
    }
    if (path === '/unregister') {
      delete devices[id];
      await this.save(devices, now);
      return { status: 200, body: { ok: true } };
    }
    if (path === '/test') {
      if (!devices[id]) return { status: 404, body: { error: 'unknown device' } };
      const status = await this.push(devices[id], { key: 'test', title: '提醒已經開咗', body: '關咗 app 都會收到通知。' }).catch(() => 0);
      if (status === 404 || status === 410) { delete devices[id]; await this.save(devices, now); }
      return { status: status >= 200 && status < 300 ? 200 : 502, body: { status } };
    }
    return { status: 404, body: { error: 'not found' } };
  }

  // Someone has the app open while saving, so what is already overdue is on
  // their screen. Don't also push it.
  async save(devices, now, onlyId) {
    const facts = (await this.storage.get('facts')) || NO_FACTS;
    for (const [id, device] of Object.entries(devices)) {
      if (onlyId && id !== onlyId) continue;
      planFor(facts, device).filter(item => item.at < now - 2 * MINUTE).forEach(item => { device.sent[item.key] = item.mark; });
    }
    await this.storage.put('devices', devices);
    await this.schedule(facts, devices, now);
  }

  async schedule(facts, devices, now, notBefore = 0) {
    const times = Object.values(devices).flatMap(device => planFor(facts, device).map(item => item.at));
    if (times.length) await this.storage.setAlarm(Math.max(Math.min(...times), now + 1000, notBefore));
    else await this.storage.deleteAlarm();
  }

  async push(device, item) {
    return sendPush({
      subscription: device.subscription,
      message: { title: item.title, body: item.body, tag: item.key },
      ttl: item.ttl,
      topic: (await hash(item.key)).slice(0, 32),
      vapid: await this.vapid(), subject: this.appOrigin
    });
  }

  async alarm(now = Date.now()) {
    const facts = (await this.storage.get('facts')) || NO_FACTS;
    const devices = await this.devices();
    const gone = new Set();
    let failed = false;
    await Promise.all(Object.entries(devices).map(async ([id, device]) => {
      for (const item of planFor(facts, device).filter(due => due.at <= now)) {
        if (item.at > now - TOO_LATE) {
          let status = 0;
          try { status = await this.push(device, item); } catch (error) { console.warn('push failed', String(error)); }
          if (status === 404 || status === 410) { gone.add(id); return; } // app removed or permission taken away
          if (status === 0 || status === 429 || status >= 500) { failed = true; continue; }
          if (status >= 400) console.warn('push refused', status);
        }
        device.sent[item.key] = item.mark;
      }
    }));

    // Phones may have saved something while the messages were going out.
    const latest = await this.devices();
    for (const [id, device] of Object.entries(latest)) {
      const before = devices[id];
      if (gone.has(id) && device.subscription.endpoint === before.subscription.endpoint) delete latest[id];
      else if (before) Object.assign(device.sent, before.sent);
    }
    await this.storage.put('devices', latest);
    await this.schedule((await this.storage.get('facts')) || NO_FACTS, latest, now, failed ? now + RETRY_AFTER : 0);
  }
}
