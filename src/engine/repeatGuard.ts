
export type RepeatStatus =
  | "normal"
  | "watch"
  | "suspicious"
  | "spam";

export type RepeatAnalysis = {
  author: string;
  count: number;
  status: RepeatStatus;
  isRepeated: boolean;
  isSpam: boolean;
};

type RepeatEntry = {
  author: string;
  text: string;
  count: number;
  firstSeenAt: number;
  lastSeenAt: number;
};

const REPEAT_WINDOW = 30_000;
const STATUS_TTL = 60_000;

const WATCH_THRESHOLD = 2;
const SUSPICIOUS_THRESHOLD = 3;
const SPAM_THRESHOLD = 4;

const MAX_ENTRIES = 5_000;

const entries = new Map<string, RepeatEntry>();

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function createKey(author: string, text: string): string {
  return `${normalizeText(author)}::${normalizeText(text)}`;
}

function getStatus(count: number): RepeatStatus {
  if (count >= SPAM_THRESHOLD) return "spam";
  if (count >= SUSPICIOUS_THRESHOLD) return "suspicious";
  if (count >= WATCH_THRESHOLD) return "watch";

  return "normal";
}

function cleanup(now: number): void {
  for (const [key, entry] of entries) {
    if (now - entry.lastSeenAt > STATUS_TTL) {
      entries.delete(key);
    }
  }

  while (entries.size > MAX_ENTRIES) {
    const oldestKey = entries.keys().next().value;

    if (oldestKey === undefined) break;

    entries.delete(oldestKey);
  }
}

export function analyzeRepeat(
  author: string,
  text: string,
  timestamp = Date.now()
): RepeatAnalysis {
  const normalizedAuthor = normalizeText(author);
  const normalizedText = normalizeText(text);

  if (!normalizedAuthor || !normalizedText) {
    return {
      author,
      count: 0,
      status: "normal",
      isRepeated: false,
      isSpam: false,
    };
  }

  cleanup(timestamp);

  const key = createKey(author, text);
  const existing = entries.get(key);

  let entry: RepeatEntry;

  if (
    existing &&
    timestamp >= existing.lastSeenAt &&
    timestamp - existing.lastSeenAt <= REPEAT_WINDOW
  ) {
    entry = {
      ...existing,
      count: existing.count + 1,
      lastSeenAt: timestamp,
    };
  } else {
    entry = {
      author: normalizedAuthor,
      text: normalizedText,
      count: 1,
      firstSeenAt: timestamp,
      lastSeenAt: timestamp,
    };
  }

  entries.delete(key);
  entries.set(key, entry);

  const status = getStatus(entry.count);

  return {
    author,
    count: entry.count,
    status,
    isRepeated: entry.count >= WATCH_THRESHOLD,
    isSpam: status === "spam",
  };
}

export function resetRepeatGuard(): void {
  entries.clear();
}
