// Safari, and every browser on an iPhone or iPad: Apple requires Chrome, Edge
// and Firefox there to use Safari's engine (WebKit) too.
export const isWebKit = (userAgent: string): boolean =>
  /AppleWebKit/.test(userAgent) && !/Chrome\/|Chromium\/|Android/.test(userAgent);

// Errors after which Firestore refuses all further work until the page reloads.
// iPhones cause them now and then by closing the local database of a page that
// was in the background.
const DEAD_FIRESTORE = /Connection to Indexed Database server lost|INTERNAL ASSERTION FAILED|INTERNAL UNHANDLED ERROR|without an in-progress transaction/i;
export const isFatalSyncError = (error: unknown): boolean =>
  DEAD_FIRESTORE.test(String((error as { message?: string } | null)?.message ?? error));

export const watchForFatalSyncErrors = (onFatal: () => void) => {
  const onRejection = (event: PromiseRejectionEvent) => { if (isFatalSyncError(event.reason)) onFatal(); };
  const onError = (event: ErrorEvent) => { if (isFatalSyncError(event.error ?? event.message)) onFatal(); };
  window.addEventListener('unhandledrejection', onRejection);
  window.addEventListener('error', onError);
  return () => {
    window.removeEventListener('unhandledrejection', onRejection);
    window.removeEventListener('error', onError);
  };
};
