// System notifications only work in desktop browsers with this tab open. iPhone
// Safari has no Notification at all and Android refuses to create one from a
// page, so on phones the reminders show at the top of the home screen instead.
export const canUseNotifications = (): boolean =>
  typeof window !== 'undefined' && 'Notification' in window && !/Android|iPhone|iPad/i.test(navigator.userAgent);

export const askNotificationPermission = async (): Promise<boolean> => {
  if (!canUseNotifications()) return false;
  try { return (await Notification.requestPermission()) === 'granted'; }
  catch { return false; }
};

export const showSystemNotification = (title: string, body: string, tag: string) => {
  if (!canUseNotifications() || Notification.permission !== 'granted') return;
  try {
    new Notification(title, { body, tag, icon: `${import.meta.env.BASE_URL}favicon.svg` });
  } catch (error) {
    console.warn(error);
  }
};
