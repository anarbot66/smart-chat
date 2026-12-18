import { emptyCounters } from "./statistics";
import type { Counters } from "./statistics";
import type { WatchHistory } from "./watchTime";

export type StatisticsBackup = {
  format: "smart-chat-statistics";
  version: 1;
  exportedAt: number;
  total: Counters;
  history: WatchHistory;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function numberValue(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new Error("Invalid statistics backup");
  }
  return value;
}

// Older installations may have fewer counters or null values in storage.
export function createBackup(total: unknown, history: unknown, time: number): StatisticsBackup {
  const validNumber = (value: unknown) =>
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : 0;
  const counters = emptyCounters();
  if (isRecord(total)) {
    for (const key of Object.keys(counters) as (keyof Counters)[]) counters[key] = validNumber(total[key]);
  }
  const entries: [string, WatchHistory[string]][] = [];
  if (isRecord(history)) {
    for (const [channel, record] of Object.entries(history)) {
      if (!/^[a-z0-9_]{1,25}$/.test(channel) || !isRecord(record)) continue;
      entries.push([channel, { durationMs: validNumber(record.durationMs),
        lastWatchedAt: validNumber(record.lastWatchedAt), accountedUntil: validNumber(record.accountedUntil) }]);
    }
  }
  return { format: "smart-chat-statistics", version: 1, exportedAt: time,
    total: counters, history: Object.fromEntries(entries) };
}

export function parseBackup(value: unknown): StatisticsBackup {
  if (!isRecord(value) || value.format !== "smart-chat-statistics" || value.version !== 1 ||
      !isRecord(value.total) || !isRecord(value.history)) throw new Error("Invalid statistics backup");
  const total = emptyCounters();
  for (const key of Object.keys(total) as (keyof Counters)[]) total[key] = key === "hiddenBots" && value.total[key] === undefined ? 0 : numberValue(value.total[key]);
  const entries: [string, WatchHistory[string]][] = [];
  for (const [channel, record] of Object.entries(value.history)) {
    if (!/^[a-z0-9_]{1,25}$/.test(channel) || !isRecord(record)) throw new Error("Invalid statistics backup");
    entries.push([channel, { durationMs: numberValue(record.durationMs),
      lastWatchedAt: numberValue(record.lastWatchedAt), accountedUntil: numberValue(record.accountedUntil) }]);
  }
  return { format: "smart-chat-statistics", version: 1, exportedAt: numberValue(value.exportedAt),
    total, history: Object.fromEntries(entries) };
}

// Taking the maximum makes importing the same backup repeatedly safe.
export function mergeBackup(total: Counters, history: WatchHistory, backup: StatisticsBackup) {
  const mergedTotal = { ...total };
  for (const key of Object.keys(mergedTotal) as (keyof Counters)[]) {
    mergedTotal[key] = Math.max(total[key], backup.total[key]);
  }
  const mergedHistory = { ...history };
  for (const [channel, record] of Object.entries(backup.history)) {
    const current = Object.hasOwn(mergedHistory, channel) ? mergedHistory[channel] : undefined;
    const merged = current ? {
      durationMs: Math.max(current.durationMs, record.durationMs),
      lastWatchedAt: Math.max(current.lastWatchedAt, record.lastWatchedAt),
      accountedUntil: Math.max(current.accountedUntil, record.accountedUntil),
    } : record;
    Object.defineProperty(mergedHistory, channel, { value: merged, enumerable: true, writable: true, configurable: true });
  }
  return { total: mergedTotal, history: mergedHistory };
}
