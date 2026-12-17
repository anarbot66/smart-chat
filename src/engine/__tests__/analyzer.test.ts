
import { beforeEach, describe, expect, it } from "vitest";
import { analyzeChatMessage } from "../analyzer";
import { resetSpamDetection } from "../filters";

describe("Chat Analyzer", () => {
  beforeEach(() => {
    resetSpamDetection();
  });

  it("analyzes a normal message", () => {
    const result = analyzeChatMessage({
      author: "viewer1",
      text: "Сегодня отличный стрим",
      timestamp: 1_000_000,
    });

    expect(result.spam.isSpam).toBe(false);
    expect(result.question.isQuestion).toBe(false);
    expect(result.highlight.types).toEqual([]);
  });

  it("detects a question", () => {
    const result = analyzeChatMessage({
      author: "viewer2",
      text: "Почему ты сегодня не играешь?",
      timestamp: 2_000_000,
    });

    expect(result.question.isQuestion).toBe(true);
    expect(result.highlight.types).toContain("question");
  });

  it("detects a useful message", () => {
    const result = analyzeChatMessage({
      author: "viewer3",
      text: "Советую попробовать другую настройку",
      timestamp: 3_000_000,
    });

    expect(result.highlight.types).toContain("useful");
  });

  it("detects an emotional reaction", () => {
    const result = analyzeChatMessage({
      author: "viewer4",
      text: "АХАХАХАХА",
      timestamp: 4_000_000,
    });

    expect(result.highlight.types).toContain("reaction");
  });

  it("returns all analysis sections", () => {
    const result = analyzeChatMessage({
      author: "viewer5",
      text: "Кто-нибудь знает ответ?",
      timestamp: 5_000_000,
    });

    expect(result).toHaveProperty("spam");
    expect(result).toHaveProperty("question");
    expect(result).toHaveProperty("highlight");
  });
});
