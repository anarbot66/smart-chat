
import {
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

import {
  analyzeRepeat,
  resetRepeatGuard,
} from "../repeatGuard";

describe("Repeat Guard", () => {
  const baseTime = 1_000_000;

  beforeEach(() => {
    resetRepeatGuard();
  });

  it("does not flag the first message", () => {
    const result = analyzeRepeat(
      "ZLOYn",
      "@ZLOYn когда ирл будет?",
      baseTime
    );

    expect(result.count).toBe(1);
    expect(result.status).toBe("normal");
    expect(result.isSpam).toBe(false);
  });

  it("marks the second identical message for observation", () => {
    analyzeRepeat("ZLOYn", "Когда ирл будет?", baseTime);

    const result = analyzeRepeat(
      "ZLOYn",
      "Когда ирл будет?",
      baseTime + 2_000
    );

    expect(result.count).toBe(2);
    expect(result.status).toBe("watch");
    expect(result.isSpam).toBe(false);
  });

  it("marks the third identical message as suspicious", () => {
    analyzeRepeat("ZLOYn", "Когда ирл будет?", baseTime);
    analyzeRepeat("ZLOYn", "Когда ирл будет?", baseTime + 2_000);

    const result = analyzeRepeat(
      "ZLOYn",
      "Когда ирл будет?",
      baseTime + 4_000
    );

    expect(result.count).toBe(3);
    expect(result.status).toBe("suspicious");
    expect(result.isSpam).toBe(false);
  });

  it("marks the fourth identical message as spam", () => {
    analyzeRepeat("ZLOYn", "Когда ирл будет?", baseTime);
    analyzeRepeat("ZLOYn", "Когда ирл будет?", baseTime + 2_000);
    analyzeRepeat("ZLOYn", "Когда ирл будет?", baseTime + 4_000);

    const result = analyzeRepeat(
      "ZLOYn",
      "Когда ирл будет?",
      baseTime + 6_000
    );

    expect(result.count).toBe(4);
    expect(result.status).toBe("spam");
    expect(result.isSpam).toBe(true);
  });

  it("does not combine messages from different authors", () => {
    analyzeRepeat("user-1", "Привет всем", baseTime);

    const result = analyzeRepeat(
      "user-2",
      "Привет всем",
      baseTime + 1_000
    );

    expect(result.count).toBe(1);
    expect(result.isSpam).toBe(false);
  });

  it("normalizes case and whitespace", () => {
    analyzeRepeat("ZLOYn", "Когда ирл будет?", baseTime);

    const result = analyzeRepeat(
      "zloyn",
      "  КОГДА   ИРЛ БУДЕТ?  ",
      baseTime + 1_000
    );

    expect(result.count).toBe(2);
    expect(result.status).toBe("watch");
  });

  it("resets the counter after 30 seconds without repetition", () => {
    analyzeRepeat("user-1", "Одинаковое сообщение", baseTime);

    const result = analyzeRepeat(
      "user-1",
      "Одинаковое сообщение",
      baseTime + 31_000
    );

    expect(result.count).toBe(1);
    expect(result.status).toBe("normal");
  });

  it("expires old entries after 60 seconds", () => {
    analyzeRepeat("user-1", "Старое сообщение", baseTime);

    const result = analyzeRepeat(
      "user-2",
      "Новое сообщение",
      baseTime + 61_000
    );

    expect(result.count).toBe(1);
    expect(result.isSpam).toBe(false);
  });
});
