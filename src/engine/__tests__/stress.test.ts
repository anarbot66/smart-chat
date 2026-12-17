
import { beforeEach, describe, expect, it } from "vitest";
import {
  analyzeMessage,
  resetSpamDetection,
} from "../filters";
import { analyzeQuestion } from "../questions";

const TIME = 10_000_000;

describe("Smart Chat Stress Tests", () => {
  beforeEach(() => {
    resetSpamDetection();
  });

  describe("Question Detection — edge cases", () => {
    it("detects a direct question", () => {
      expect(
        analyzeQuestion("Почему ты сегодня не стримишь?").isQuestion
      ).toBe(true);
    });

    it("detects an implicit question", () => {
      expect(
        analyzeQuestion("Ты завтра будешь играть?").isQuestion
      ).toBe(true);
    });

    it("detects a request", () => {
      expect(
        analyzeQuestion("Расскажи про свои настройки").isQuestion
      ).toBe(true);
    });

    it("does not detect an ordinary statement", () => {
      expect(
        analyzeQuestion("Сегодня хорошая погода").isQuestion
      ).toBe(false);
    });

    it("does not detect a question word inside another word", () => {
      expect(
        analyzeQuestion("Почему-то сегодня скучно").isQuestion
      ).toBe(false);
    });

    it("does not detect a question mark used as a separator", () => {
      expect(
        analyzeQuestion("Сообщение содержит ? как разделитель").isQuestion
      ).toBe(false);
    });

    it("does not detect a casual statement with a question mark", () => {
      expect(
        analyzeQuestion("Смыл в туалете ? проверь пж").isQuestion
      ).toBe(false);
    });

    it("does not detect laughter as a question", () => {
      expect(
        analyzeQuestion("хахахахаха) с мироном?").isQuestion
      ).toBe(false);
    });

    it("does not classify a neutral permission statement as a request", () => {
      expect(
        analyzeQuestion("Можно без спойлеров").isQuestion
      ).toBe(false);
    });

    it("detects a short command", () => {
      expect(analyzeQuestion("Покажи").isQuestion).toBe(true);
    });

    it("does not detect empty text", () => {
      expect(analyzeQuestion("").isQuestion).toBe(false);
    });
  });

  describe("Spam Detection — false positives", () => {
    it("does not flag elongated emotional words", () => {
      const messages = [
        "Нееееееет",
        "Гооооол",
        "Ааааааа",
        "Краааасиво",
        "Дааааа",
      ];

      for (const [index, text] of messages.entries()) {
        const result = analyzeMessage({
          author: `natural-user-${index}`,
          text,
          timestamp: TIME + index,
        });

        expect(
          result.detectedTypes,
          `Unexpected spam detection for: ${text}`
        ).not.toContain("character-spam");
      }
    });

    it("does not flag ordinary laughter", () => {
      const result = analyzeMessage({
        author: "natural-laughter",
        text: "АХАХАХАХАХАХАХАХА",
        timestamp: TIME + 100,
      });

      expect(result.detectedTypes).not.toContain("character-spam");
      expect(result.isSpam).toBe(false);
    });

    it("does not flag emotional messages", () => {
      const messages = [
        "ДА НУ НЕ МОЖЕТ БЫТЬ",
        "ЭТО ПРОСТО НЕЧТО",
        "КАК ЖЕ КРАСИВО",
        "ВОТ ЭТО ПОВОРОТ",
      ];

      for (const [index, text] of messages.entries()) {
        const result = analyzeMessage({
          author: `emotional-user-${index}`,
          text,
          timestamp: TIME + 200 + index,
        });

        expect(result.isSpam).toBe(false);
      }
    });

    it("still detects excessive character spam", () => {
      const result = analyzeMessage({
        author: "real-character-spammer",
        text: "А".repeat(30),
        timestamp: TIME + 300,
      });

      expect(result.detectedTypes).toContain("character-spam");
    });

    it("detects repeated characters inside a mixed message", () => {
      const result = analyzeMessage({
        author: "mixed-character-spammer",
        text: "ПРИВЕТ ААААААААААААААА",
        timestamp: TIME + 301,
      });

      expect(result.detectedTypes).toContain("character-spam");
    });

    it("does not flag normal repeated punctuation", () => {
      const result = analyzeMessage({
        author: "punctuation-user",
        text: "Это было невероятно!!!",
        timestamp: TIME + 302,
      });

      expect(result.isSpam).toBe(false);
    });

    it("does not flag elongated vowels inside words", () => {
      const messages = [
        "Нееееееееет",
        "Гоооооооол",
        "Крааааааасиво",
        "Дааааааааа",
      ];

      for (const [index, text] of messages.entries()) {
        const result = analyzeMessage({
          author: `vowel-user-${index}`,
          text,
          timestamp: TIME + 400 + index,
        });

        expect(result.detectedTypes).not.toContain("character-spam");
      }
    });

    it("detects repeated numbers", () => {
      const result = analyzeMessage({
        author: "number-spammer",
        text: "111111111111111",
        timestamp: TIME + 410,
      });

      expect(result.detectedTypes).toContain("character-spam");
    });

    it("detects repeated consonants", () => {
      const result = analyzeMessage({
        author: "consonant-spammer",
        text: "ББББББББББББ",
        timestamp: TIME + 420,
      });

      expect(result.detectedTypes).toContain("character-spam");
    });
  });

  describe("Spam Detection — edge cases", () => {
    it("does not flag uppercase messages", () => {
      const result = analyzeMessage({
        author: "stress-uppercase",
        text: "СЕГОДНЯ ОЧЕНЬ ХОРОШАЯ ИГРА",
        timestamp: TIME + 1,
      });

      expect(result.isSpam).toBe(false);
    });

    it("does not flag ordinary laughter", () => {
      const result = analyzeMessage({
        author: "stress-laughter",
        text: "АХАХАХАХАХАХАХА",
        timestamp: TIME + 2,
      });

      expect(result.isSpam).toBe(false);
    });

    it("detects repeated characters", () => {
      const result = analyzeMessage({
        author: "stress-char",
        text: "А".repeat(12),
        timestamp: TIME + 3,
      });

      expect(result.detectedTypes).toContain("character-spam");
    });

    it("detects repeated characters separated by spaces", () => {
      const result = analyzeMessage({
        author: "stress-spaced-char",
        text: "А А А А А А А А",
        timestamp: TIME + 4,
      });

      expect(result.detectedTypes).toContain("character-spam");
    });

    it("detects excessive emojis", () => {
      const result = analyzeMessage({
        author: "stress-emojis",
        text: "😂😂😂😂😂😂😂",
        timestamp: TIME + 5,
      });

      expect(result.detectedTypes).toContain("emote-spam");
    });

    it("does not flag one emoji", () => {
      const result = analyzeMessage({
        author: "stress-one-emoji",
        text: "Классная игра 😀",
        timestamp: TIME + 6,
      });

      expect(result.detectedTypes).not.toContain("emote-spam");
    });

    it("does not flag four emojis alone", () => {
      const result = analyzeMessage({
        author: "stress-four-emojis",
        text: "😀😀😀😀",
        timestamp: TIME + 7,
      });

      expect(result.detectedTypes).not.toContain("emote-spam");
    });

    it("does not flag a normal message with several emojis", () => {
      const result = analyzeMessage({
        author: "stress-mixed-emojis",
        text: "Привет всем 😀😀",
        timestamp: TIME + 8,
      });

      expect(result.isSpam).toBe(false);
    });

    it("does not flag two identical messages from one author", () => {
      const text = "Проверка одинакового сообщения";

      analyzeMessage({
        author: "stress-repeat-two",
        text,
        timestamp: TIME + 100,
      });

      const result = analyzeMessage({
        author: "stress-repeat-two",
        text,
        timestamp: TIME + 200,
      });

      expect(result.score).toBe(0);
    });

    it("detects three identical messages from one author", () => {
      const text = "Повтор одного автора";

      let result;

      for (let i = 0; i < 3; i++) {
        result = analyzeMessage({
          author: "stress-repeat-three",
          text,
          timestamp: TIME + 300 + i * 100,
        });
      }

      expect(result!.detectedTypes).toContain("repetition");
      expect(result!.score).toBe(30);
    });

    it("normalizes case and whitespace in repeated messages", () => {
      analyzeMessage({
        author: "stress-normalize-1",
        text: "Всем Привет Сегодня",
        timestamp: TIME + 400,
      });

      const result = analyzeMessage({
        author: "stress-normalize-2",
        text: "всем   привет   сегодня",
        timestamp: TIME + 500,
      });

      expect(result.detectedTypes).toContain("repetition");
    });

    it("does not merge messages with different punctuation", () => {
      analyzeMessage({
        author: "stress-punctuation-1",
        text: "Всем привет сегодня!",
        timestamp: TIME + 600,
      });

      const result = analyzeMessage({
        author: "stress-punctuation-2",
        text: "Всем привет сегодня",
        timestamp: TIME + 700,
      });

      expect(result.score).toBe(0);
    });

    it("does not count repetition outside the 30-second window", () => {
      const text = "Проверка временного окна повторов";

      analyzeMessage({
        author: "stress-expired-1",
        text,
        timestamp: TIME + 800,
      });

      const result = analyzeMessage({
        author: "stress-expired-2",
        text,
        timestamp: TIME + 30_801,
      });

      expect(result.score).toBe(0);
    });

    it("counts repetition at exactly 30 seconds", () => {
      const text = "Проверка границы временного окна";

      analyzeMessage({
        author: "stress-boundary-1",
        text,
        timestamp: TIME + 900,
      });

      const result = analyzeMessage({
        author: "stress-boundary-2",
        text,
        timestamp: TIME + 30_900,
      });

      expect(result.score).toBe(25);
    });

    it("does not flag seven messages as flood", () => {
      let result;

      for (let i = 0; i < 7; i++) {
        result = analyzeMessage({
          author: "stress-flood-seven",
          text: `Уникальное сообщение ${i}`,
          timestamp: TIME + 1000 + i * 100,
        });
      }

      expect(result!.detectedTypes).not.toContain("flood");
    });

    it("flags eight messages as suspicious flood", () => {
      let result;

      for (let i = 0; i < 8; i++) {
        result = analyzeMessage({
          author: "stress-flood-eight",
          text: `Уникальная фраза ${i}`,
          timestamp: TIME + 2000 + i * 100,
        });
      }

      expect(result!.score).toBe(35);
      expect(result!.level).toBe("suspicious");
    });

    it("flags twelve messages as likely spam", () => {
      let result;

      for (let i = 0; i < 12; i++) {
        result = analyzeMessage({
          author: "stress-flood-twelve",
          text: `Отдельный текст ${i}`,
          timestamp: TIME + 3000 + i * 100,
        });
      }

      expect(result!.score).toBe(50);
      expect(result!.level).toBe("likely-spam");
    });

    it("resets flood count outside the 10-second window", () => {
      analyzeMessage({
        author: "stress-flood-expired",
        text: "Первое сообщение",
        timestamp: TIME + 4000,
      });

      const result = analyzeMessage({
        author: "stress-flood-expired",
        text: "Второе сообщение",
        timestamp: TIME + 14_001,
      });

      expect(result.detectedTypes).not.toContain("flood");
    });

    it("tracks flood separately for different authors", () => {
      for (let i = 0; i < 7; i++) {
        analyzeMessage({
          author: "stress-independent-1",
          text: `Первый автор ${i}`,
          timestamp: TIME + 5000 + i * 100,
        });
      }

      const result = analyzeMessage({
        author: "stress-independent-2",
        text: "Сообщение второго автора",
        timestamp: TIME + 5700,
      });

      expect(result.detectedTypes).not.toContain("flood");
    });

    it("ignores empty author", () => {
      const result = analyzeMessage({
        author: "",
        text: "Какое-то сообщение",
        timestamp: TIME + 6000,
      });

      expect(result.isSpam).toBe(false);
      expect(result.score).toBe(0);
    });

    it("ignores empty text", () => {
      const result = analyzeMessage({
        author: "stress-empty-text",
        text: "   ",
        timestamp: TIME + 6001,
      });

      expect(result.isSpam).toBe(false);
      expect(result.score).toBe(0);
    });

    it("combines emote spam and flood signals", () => {
      let result;

      for (let i = 0; i < 8; i++) {
        result = analyzeMessage({
          author: "stress-combined",
          text: "😂😂😂😂😂",
          timestamp: TIME + 7000 + i * 100,
        });
      }

      expect(result!.detectedTypes).toContain("emote-spam");
      expect(result!.detectedTypes).toContain("flood");
      expect(result!.score).toBe(65);
      expect(result!.isSpam).toBe(true);
    });
  });
});
