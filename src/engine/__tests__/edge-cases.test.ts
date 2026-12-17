
import { beforeEach, describe, expect, it } from "vitest";
import { analyzeChatMessage } from "../analyzer";
import { resetSpamDetection } from "../filters";

describe("Smart Chat — Edge Cases", () => {
  beforeEach(() => {
    resetSpamDetection();
  });

  it("handles messages containing only emotes", () => {
    const result = analyzeChatMessage({
      author: "viewer1",
      text: "😂 😂 😂 😂 😂",
      emoteCount: 5,
      timestamp: 1_000_000,
    });

    expect(result).toBeDefined();
    expect(result.question.isQuestion).toBe(false);
  });

  it("handles very long messages", () => {
    const result = analyzeChatMessage({
      author: "viewer2",
      text: "Сегодня отличный стрим ".repeat(1000),
      timestamp: 2_000_000,
    });

    expect(result).toBeDefined();
    expect(result.highlight).toBeDefined();
    expect(result.spam).toBeDefined();
  });

  it("handles messages containing only spaces", () => {
    const result = analyzeChatMessage({
      author: "viewer3",
      text: "          ",
      timestamp: 3_000_000,
    });

    expect(result.question.isQuestion).toBe(false);
    expect(result.highlight.types).toEqual([]);
  });

  it("handles mixed Russian and English text", () => {
    const result = analyzeChatMessage({
      author: "viewer4",
      text: "Почему this game такая сложная?",
      timestamp: 4_000_000,
    });

    expect(result.question.isQuestion).toBe(true);
    expect(result.highlight.types).toContain("question");
  });

  it("does not detect only two identical messages from the same author", () => {
    const message = {
      author: "viewer5",
      text: "Заходите на мой канал",
      timestamp: 5_000_000,
    };

    analyzeChatMessage(message);

    const second = analyzeChatMessage({
      ...message,
      timestamp: 5_000_100,
    });

    expect(second.spam.detectedTypes).not.toContain("repetition");
    expect(second.spam.score).toBe(0);
  });

  it("detects repeated messages from different authors", () => {
    const text = "Всем привет сегодня";

    analyzeChatMessage({
      author: "viewer6",
      text,
      timestamp: 6_000_000,
    });

    const second = analyzeChatMessage({
      author: "viewer7",
      text,
      timestamp: 6_000_100,
    });

    expect(second.spam.detectedTypes).toContain("repetition");
    expect(second.spam.score).toBe(25);
  });

  it("handles Unicode and special characters", () => {
    const result = analyzeChatMessage({
      author: "viewer8",
      text: "Привет! 你好 🌍 مرحبا Привет 👋",
      timestamp: 7_000_000,
    });

    expect(result).toBeDefined();
    expect(result.highlight).toBeDefined();
  });

  it("handles messages containing only punctuation", () => {
    const result = analyzeChatMessage({
      author: "viewer9",
      text: "!!!???...,,,,",
      timestamp: 8_000_000,
    });

    expect(result).toBeDefined();
    expect(result.question).toBeDefined();
  });

  it("handles messages containing newlines and tabs", () => {
    const result = analyzeChatMessage({
      author: "viewer10",
      text: "Почему\nты\tсегодня\nне играешь?",
      timestamp: 9_000_000,
    });

    expect(result.question.isQuestion).toBe(true);
  });

  it("handles a message with multiple spam signals", () => {
    const result = analyzeChatMessage({
      author: "viewer11",
      text: "ААААААААААААААААААААААААААААА",
      timestamp: 10_000_000,
    });

    expect(result.spam).toBeDefined();
    expect(result.spam.detectedTypes).toBeDefined();
  });
});
