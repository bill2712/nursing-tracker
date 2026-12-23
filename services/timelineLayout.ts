import { LogEntry } from '../types';
import { isPointEvent } from '../utils';

export const MIN_BLOCK_MINUTES = 26; // shortest block that still fits a line of text

export interface TimelineBlock { log: LogEntry; start: number; length: number; lane: number; lanes: number }

// Places a day's logs side by side when they would cover each other.
export const layoutTimeline = (logs: LogEntry[], dayStart: number): TimelineBlock[] => {
  const blocks = logs.map(log => {
    const date = new Date(log.startTime);
    const start = log.startTime < dayStart ? 0 : date.getHours() * 60 + date.getMinutes();
    const minutes = isPointEvent(log.type) ? 0 : (log.durationSeconds || 0) / 60;
    // Keep the last entries of the day inside the grid.
    const length = Math.min(Math.max(minutes, MIN_BLOCK_MINUTES), 1440);
    return { log, start: Math.min(start, 1440 - Math.min(length, MIN_BLOCK_MINUTES)), length, lane: 0, lanes: 1 };
  }).sort((a, b) => a.start - b.start || b.length - a.length);

  let group: TimelineBlock[] = [];
  let laneEnds: number[] = [];
  const closeGroup = () => {
    group.forEach(block => { block.lanes = laneEnds.length; });
    group = [];
    laneEnds = [];
  };
  for (const block of blocks) {
    block.length = Math.min(block.length, 1440 - block.start);
    if (group.length && block.start >= Math.max(...laneEnds)) closeGroup();
    let lane = laneEnds.findIndex(end => end <= block.start);
    if (lane === -1) { lane = laneEnds.length; laneEnds.push(0); }
    laneEnds[lane] = block.start + block.length;
    block.lane = lane;
    group.push(block);
  }
  closeGroup();
  return blocks;
};
