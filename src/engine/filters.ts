
export type SpamType =
  | "repetition"
  | "character-spam"
  | "emote-spam"
  | "copypasta"
  | "flood";

export type SpamLevel =
  | "normal"
  | "suspicious"
  | "likely-spam"
  | "high-spam";

export type MessageInput = {
  author: string;
  text: string;
  emoteCount?: number;
  timestamp?: number;
};

export type MessageAnalysis = {
  isSpam: boolean;
  spamType: SpamType | null;
  detectedTypes: SpamType[];
  score: number;
  level: SpamLevel;
  reasons: string[];
};

type RepeatEntry = {
  author: string;
  timestamp: number;
};

const recentMessages = new Map<string, RepeatEntry[]>();
const authorMessages = new Map<string, number[]>();

const REPETITION_WINDOW = 30_000;
const FLOOD_WINDOW = 10_000;

const MAX_REPEAT_ENTRIES = 1_000;
const MAX_MESSAGES_PER_TEXT = 1_000;
const MAX_AUTHORS = 2_000;

const VOWELS = new Set([
  "а", "е", "ё", "и", "о", "у", "ы", "э", "ю", "я",
]);

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function getLevel(score: number): SpamLevel {
  if (score >= 75) return "high-spam";
  if (score >= 50) return "likely-spam";
  if (score >= 25) return "suspicious";

  return "normal";
}

function checkRepetition(
  author: string,
  text: string,
  now: number
): {
  score: number;
  type: SpamType | null;
  reason: string | null;
} {
  const normalized = normalizeText(text);

  // Короткие сообщения и одиночные слова не учитываем.
  if (
    normalized.length < 8 ||
    normalized.split(" ").length < 2
  ) {
    return { score: 0, type: null, reason: null };
  }

  let entries = recentMessages.get(normalized) ?? [];

  // Оставляем сообщения в пределах 30 секунд.
  entries = entries.filter(
    (entry) => now - entry.timestamp <= REPETITION_WINDOW
  );

  // Добавляем текущее сообщение.
  entries.push({
    author,
    timestamp: now,
  });

  // Ограничиваем историю одного текста.
  if (entries.length > MAX_MESSAGES_PER_TEXT) {
    entries = entries.slice(-MAX_MESSAGES_PER_TEXT);
  }

  // Обновляем порядок Map для удаления старых записей.
  recentMessages.delete(normalized);
  recentMessages.set(normalized, entries);

  // Ограничиваем общее количество отслеживаемых текстов.
  if (recentMessages.size > MAX_REPEAT_ENTRIES) {
    const oldestKey = recentMessages.keys().next().value;

    if (oldestKey !== undefined) {
      recentMessages.delete(oldestKey);
    }
  }

  // Считаем количество сообщений каждого автора.
  const authorCounts = new Map<string, number>();

  for (const entry of entries) {
    authorCounts.set(
      entry.author,
      (authorCounts.get(entry.author) ?? 0) + 1
    );
  }

  const uniqueAuthors = authorCounts.size;
  const sameAuthorCount = authorCounts.get(author) ?? 0;

  // 1. Массовое распространение длинного текста.
  if (uniqueAuthors >= 3 && normalized.length >= 80) {
    return {
      score: 45,
      type: "copypasta",
      reason: "Long message repeated by multiple users",
    };
  }

  // 2. Массовое повторение разными авторами.
  if (uniqueAuthors >= 3) {
    return {
      score: 45,
      type: "repetition",
      reason: "Message repeated by multiple users",
    };
  }

  // 3. Повторение одним автором.
  if (sameAuthorCount >= 3) {
    return {
      score: 30,
      type: "repetition",
      reason: "Same user repeatedly sent the same message",
    };
  }

  // 4. Одинаковое сообщение от разных авторов.
  if (uniqueAuthors >= 2) {
    return {
      score: 25,
      type: "repetition",
      reason: "Message repeated by different users",
    };
  }

  return {
    score: 0,
    type: null,
    reason: null,
  };
}

