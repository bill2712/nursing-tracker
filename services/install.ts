// Whether the app runs from the phone's home screen, and how to put it there.
export const isIos = (): boolean => typeof navigator !== 'undefined' && (
  /iPhone|iPad|iPod/.test(navigator.userAgent)
  // iPads call themselves a Mac, but Macs have no touch screen.
  || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
);

export const isStandalone = (): boolean => typeof window !== 'undefined' && (
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true
);

// Chrome and Edge offer their install window once, early on, so keep it.
let installPrompt: any = null;
const listeners = new Set<() => void>();

export const canPromptInstall = () => installPrompt !== null;
export const subscribeInstall = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const promptInstall = async () => {
  const prompt = installPrompt;
  installPrompt = null;
  listeners.forEach(listener => listener());
  await prompt?.prompt();
};

export const setUpInstall = () => {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
    listeners.forEach(listener => listener());
  });
  window.addEventListener('appinstalled', () => { installPrompt = null; listeners.forEach(listener => listener()); });

  // Only for the published site: during development it would serve old files.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(error => console.warn(error));
  }
};
