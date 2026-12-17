
import { describe, expect, it } from "vitest";
import { analyzeHighlight } from "../highlights";
import { analyzeQuestion } from "../questions";

describe("Highlight Detection — Stress Tests", () => {
  describe("Reactions", () => {
    it.each([
      "АХАХАХАХА",
      "хахахах",
      "ЛОЛ",
      "кек",
      "ору",
      "имба",
      "ОГО!",
      "ВАУУУ",
      "ЖЕСТЬ",
      "ДААА",
      "АААА",
    ])("detects reaction: %s", (text) => {
      const result = analyzeHighlight({
        author: "viewer",
        text,
      });

      expect(result.types).toContain("reaction");
    });
  });

  describe("Useful information", () => {
    it.each([
      "Советую поставить 4:3",
      "Рекомендую попробовать другую настройку",
      "Попробуй снизить чувствительность",
      "Нужно сделать перезапуск",
      "Надо включить вертикальную синхронизацию",
      "Нажми на настройки",
      "Сначала открой меню, затем выбери параметры",
      "Дело в том, что сервер перегружен",
    ])("detects useful information: %s", (text) => {
      const result = analyzeHighlight({
        author: "viewer",
        text,
      });

      expect(result.types).toContain("useful");
    });
  });

  describe("Important information", () => {
    it.each([
      "Внимание, сервер упал",
      "Важно: не нажимайте эту кнопку",
      "Осторожно, там противник",
      "Предупреждение: технические проблемы",
      "Таймкод 01:24:35",
      "Сервер отключился",
      "Результат матча уже известен",
    ])("detects important information: %s", (text) => {
      const result = analyzeHighlight({
        author: "viewer",
        text,
      });

      expect(result.types).toContain("important");
    });
  });

  describe("Questions", () => {
    it.each([
      "Почему ты сегодня не играешь?",
      "Когда следующий стрим?",
      "Ты смотрел новый трейлер?",
      "Покажи свои настройки",
      "Можно посмотреть инвентарь?",
      "Какой у тебя ранг?",
    ])("detects questions: %s", (text) => {
      const result = analyzeHighlight({
        author: "viewer",
        text,
      });

      expect(result.types).toContain("question");
    });
  });

  describe("False positives", () => {
    it.each([
      "Сегодня хорошая погода",
      "го катку",
      "это было жестко",
      "я только пришел",
      "сейчас будет интересно",
      "вчера играл намного лучше",
      "ну давай",
      "понятно",
      "всем привет",
      "стрим отличный",
    ])("does not highlight ordinary message: %s", (text) => {
      const result = analyzeHighlight({
        author: "viewer",
        text,
      });

      expect(result.types).toHaveLength(0);
      expect(result.score).toBe(0);
    });
  });

  describe("Invalid input", () => {
    it("ignores empty author", () => {
      const result = analyzeHighlight({
        author: " ",
        text: "Почему ты не играешь?",
      });

      expect(result.types).toHaveLength(0);
      expect(result.score).toBe(0);
    });

    it("ignores whitespace-only message", () => {
      const result = analyzeHighlight({
        author: "viewer",
        text: "   ",
      });

      expect(result.types).toHaveLength(0);
      expect(result.score).toBe(0);
    });
  });

  describe("Combined classifications", () => {
    it("detects question and important information together", () => {
      const result = analyzeHighlight({
        author: "viewer",
        text: "Внимание, почему сервер упал?",
      });

      expect(result.types).toContain("question");
      expect(result.types).toContain("important");
      expect(result.score).toBe(70);
    });

    it("detects useful advice and question together", () => {
      const result = analyzeHighlight({
        author: "viewer",
        text: "Попробуй снизить настройки, почему у тебя такой FPS?",
      });

      expect(result.types).toContain("question");
      expect(result.types).toContain("useful");
    });
  });

  describe("Question Engine Debug", () => {
  it("checks individual question patterns", () => {
    const text = "сейчас будет интересно";

    const result = analyzeQuestion(text);

    console.log("INPUT:", text);
    console.log("RESULT:", JSON.stringify(result, null, 2));

    expect(result.isQuestion).toBe(false);
  });
});
});
