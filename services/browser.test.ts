import { describe, expect, it } from 'vitest';
import { isFatalSyncError, isWebKit } from './browser';

describe('isWebKit', () => {
  const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  it.each([
    ['Safari on iPhone', `${ios} Version/26.4 Mobile/15E148 Safari/604.1`, true],
    ['Chrome on iPhone', `${ios} CriOS/141.0.7390.96 Mobile/15E148 Safari/604.1`, true],
    ['iPhone home screen app', `${ios} Mobile/15E148`, true],
    ['Safari on Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.4 Safari/605.1.15', true],
    ['Chrome on Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36', false],
    ['Chrome on Android', 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36', false],
    ['Firefox', 'Mozilla/5.0 (Windows NT 10.0; rv:143.0) Gecko/20100101 Firefox/143.0', false]
  ])('%s', (_, userAgent, expected) => { expect(isWebKit(userAgent)).toBe(expected); });
});

it('recognises errors that stop syncing for good', () => {
  expect(isFatalSyncError(new Error('Connection to Indexed Database server lost. Refresh the page to try again'))).toBe(true);
  expect(isFatalSyncError(new Error('FIRESTORE (12.9.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: b815)'))).toBe(true);
  expect(isFatalSyncError(new Error('Failed to fetch dynamically imported module'))).toBe(false);
  expect(isFatalSyncError(null)).toBe(false);
});
