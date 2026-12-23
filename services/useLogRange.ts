import { useEffect, useState } from 'react';
import { startOfDay, subDays } from 'date-fns';
import { OlderLogsState } from './olderLogs';

// Only the last 10 days are kept live. Fetches the rest of the last `days`
// days once, when a page needs them.
export const useLogRange = (days: number, older: OlderLogsState, onLoadOlder: (untilTs?: number) => Promise<void>) => {
  const [failed, setFailed] = useState(false);
  const rangeStart = startOfDay(subDays(Date.now(), days - 1)).getTime();
  const missing = older.hasMore && rangeStart < older.loadedFrom;
  const load = () => {
    setFailed(false);
    onLoadOlder(rangeStart).catch(error => { console.error(error); setFailed(true); });
  };
  useEffect(() => { if (missing && !older.loading) load(); }, [days, missing]);
  return { missing, failed, load };
};
