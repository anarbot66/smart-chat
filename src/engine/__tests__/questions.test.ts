
import { describe, expect, it } from "vitest";
import { analyzeQuestion } from "../questions";

describe("Question Detection", () => {
  const cases = [
    {
      text: "Кто сегодня победит?",
      expected: true,
      type: "direct",
    },
    {
      text: "Ты сегодня будешь играть в кс",
      expected: true,
      type: "implicit",
    },
    {
      text: "Покажи свои настройки",
      expected: true,
      type: "request",
    },
    {
      text: "Можешь скинуть конфиг",
      expected: true,
      type: "request",
    },
    {
      text: "А ты смотрел новый трейлер",
      expected: true,
      type: "implicit",
    },
    {
      text: "Я сегодня буду играть в кс",
      expected: false,
      type: null,
    },
    {
      text: "Всем привет, как дела",
      expected: false,
      type: null,
    },
    {
      text: "Покажи как ты это сделал",
      expected: true,
      type: "request",
    },
  ] as const;

  it.each(cases)(
    'analyzes "$text"',
    ({ text, expected, type }) => {
      const result = analyzeQuestion(text);

      expect(result.isQuestion).toBe(expected);
      expect(result.questionType).toBe(type);
    }
  );

  it("returns no question for empty text", () => {
    expect(analyzeQuestion("")).toEqual({
      isQuestion: false,
      confidence: 0,
      questionType: null,
    });
  });
});
