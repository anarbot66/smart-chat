
import {
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  analyzeMessage,
  resetSpamDetection,
} from "../filters";

describe("Spam Detection", () => {
  const baseTime = 1_000_000;

  beforeEach(() => {
    resetSpamDetection();
  });

  it("does not flag a normal message", () => {
    const result = analyzeMessage({
      author: "user-normal",
      text: "Сегодня отличная игра",
      timestamp: baseTime,
    });

    expect(result.isSpam).toBe(false);
    expect(result.score).toBe(0);
    expect(result.level).toBe("normal");
    expect(result.detectedTypes).toEqual([]);
  });

  it("does not flag a short message", () => {
    const result = analyzeMessage({
      author: "user-short",
      text: "Привет",
      timestamp: baseTime + 1,
    });

    expect(result.isSpam).toBe(false);
    expect(result.score).toBe(0);
  });

  it("detects excessive repeated characters", () => {
    const result = analyzeMessage({
      author: "user-characters",
      text: "А".repeat(8),
      timestamp: baseTime + 2,
    });

    expect(result.detectedTypes).toContain("character-spam");
    expect(result.score).toBe(18);
    expect(result.isSpam).toBe(false);
  });

  it("detects emote spam", () => {
    const result = analyzeMessage({
      author: "user-emotes",
      text: "😀😀😀😀😀",
      timestamp: baseTime + 3,
    });

    expect(result.detectedTypes).toContain("emote-spam");
    expect(result.score).toBe(30);
    expect(result.level).toBe("suspicious");
  });

  it("does not flag a normal message containing one emoji", () => {
    const result = analyzeMessage({
      author: "user-one-emoji",
      text: "Хорошая игра 😀",
      timestamp: baseTime + 4,
    });

    expect(result.detectedTypes).not.toContain("emote-spam");
    expect(result.isSpam).toBe(false);
  });

  it("detects repeated messages from different users", () => {
    const text = "Сегодня играем вместе";

    analyzeMessage({
      author: "repeat-user-1",
      text,
      timestamp: baseTime + 100,
    });

    const result = analyzeMessage({
      author: "repeat-user-2",
      text,
      timestamp: baseTime + 200,
    });

    expect(result.detectedTypes).toContain("repetition");
    expect(result.score).toBe(25);
    expect(result.isSpam).toBe(false);
  });

  it("detects mass repetition", () => {
    const text = "Все пишем одинаковое сообщение";

    analyzeMessage({
      author: "mass-user-1",
      text,
      timestamp: baseTime + 300,
    });

    analyzeMessage({
      author: "mass-user-2",
      text,
      timestamp: baseTime + 400,
    });

    const result = analyzeMessage({
      author: "mass-user-3",
      text,
      timestamp: baseTime + 500,
    });

    expect(result.detectedTypes).toContain("repetition");
    expect(result.score).toBe(45);
    expect(result.isSpam).toBe(false);
  });

  it("detects copypasta", () => {
    const text =
      "Это очень длинное сообщение для проверки массового копирования текста в чате Twitch";

    analyzeMessage({
      author: "copy-user-1",
      text,
      timestamp: baseTime + 600,
    });

    analyzeMessage({
      author: "copy-user-2",
      text,
      timestamp: baseTime + 700,
    });

    const result = analyzeMessage({
      author: "copy-user-3",
      text,
      timestamp: baseTime + 800,
    });

    expect(result.detectedTypes).toContain("copypasta");
    expect(result.score).toBe(45);
  });

  it("detects high message frequency", () => {
    let result;

    for (let i = 0; i < 8; i++) {
      result = analyzeMessage({
        author: "flood-user-1",
        text: `Сообщение номер ${i}`,
        timestamp: baseTime + 1000 + i * 100,
      });
    }

    expect(result!.detectedTypes).toContain("flood");
    expect(result!.score).toBe(35);
    expect(result!.isSpam).toBe(false);
  });

  it("detects very high message frequency", () => {
    let result;

    for (let i = 0; i < 12; i++) {
      result = analyzeMessage({
        author: "flood-user-2",
        text: `Уникальный текст ${i}`,
        timestamp: baseTime + 3000 + i * 100,
      });
    }

    expect(result!.detectedTypes).toContain("flood");
    expect(result!.score).toBe(50);
    expect(result!.level).toBe("likely-spam");
  });

  it("combines multiple spam signals", () => {
    let result;

    for (let i = 0; i < 8; i++) {
      result = analyzeMessage({
        author: "combined-user",
        text: "😀😀😀😀😀",
        timestamp: baseTime + 5000 + i * 100,
      });
    }

    expect(result!.detectedTypes).toContain("flood");
    expect(result!.detectedTypes).toContain("emote-spam");
    expect(result!.isSpam).toBe(true);
    expect(result!.score).toBe(65);
  });

  it("does not flag flood combined with character spam below threshold", () => {
    let result;

    for (let i = 0; i < 8; i++) {
      result = analyzeMessage({
        author: "combined-character-user",
        text: `АААААААА ${i}`,
        timestamp: baseTime + 7000 + i * 100,
      });
    }

    expect(result!.detectedTypes).toContain("flood");
    expect(result!.detectedTypes).toContain("character-spam");
    expect(result!.isSpam).toBe(false);
    expect(result!.score).toBe(53);
  });

  it("flags very high flood combined with emote spam", () => {
    let result;

    for (let i = 0; i < 12; i++) {
      result = analyzeMessage({
        author: "combined-emote-user",
        text: "😀😀😀😀😀",
        timestamp: baseTime + 8000 + i * 100,
      });
    }

    expect(result!.detectedTypes).toContain("flood");
    expect(result!.detectedTypes).toContain("emote-spam");
    expect(result!.isSpam).toBe(true);
    expect(result!.score).toBe(80);
  });

  it("ignores empty messages", () => {
    const result = analyzeMessage({
      author: "user-empty",
      text: "",
      timestamp: baseTime + 9000,
    });

    expect(result.isSpam).toBe(false);
    expect(result.score).toBe(0);
    expect(result.level).toBe("normal");
  });
});
