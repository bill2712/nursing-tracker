import { DurableObject } from 'cloudflare:workers';
import { FamilyReminders } from './family.js';

const MAX_BODY = 20000;

export class Family extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.reminders = new FamilyReminders(ctx.storage, env.APP_ORIGIN);
  }
  publicKey() { return this.reminders.publicKey(); }
  handle(path, body) { return this.reminders.handle(path, body); }
  alarm() { return this.reminders.alarm(); }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const headers = {
      'Access-Control-Allow-Origin': env.APP_ORIGIN,
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin'
    };
    const reply = (status, body) => Response.json(body, { status, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

    const path = new URL(request.url).pathname;
    const family = env.FAMILY.get(env.FAMILY.idFromName('family'));
    if (request.method === 'GET' && path === '/key') {
      return reply(200, { service: 'nurturetrack-reminders', publicKey: await family.publicKey() });
    }
    if (request.method === 'GET') return new Response('NurtureTrack 提醒服務運作中。請複製呢個網址，貼去 app 嘅「設定」。', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    if (request.method !== 'POST' || origin !== env.APP_ORIGIN) return reply(403, { error: 'forbidden' });

    let body;
    try {
      const text = await request.text();
      if (text.length > MAX_BODY) return reply(413, { error: 'too large' });
      body = JSON.parse(text);
    } catch { return reply(400, { error: 'bad request' }); }
    if (typeof body?.key !== 'string' || body.key.length < 32 || body.key.length > 200) return reply(400, { error: 'bad key' });

    const result = await family.handle(path, body);
    return reply(result.status, result.body);
  }
};
