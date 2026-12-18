import { mergeBackup, parseBackup } from "./engine/statisticsBackup";
import { addWatchIntervals, WATCH_KEY, WATCH_SESSION_PREFIX } from "./engine/watchTime";
import type { WatchHistory, WatchInterval, WatchSession } from "./engine/watchTime";
import { addCounters, addEvents, emptyCounters, newStream, STATS_KEY, STREAM_STATS_PREFIX } from "./engine/statistics";
import type { Counters, StatEvent, StreamStatistics } from "./engine/statistics";

// Serialize storage updates across tabs so simultaneous streams cannot overwrite totals.
let pending: Promise<void> = Promise.resolve();

type StatsMessage =
  | { type: "smart-chat-stats-update"; channel: string | null; events: StatEvent[]; time: number }
  | { type: "smart-chat-stats-read"; tabId?: number }
  | { type: "smart-chat-watch-update"; channel: string | null; intervals: WatchInterval[]; playing: boolean }
  | { type: "smart-chat-watch-read" }
  | { type: "smart-chat-backup-export" }
  | { type: "smart-chat-backup-import"; backup: unknown };

async function update(tabId: number, message: Extract<StatsMessage, { type: "smart-chat-stats-update" }>) {
  const key = STREAM_STATS_PREFIX + tabId;
  const session = await chrome.storage.session.get(key);
  let stream = session[key] as StreamStatistics | undefined;
  if (!message.channel) {
    await chrome.storage.session.remove(key);
    return;
  }
  if (!stream || stream.channel !== message.channel) stream = newStream(message.channel, message.time);
  const updated = addEvents(stream, message.events);
  const delta = addEvents(newStream(message.channel, message.time), message.events).counters;
  // Reaction moments depend on the stream's previous burst state.
  delta.reactionMoments = updated.counters.reactionMoments - stream.counters.reactionMoments;
  const local = await chrome.storage.local.get(STATS_KEY);
  const total = (local[STATS_KEY] as Counters | undefined) ?? emptyCounters();
  await chrome.storage.local.set({ [STATS_KEY]: addCounters(total, delta) });
  await chrome.storage.session.set({ [key]: updated });
}

async function updateWatch(tabId: number, message: Extract<StatsMessage, { type: "smart-chat-watch-update" }>) {
  const key = WATCH_SESSION_PREFIX + tabId;
  if (!message.channel) {
    await chrome.storage.session.remove(key);
    return;
  }
  const [local, session] = await Promise.all([
    chrome.storage.local.get(WATCH_KEY), chrome.storage.session.get(key),
  ]);
  const result = addWatchIntervals(
    (local[WATCH_KEY] as WatchHistory | undefined) ?? {},
    session[key] as WatchSession | undefined, message.channel, message.intervals, message.playing, Date.now()
  );
  if (message.intervals.length) await chrome.storage.local.set({ [WATCH_KEY]: result.history });
  await chrome.storage.session.set({ [key]: result.session });
}

chrome.runtime.onMessage.addListener((message: StatsMessage, sender, respond) => {
  if (message?.type !== "smart-chat-stats-update" && message?.type !== "smart-chat-stats-read" &&
      message?.type !== "smart-chat-watch-update" && message?.type !== "smart-chat-watch-read" &&
      message?.type !== "smart-chat-backup-export" && message?.type !== "smart-chat-backup-import") return;
  const task = pending.then(async () => {
    if (message.type === "smart-chat-stats-update") {
      if (sender.tab?.id === undefined) return;
      await update(sender.tab.id, message);
      respond({ ok: true });
    } else if (message.type === "smart-chat-watch-update") {
      if (sender.tab?.id === undefined) return;
      await updateWatch(sender.tab.id, message);
      respond({ ok: true });
    } else if (message.type === "smart-chat-backup-export") {
      const local = await chrome.storage.local.get([STATS_KEY, WATCH_KEY]);
      respond({ format: "smart-chat-statistics", version: 1, exportedAt: Date.now(),
        total: local[STATS_KEY] ?? emptyCounters(), history: local[WATCH_KEY] ?? {} });
    } else if (message.type === "smart-chat-backup-import") {
      const backup = parseBackup(message.backup);
      const local = await chrome.storage.local.get([STATS_KEY, WATCH_KEY]);
      const merged = mergeBackup((local[STATS_KEY] as Counters | undefined) ?? emptyCounters(),
        (local[WATCH_KEY] as WatchHistory | undefined) ?? {}, backup);
      await chrome.storage.local.set({ [STATS_KEY]: merged.total, [WATCH_KEY]: merged.history });
      respond({ ok: true });
    } else if (message.type === "smart-chat-watch-read") {
      const [local, bytes] = await Promise.all([
        chrome.storage.local.get(WATCH_KEY), chrome.storage.local.getBytesInUse(null),
      ]);
      respond({ history: local[WATCH_KEY] ?? {}, bytes, quota: chrome.storage.local.QUOTA_BYTES });
    } else {
      const key = message.tabId === undefined ? null : STREAM_STATS_PREFIX + message.tabId;
      const watchKey = message.tabId === undefined ? null : WATCH_SESSION_PREFIX + message.tabId;
      const [local, session] = await Promise.all([
        chrome.storage.local.get(STATS_KEY),
        chrome.storage.session.get([key, watchKey].filter((k): k is string => k !== null)),
      ]);
      respond({ total: local[STATS_KEY] ?? emptyCounters(), stream: key ? session[key] ?? null : null,
        watch: watchKey ? session[watchKey] ?? null : null });
    }
  });
  pending = task.catch((error) => { console.error("[Smart Chat] Statistics error", error); respond({ error: true }); });
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  pending = pending.then(() => chrome.storage.session.remove([STREAM_STATS_PREFIX + tabId, WATCH_SESSION_PREFIX + tabId]))
    .catch((error) => console.error("[Smart Chat] Statistics cleanup error", error));
});

// Window controls operate on the Twitch tab that opened Picture-in-Picture.
chrome.runtime.onMessage.addListener((message: { type?: string }, sender, respond) => {
  if (message?.type !== "smart-chat-pip-focus" && message?.type !== "smart-chat-pip-close") return;
  const tab = sender.tab;
  if (tab?.id === undefined) { respond({ ok: false }); return; }
  const action = message.type === "smart-chat-pip-close"
    ? chrome.tabs.remove(tab.id)
    : chrome.tabs.update(tab.id, { active: true }).then(async () => {
        if (tab.windowId !== undefined) await chrome.windows.update(tab.windowId, { focused: true });
      });
  void action.then(() => respond({ ok: true })).catch(() => respond({ ok: false }));
  return true;
});