function checkCharacterSpam(text: string): boolean {
  const normalized = text.toLowerCase();

  if ([...normalized.replace(/\s+/gu, "")].length < 8) {
    return false;
  }

  if (/^\s*\p{Extended_Pictographic}+\s*$/u.test(normalized)) {
    return false;
  }

  const repeatedPattern = /(\p{L}|\p{N})(?:\s*\1){7,}/giu;

  for (const match of normalized.matchAll(repeatedPattern)) {
    const index = match.index ?? 0;
    const repeatedChar = match[1];

    const previousChar = normalized[index - 1] ?? "";
    const nextChar = normalized[index + match[0].length] ?? "";

    const isNaturalVowelStretch =
      VOWELS.has(repeatedChar) &&
      (
        /\p{L}/u.test(previousChar) ||
        /\p{L}/u.test(nextChar)
      );

    if (isNaturalVowelStretch) {
      continue;
    }

    return true;
  }

  return false;
}

function checkEmoteSpam(
  text: string,
  emoteCount = 0
): boolean {
  const characters = [...text.replace(/\s/g, "")];

  if (characters.length === 0) {
    return false;
  }

  const emojiCount = characters.filter((char) =>
    /\p{Extended_Pictographic}/u.test(char)
  ).length;

  const totalEmotes = Math.max(emoteCount, emojiCount);

  return (
    totalEmotes >= 5 &&
    totalEmotes / characters.length >= 0.5
  );
}

function checkFlood(
  author: string,
  now: number
): {
  score: number;
  reason: string | null;
} {
  let timestamps = authorMessages.get(author) ?? [];

  timestamps = timestamps.filter(
    (timestamp) => now - timestamp <= FLOOD_WINDOW
  );

  timestamps.push(now);

  authorMessages.delete(author);
  authorMessages.set(author, timestamps);

  if (authorMessages.size > MAX_AUTHORS) {
    const oldestAuthor = authorMessages.keys().next().value;

    if (oldestAuthor !== undefined) {
      authorMessages.delete(oldestAuthor);
    }
  }

  if (timestamps.length >= 12) {
    return {
      score: 50,
      reason: "Very high message frequency",
    };
  }

  if (timestamps.length >= 8) {
    return {
      score: 35,
      reason: "High message frequency",
    };
  }

  return {
    score: 0,
    reason: null,
  };
}

export function analyzeMessage(
  message: MessageInput
): MessageAnalysis {
  const reasons: string[] = [];
  const detectedTypes: SpamType[] = [];

  const { author, text } = message;
  const now = message.timestamp ?? Date.now();

  if (!text.trim() || !author.trim()) {
    return {
      isSpam: false,
      spamType: null,
      detectedTypes: [],
      score: 0,
      level: "normal",
      reasons: [],
    };
  }

  let score = 0;

  // 1. Повторяющиеся сообщения.
  const repetition = checkRepetition(author, text, now);

  if (repetition.score > 0 && repetition.type) {
    score += repetition.score;
    reasons.push(repetition.reason!);
    detectedTypes.push(repetition.type);
  }

  // 2. Повторение символов.
  if (checkCharacterSpam(text)) {
    score += 18;
    reasons.push("Excessive repeated characters");
    detectedTypes.push("character-spam");
  }

  // 3. Избыточное количество эмотов.
  if (checkEmoteSpam(text, message.emoteCount)) {
    score += 30;
    reasons.push("Excessive emotes");
    detectedTypes.push("emote-spam");
  }

  // 4. Слишком высокая частота сообщений пользователя.
  const flood = checkFlood(author, now);

  if (flood.score > 0) {
    score += flood.score;
    reasons.push(flood.reason!);
    detectedTypes.push("flood");
  }

  score = Math.min(score, 100);

  return {
    isSpam: score >= 60,
    spamType: detectedTypes[0] ?? null,
    detectedTypes,
    score,
    level: getLevel(score),
    reasons,
  };
}

export function resetSpamDetection(): void {
  recentMessages.clear();
  authorMessages.clear();
}
