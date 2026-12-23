import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import crypto from 'node:crypto';
import { FamilyReminders } from '../reminder-worker/src/family.js';
import { afterQuietHours, cleanFacts, cleanPrefs, planFor } from '../reminder-worker/src/plan.js';
import { createVapidKeys, encrypt, fromBase64Url, isPushEndpoint, signVapid, toBase64Url } from '../reminder-worker/src/webpush.js';
import { getDueReminders, DEFAULT_REMINDERS } from './care';
import { ActivityType, LogEntry } from '../types';

const ZONE = -8 * 60;
const at = (iso: string) => Date.parse(iso);
const NOON = at('2026-12-22T12:00:00-08:00');
const HOUR = 3600 * 1000;
const PREFS = { feeding: 240, diaper: 240, bathDays: 3, quietNight: true };
const facts = (values: object) => cleanFacts({ events: [], ...values });
const device = (values: object = {}) => ({ prefs: cleanPrefs(PREFS), utcOffset: ZONE, sent: {}, ...values });

describe('push message format', () => {
  it('matches the worked example in RFC 8291', async () => {
    const pub = fromBase64Url('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
    const jwk = { kty: 'EC', crv: 'P-256', d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', x: toBase64Url(pub.slice(1, 33)), y: toBase64Url(pub.slice(33)) };
    const algorithm = { name: 'ECDH', namedCurve: 'P-256' };
    const { d, ...open } = jwk;
    const pair = {
      privateKey: await globalThis.crypto.subtle.importKey('jwk', jwk, algorithm, false, ['deriveBits']),
      publicKey: await globalThis.crypto.subtle.importKey('jwk', open, algorithm, true, [])
    };
    const body = await encrypt('When I grow up, I want to be a watermelon', {
      p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg'
    }, { salt: fromBase64Url('DGv6ra1nlYgDCS1FRnbzlw'), pair });
    expect(toBase64Url(body)).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  });

  it('signs for one push service, for under a day', async () => {
    const vapid = await createVapidKeys();
    const [head, claims, signature] = (await signVapid(vapid, 'https://web.push.apple.com', 'https://bill2712.github.io', NOON)).split('.');
    const { aud, sub, exp } = JSON.parse(Buffer.from(claims, 'base64url').toString());
    expect({ aud, sub }).toEqual({ aud: 'https://web.push.apple.com', sub: 'https://bill2712.github.io' });
    expect(exp * 1000 - NOON).toBeLessThan(24 * HOUR);
    const { d, ...open } = vapid.privateJwk as any;
    const key = crypto.createPublicKey({ key: { kty: open.kty, crv: open.crv, x: open.x, y: open.y }, format: 'jwk' });
    expect(crypto.verify('sha256', Buffer.from(`${head}.${claims}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url'))).toBe(true);
  });

  it('only sends to real push services', () => {
    expect(['https://web.push.apple.com/abc', 'https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x'].every(isPushEndpoint)).toBe(true);
    expect(['http://web.push.apple.com/a', 'https://evil.com/', 'https://fcm.googleapis.com.evil.com/', 'https://xpush.apple.com/', 'https://a@fcm.googleapis.com/', 'https://fcm.googleapis.com:444/', 'x', undefined].some(isPushEndpoint)).toBe(false);
  });
});

describe('when a phone is reminded', () => {
  it('agrees with the reminders on the home screen', () => {
    const log = (type: ActivityType, startTime: number): LogEntry => ({ id: type, type, startTime, details: {} });
    for (let hour = 0; hour < 24; hour++) {
      const since = NOON + hour * HOUR;
      const item = planFor(facts({ feeding: since }), device())[0];
      const shown = (now: number) => getDueReminders({ feeding: log('feeding', since) }, { ...DEFAULT_REMINDERS, quietNight: false }, now).length > 0;
      expect(shown(item.at)).toBe(true);
      if (item.at === since + 4 * HOUR) expect(shown(item.at - 60000)).toBe(false);
    }
  });

  it('waits until 7am after a night due time', () => {
    expect(afterQuietHours(at('2026-12-22T22:00:00-08:00'), ZONE)).toBe(at('2026-12-23T07:00:00-08:00'));
    expect(afterQuietHours(at('2026-12-23T03:10:00-08:00'), ZONE)).toBe(at('2026-12-23T07:00:00-08:00'));
    expect(afterQuietHours(at('2026-12-23T07:00:00-08:00'), ZONE)).toBe(at('2026-12-23T07:00:00-08:00'));
    expect(afterQuietHours(at('2026-12-22T23:30:00+08:00'), 8 * 60)).toBe(at('2026-12-23T07:00:00+08:00'));
  });

  it('puts baths at 5pm and vaccine dates at 10am', () => {
    const plan = planFor(facts({ bath: at('2026-12-20T19:30:00-08:00'), events: [{ id: 'v12', date: '2027-02-20', title: 't', body: 'b' }] }), device());
    expect(plan.map(item => [item.key, item.at])).toEqual([
      ['bath', at('2026-12-23T17:00:00-08:00')], ['event-v12', at('2027-02-20T10:00:00-08:00')]
    ]);
  });

  it('leaves out what is switched off or running, and survives odd input', () => {
    expect(planFor(facts({ feeding: NOON, diaper: NOON }), device({ prefs: cleanPrefs({ ...PREFS, feeding: 0 }) })).map(i => i.key)).toEqual(['diaper']);
    expect(planFor(facts({ feeding: NOON, timer: 'feeding' }), device())).toEqual([]);
    expect(cleanFacts(null)).toEqual({ feeding: 0, diaper: 0, bath: 0, timer: '', events: [] });
    expect(cleanFacts({ feeding: 'x', events: [null, { date: '2026-13-45' }, { date: 'soon' }] })).toMatchObject({ feeding: 0, events: [] });
  });
});

describe('reminder service', () => {
  const store = new Map<string, unknown>();
  let alarmAt: number | null = null;
  let sent: { url: string; body: Uint8Array; headers: Record<string, string> }[] = [];
  let answer: (url: string) => number = () => 201;
  let service: FamilyReminders;
  const KEY = 'k'.repeat(43);
  const receiver = crypto.createECDH('prime256v1');
  receiver.generateKeys();
  const auth = crypto.randomBytes(16);
  const subscription = (name: string) => ({
    endpoint: `https://web.push.apple.com/${name}`, keys: { p256dh: receiver.getPublicKey('base64url'), auth: auth.toString('base64url') }
  });
  const call = (path: string, body: object, now = NOON) => service.handle(path, { key: KEY, ...body }, now);
  const register = (id: string, body: object = {}, now = NOON) =>
    call('/register', { id, subscription: subscription(id), prefs: PREFS, utcOffset: ZONE, ...body }, now);
  const read = (body: Uint8Array) => {
    const salt = body.slice(0, 16);
    const sender = body.slice(21, 86);
    const shared = receiver.computeSecret(sender);
    const info = Buffer.concat([Buffer.from('WebPush: info\0'), receiver.getPublicKey(), sender]);
    const secret = Buffer.from(crypto.hkdfSync('sha256', shared, auth, info, 32));
    const key = Buffer.from(crypto.hkdfSync('sha256', secret, salt, 'Content-Encoding: aes128gcm\0', 16));
    const nonce = Buffer.from(crypto.hkdfSync('sha256', secret, salt, 'Content-Encoding: nonce\0', 12));
    const sealed = body.slice(86);
    const decipher = crypto.createDecipheriv('aes-128-gcm', key, nonce);
    decipher.setAuthTag(sealed.slice(-16));
    const plain = Buffer.concat([decipher.update(sealed.slice(0, -16)), decipher.final()]);
    return JSON.parse(plain.subarray(0, -1).toString());
  };

  beforeEach(async () => {
    store.clear(); alarmAt = null; sent = []; answer = () => 201;
    service = new FamilyReminders({
      get: async (key: string) => structuredClone(store.get(key)),
      put: async (key: string, value: unknown) => { store.set(key, structuredClone(value)); },
      setAlarm: async (time: number) => { alarmAt = time; },
      deleteAlarm: async () => { alarmAt = null; }
    }, 'https://bill2712.github.io');
    vi.stubGlobal('fetch', async (url: string, init: any) => {
      sent.push({ url, body: init.body, headers: init.headers });
      return new Response(null, { status: answer(url) });
    });
    await call('/claim', {});
  });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('reminds every phone once per feed, with readable text', async () => {
    await register('mum'); await register('dad', { prefs: { ...PREFS, feeding: 180 } });
    await call('/facts', { id: 'mum', facts: { feeding: NOON } });
    expect(alarmAt).toBe(NOON + 3 * HOUR);
    await service.alarm(NOON + 3 * HOUR);
    expect(sent.map(item => item.url)).toEqual(['https://web.push.apple.com/dad']);
    expect(read(sent[0].body)).toEqual({ title: '可以餵奶喇', body: '上次餵奶係 12:00', tag: 'feeding' });
    expect(sent[0].headers.Topic).toMatch(/^[\w-]{32}$/);
    expect(alarmAt).toBe(NOON + 4 * HOUR);
    await service.alarm(NOON + 4 * HOUR);
    expect(sent).toHaveLength(2);
    expect(alarmAt).toBeNull();
  });

  it('moves the reminder when a new feed is logged, and drops it when the log is deleted', async () => {
    await register('mum', { facts: { feeding: NOON } });
    await call('/facts', { facts: { feeding: NOON + HOUR } }, NOON + HOUR);
    expect(alarmAt).toBe(NOON + 5 * HOUR);
    await call('/facts', { facts: {} }, NOON + HOUR);
    expect(alarmAt).toBeNull();
  });

  it('does not push what the open app is already showing', async () => {
    await register('mum', { facts: { feeding: NOON - 6 * HOUR } });
    expect(alarmAt).toBeNull();
  });

  it('forgets phones that removed the app, but tries again after a failure', async () => {
    await register('gone', { facts: { feeding: NOON } }); await register('mum');
    answer = url => (url.endsWith('gone') ? 410 : 503);
    await service.alarm(NOON + 4 * HOUR);
    expect(alarmAt).toBe(NOON + 4 * HOUR + 5 * 60000);
    expect(await call('/facts', { id: 'gone', facts: { feeding: NOON } })).toMatchObject({ body: { known: false } });
    answer = () => 201; sent = [];
    await service.alarm(NOON + 4 * HOUR + 5 * 60000);
    expect(sent.map(item => item.url)).toEqual(['https://web.push.apple.com/mum']);
  });

  it('keeps a phone that joins while messages are going out', async () => {
    await register('mum', { facts: { feeding: NOON } });
    let joined: Promise<unknown> | null = null;
    answer = () => { joined = register('dad', {}, NOON + 4 * HOUR); return 201; };
    await service.alarm(NOON + 4 * HOUR);
    await joined;
    expect(Object.keys(await service.devices()).sort()).toEqual(['dad', 'mum']);
  });

  it('belongs to the first family and rejects bad addresses', async () => {
    expect((await service.handle('/claim', { key: 'x'.repeat(43) })).status).toBe(403);
    expect((await service.handle('/facts', { key: 'x'.repeat(43), facts: {} })).status).toBe(403);
    expect((await register('bad', { subscription: { ...subscription('a'), endpoint: 'https://example.com/' } })).status).toBe(400);
  });

  it('sends a test message and stops after unregistering', async () => {
    await register('mum', { facts: { feeding: NOON } });
    expect((await call('/test', { id: 'mum' })).status).toBe(200);
    expect(read(sent[0].body).tag).toBe('test');
    await call('/unregister', { id: 'mum' });
    expect(alarmAt).toBeNull();
    expect((await call('/test', { id: 'mum' })).status).toBe(404);
  });
});
