export const WATCH_KEY = "smart-chat-watch-time";
export const WATCH_SESSION_PREFIX = "smart-chat-watch-session:";
export const WATCH_HEARTBEAT_MS = 5000;

export type WatchChannel = { durationMs: number; lastWatchedAt: number; accountedUntil: number };
export type WatchHistory = Record<string, WatchChannel>;
export type WatchSession = { channel: string; durationMs: number; lastEnd: number; playing: boolean };
export type WatchInterval = { start: number; end: number };

// Overlapping reports from multiple tabs contribute only once per channel.
export function addWatchIntervals(
  history: WatchHistory, session: WatchSession | undefined, channel: string,
  intervals: WatchInterval[], playing: boolean, now: number
): { history: WatchHistory; session: WatchSession } {
  const previous = Object.hasOwn(history, channel) ? history[channel] :
    { durationMs: 0, lastWatchedAt: 0, accountedUntil: 0 };
  const current = session?.channel === channel ? session :
    { channel, durationMs: 0, lastEnd: 0, playing: false };
  let duration = 0;
  let end = previous.accountedUntil;
  for (const interval of [...intervals].sort((a, b) => a.start - b.start)) {
    if (!Number.isFinite(interval.start) || !Number.isFinite(interval.end)) continue;
    const finish = Math.min(interval.end, now);
    const start = Math.max(interval.start, end, finish - 15000);
    if (finish <= start) continue;
    duration += finish - start;
    end = finish;
  }
  return {
    history: duration ? { ...history, [channel]: {
      durationMs: previous.durationMs + duration, lastWatchedAt: end, accountedUntil: end,
    } } : history,
    session: { ...current, durationMs: current.durationMs + duration,
      lastEnd: playing && !intervals.length ? now :
        intervals.length ? Math.min(now, Math.max(current.lastEnd, ...intervals.map(i => i.end))) : current.lastEnd,
      playing },
  };
}

export function formatWatchTime(ms: number, withSeconds = false): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return withSeconds ? `${pad(hours)}:${pad(minutes)}:${pad(seconds % 60)}` : `${hours}:${pad(minutes)}`;
}
