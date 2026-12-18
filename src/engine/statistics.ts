export const STATS_KEY = "smart-chat-statistics";
export const STREAM_STATS_PREFIX = "smart-chat-stream-statistics:";

export type Counters = {
  messages: number;
  questions: number;
  reactions: number;
  reactionMoments: number;
  important: number;
  hidden: number;
  hiddenSpam: number;
  hiddenContent: number;
  hiddenBlacklist: number;
  hiddenBots: number;
};

export type StatEvent = {
  time: number;
  question: boolean;
  reaction: boolean;
  important: boolean;
  hidden: boolean;
  spam: boolean;
  content: boolean;
  blacklist: boolean;
  bot?: boolean;
};

export type StreamStatistics = {
  channel: string;
  startedAt: number;
  counters: Counters;
  recentReactions: number[];
  lastMomentAt: number | null;
};

export function emptyCounters(): Counters {
  return { messages: 0, questions: 0, reactions: 0, reactionMoments: 0,
    important: 0, hidden: 0, hiddenSpam: 0, hiddenContent: 0, hiddenBlacklist: 0, hiddenBots: 0 };
}

export function newStream(channel: string, time: number): StreamStatistics {
  return { channel, startedAt: time, counters: emptyCounters(), recentReactions: [], lastMomentAt: null };
}

// A moment is a burst of at least three reaction messages in ten seconds.
// Count at most one moment per thirty seconds.
export function addEvents(stream: StreamStatistics, events: StatEvent[]): StreamStatistics {
  const next = { ...stream, counters: { ...stream.counters }, recentReactions: [...stream.recentReactions] };
  const c = next.counters;
  for (const event of events) {
    c.messages++;
    if (event.question) c.questions++;
    if (event.important) c.important++;
    if (event.hidden) c.hidden++;
    if (event.spam) c.hiddenSpam++;
    if (event.content) c.hiddenContent++;
    if (event.blacklist) c.hiddenBlacklist++;
    if (event.bot) c.hiddenBots = (c.hiddenBots ?? 0) + 1;
    if (event.reaction) {
      c.reactions++;
      next.recentReactions = next.recentReactions.filter((time) => event.time - time < 10_000);
      next.recentReactions.push(event.time);
      if (next.recentReactions.length >= 3 &&
          (next.lastMomentAt === null || event.time - next.lastMomentAt >= 30_000)) {
        c.reactionMoments++;
        next.lastMomentAt = event.time;
      }
    }
  }
  return next;
}

export function addCounters(a: Counters, b: Counters): Counters {
  const result = emptyCounters();
  for (const key of Object.keys(result) as (keyof Counters)[]) {
    const previous = Number.isSafeInteger(a[key]) && a[key] >= 0 ? a[key] : 0;
    result[key] = previous + b[key];
  }
  return result;
}

const RESERVED = new Set(["directory", "downloads", "settings", "subscriptions", "wallet",
  "inventory", "drops", "search", "videos", "moderator", "dashboard", "login", "signup",
  "p", "turbo", "friends", "messages", "teams", "products", "jobs", "prime"]);

export function channelFromPath(path: string): string | null {
  const match = /^\/([a-zA-Z0-9_]{1,25})\/?$/.exec(path);
  const channel = match?.[1].toLowerCase();
  return channel && !RESERVED.has(channel) ? channel : null;
}
