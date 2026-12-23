// Sends one Web Push message: encryption from RFC 8291 (aes128gcm) and the
// sender's signature from RFC 8292 (VAPID), using only built-in crypto.
const encoder = new TextEncoder();

export const toBase64Url = bytes => {
  let binary = '';
  new Uint8Array(bytes).forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const fromBase64Url = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0));

const concat = (...parts) => {
  const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;
  parts.forEach(part => { result.set(part, offset); offset += part.length; });
  return result;
};

const hkdf = async (salt, secret, info, length) => {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
};

// `fixed` lets the tests use the salt and key pair from the RFC's example.
export const encrypt = async (payload, subscriptionKeys, fixed = {}) => {
  const receiverPublic = fromBase64Url(subscriptionKeys.p256dh);
  const authSecret = fromBase64Url(subscriptionKeys.auth);
  const salt = fixed.salt || crypto.getRandomValues(new Uint8Array(16));
  const pair = fixed.pair || await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const senderPublic = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));

  const receiverKey = await crypto.subtle.importKey('raw', receiverPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: receiverKey }, pair.privateKey, 256));
  const secret = await hkdf(authSecret, shared, concat(encoder.encode('WebPush: info\0'), receiverPublic, senderPublic), 32);
  const contentKey = await hkdf(salt, secret, encoder.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, secret, encoder.encode('Content-Encoding: nonce\0'), 12);

  const key = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt']);
  const plain = concat(encoder.encode(payload), new Uint8Array([2])); // 2 marks the last record
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, plain));
  const recordSize = new Uint8Array([0, 0, 16, 0]); // 4096
  return concat(salt, recordSize, new Uint8Array([senderPublic.length]), senderPublic, sealed);
};

export const createVapidKeys = async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return {
    publicKey: toBase64Url(await crypto.subtle.exportKey('raw', pair.publicKey)),
    privateJwk: await crypto.subtle.exportKey('jwk', pair.privateKey)
  };
};

export const signVapid = async (vapid, audience, subject, now) => {
  const part = value => toBase64Url(encoder.encode(JSON.stringify(value)));
  // Push services refuse anything longer than 24 hours.
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: audience, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`;
  const key = await crypto.subtle.importKey('jwk', vapid.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encoder.encode(unsigned));
  return `${unsigned}.${toBase64Url(signature)}`;
};

// Only real push services, so nobody can use this to call other sites.
export const isPushEndpoint = value => {
  let url;
  try { url = new URL(value); } catch { return false; }
  return url.protocol === 'https:' && !url.port && !url.username && (
    ['fcm.googleapis.com', 'jmt17.google.com', 'updates.push.services.mozilla.com'].includes(url.hostname)
    || url.hostname.endsWith('.push.apple.com')
    || url.hostname.endsWith('.notify.windows.com')
  );
};

const tokens = new Map(); // Apple asks not to renew these more than once an hour.
const TOKEN_LIFE = 6 * 3600 * 1000;

export const sendPush = async ({ subscription, message, topic, vapid, subject, now = Date.now(), ttl = 2 * 3600 }) => {
  const audience = new URL(subscription.endpoint).origin;
  const cacheKey = `${vapid.publicKey} ${audience}`;
  let token = tokens.get(cacheKey);
  if (!token || now - token.madeAt > TOKEN_LIFE) {
    token = { value: await signVapid(vapid, audience, subject, now), madeAt: now };
    tokens.set(cacheKey, token);
  }
  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${token.value}, k=${vapid.publicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(ttl),
      Urgency: 'high',
      // A newer message replaces an undelivered older one of the same kind.
      ...(topic ? { Topic: topic } : {})
    },
    body: await encrypt(JSON.stringify(message), subscription.keys),
    signal: AbortSignal.timeout(15000)
  });
  await response.body?.cancel();
  return response.status;
};
