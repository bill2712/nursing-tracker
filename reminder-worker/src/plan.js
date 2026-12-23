// Works out when each phone should be reminded. Keep in step with
// getDueReminders in the app's services/care.ts.
export const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const QUIET_FROM = 22;
const QUIET_UNTIL = 7;
const BATH_HOUR = 17;
const EVENT_HOUR = 10;

// Skipped rather than sent when this late, e.g. after an outage.
export const TOO_LATE = 3 * HOUR;

// Phones send their own offset from UTC (minutes east) each time the app opens.
// Looking the zone up here could disagree with the phone: British Columbia
// stopped changing its clocks in 2026 and not every system knows yet.
const localClock = (time, utcOffset) => new Date(time + utcOffset * MINUTE);

// The moment a local calendar day (plus `days`) reaches `hour`.
export const localTime = (time, days, hour, utcOffset) => {
  const local = localClock(time, utcOffset);
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() + days, hour) - utcOffset * MINUTE;
};

// 22:00-07:00 moves to 07:00.
export const afterQuietHours = (time, utcOffset) => {
  const hour = localClock(time, utcOffset).getUTCHours();
  if (hour >= QUIET_FROM) return localTime(time, 1, QUIET_UNTIL, utcOffset);
  if (hour < QUIET_UNTIL) return localTime(time, 0, QUIET_UNTIL, utcOffset);
  return time;
};

const timeText = (time, utcOffset) => localClock(time, utcOffset).toISOString().slice(11, 16);

// Everything one phone should be told about. `mark` identifies the occurrence,
// so each feed leads to one reminder at most.
export const planFor = (facts, device) => {
  const { prefs, utcOffset } = device;
  const items = [];
  const shift = time => (prefs.quietNight ? afterQuietHours(time, utcOffset) : time);

  if (prefs.feeding > 0 && facts.feeding && facts.timer !== 'feeding') {
    items.push({
      key: 'feeding', mark: facts.feeding, at: shift(facts.feeding + prefs.feeding * MINUTE),
      title: '可以餵奶喇', body: `上次餵奶係 ${timeText(facts.feeding, utcOffset)}`
    });
  }
  if (prefs.diaper > 0 && facts.diaper) {
    items.push({
      key: 'diaper', mark: facts.diaper, at: shift(facts.diaper + prefs.diaper * MINUTE),
      title: '睇下使唔使換片', body: `上次換片係 ${timeText(facts.diaper, utcOffset)}`
    });
  }
  if (prefs.bathDays > 0 && facts.bath && facts.timer !== 'sleep') {
    items.push({
      key: 'bath', mark: facts.bath, at: localTime(facts.bath, prefs.bathDays, BATH_HOUR, utcOffset),
      title: '今日記得沖涼', body: `上次沖涼係 ${prefs.bathDays} 日前`
    });
  }
  // Dates such as vaccines, as yyyy-MM-dd.
  facts.events.forEach(event => {
    const day = Date.parse(event.date);
    items.push({ key: `event-${event.id}`, mark: day, at: day + EVENT_HOUR * HOUR - utcOffset * MINUTE, title: event.title, body: event.body, ttl: 24 * 3600 });
  });
  return items.filter(item => device.sent?.[item.key] !== item.mark);
};

const isTime = value => Number.isFinite(value) && value > 0;
const text = (value, max) => String(value ?? '').slice(0, max);
const count = (value, max) => (Number.isFinite(value) && value > 0 ? Math.min(value, max) : 0);

export const cleanFacts = raw => ({
  feeding: isTime(raw?.feeding) ? raw.feeding : 0,
  diaper: isTime(raw?.diaper) ? raw.diaper : 0,
  bath: isTime(raw?.bath) ? raw.bath : 0,
  timer: raw?.timer ? text(raw.timer, 20) : '',
  events: (Array.isArray(raw?.events) ? raw.events : [])
    .filter(event => event && /^\d{4}-\d\d-\d\d$/.test(event.date) && Number.isFinite(Date.parse(event.date)))
    .slice(0, 20)
    .map(event => ({ id: text(event.id, 40), date: event.date, title: text(event.title, 80), body: text(event.body, 200) }))
});

export const cleanPrefs = raw => ({
  feeding: count(raw?.feeding, 24 * 60),
  diaper: count(raw?.diaper, 24 * 60),
  bathDays: Math.round(count(raw?.bathDays, 30)),
  quietNight: raw?.quietNight !== false
});

export const cleanOffset = value => (Number.isFinite(value) && Math.abs(value) <= 14 * 60 ? value : 0);
