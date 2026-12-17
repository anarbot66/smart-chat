
import { beforeEach, describe, expect, it } from "vitest";
import { analyzeChatMessage } from "../analyzer";
import { resetSpamDetection } from "../filters";

describe("Smart Chat — Integration Tests", () => {
  beforeEach(() => {
    resetSpamDetection();
  });

  it("detects a question and useful information together", () => {
    const result = analyzeChatMessage({
      author: "viewer1",
      text: "Как включить эту настройку? Советую попробовать через меню",
      timestamp: 1_000_000,
    });

    expect(result.question.isQuestion).toBe(true);
    expect(result.highlight.types).toContain("question");
    expect(result.highlight.types).toContain("useful");
  });

  it("detects an important message and a question together", () => {
    const result = analyzeChatMessage({
      author: "viewer2",
      text: "Внимание, сервер упал! Кто-нибудь знает, когда восстановят?",
      timestamp: 2_000_000,
    });

    expect(result.question.isQuestion).toBe(true);
    expect(result.highlight.types).toContain("question");
    expect(result.highlight.types).toContain("important");
  });

  it("detects multiple highlight categories in one message", () => {
    const result = analyzeChatMessage({
      author: "viewer3",
      text: "Осторожно! Советую сначала сохранить настройки",
      timestamp: 3_000_000,
    });

    expect(result.highlight.types).toContain("useful");
    expect(result.highlight.types).toContain("important");
    expect(result.highlight.score).toBeGreaterThan(0);
  });

  it("keeps normal messages free of highlights", () => {
    const result = analyzeChatMessage({
      author: "viewer4",
      text: "Сижу смотрю стрим",
      timestamp: 4_000_000,
    });

    expect(result.spam.isSpam).toBe(false);
    expect(result.question.isQuestion).toBe(false);
    expect(result.highlight.types).toEqual([]);
    expect(result.highlight.score).toBe(0);
  });

  it("returns independent spam and highlight analysis", () => {
    const result = analyzeChatMessage({
      author: "viewer5",
      text: "АХАХАХАХА",
      timestamp: 5_000_000,
    });

    expect(result.spam).toBeDefined();
    expect(result.highlight.types).toContain("reaction");
  });

  it("does not produce highlights for an empty message", () => {
    const result = analyzeChatMessage({
      author: "viewer6",
      text: "",
      timestamp: 6_000_000,
    });

    expect(result.question.isQuestion).toBe(false);
    expect(result.highlight.types).toEqual([]);
    expect(result.highlight.score).toBe(0);
  });

  it("does not produce highlights without an author", () => {
    const result = analyzeChatMessage({
      author: "",
      text: "Почему ты сегодня не играешь?",
      timestamp: 7_000_000,
    });

    expect(result.question.isQuestion).toBe(true);
    expect(result.highlight.types).toEqual([]);
    expect(result.highlight.score).toBe(0);
  });
});
