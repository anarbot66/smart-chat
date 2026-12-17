
import { describe, expect, it } from "vitest";
import {
  filterContent,
  type ContentFilterRule,
} from "../contentFilter";

describe("Content Filter", () => {
  const rules: ContentFilterRule[] = [
    {
      id: "1",
      value: "спойлер",
      matchMode: "contains",
    },
    {
      id: "2",
      value: "реклама",
      matchMode: "whole-word",
    },
    {
      id: "3",
      value: "777",
      matchMode: "contains",
    },
    {
      id: "4",
      value: "!!!",
      matchMode: "contains",
    },
  ];

  it("blocks a message containing a forbidden word", () => {
    const result = filterContent(
      "Это большой спойлер!",
      rules
    );

    expect(result.isBlocked).toBe(true);
    expect(result.matchedRules).toHaveLength(1);
  });

  it("ignores letter case", () => {
    const result = filterContent(
      "СПОЙЛЕР",
      rules
    );

    expect(result.isBlocked).toBe(true);
  });

  it("blocks messages containing numbers", () => {
    const result = filterContent(
      "У меня 777 очков",
      rules
    );

    expect(result.isBlocked).toBe(true);
  });

  it("blocks messages containing symbols", () => {
    const result = filterContent(
      "Ну ты даёшь!!!",
      rules
    );

    expect(result.isBlocked).toBe(true);
  });

  it("supports whole-word matching", () => {
    const blocked = filterContent(
      "Это реклама канала",
      rules
    );

    const allowed = filterContent(
      "Рекламировать ничего не буду",
      rules
    );

    expect(blocked.isBlocked).toBe(true);
    expect(allowed.isBlocked).toBe(false);
  });

  it("does not block unrelated messages", () => {
    const result = filterContent(
      "Хорошая игра, отличный матч!",
      rules
    );

    expect(result.isBlocked).toBe(false);
    expect(result.matchedRules).toHaveLength(0);
  });

  it("ignores empty rules", () => {
    const result = filterContent("Привет", [
      {
        id: "5",
        value: "   ",
        matchMode: "contains",
      },
    ]);

    expect(result.isBlocked).toBe(false);
  });

  it("supports multiple matching rules", () => {
    const result = filterContent(
      "Спойлер 777!!!",
      rules
    );

    expect(result.isBlocked).toBe(true);
    expect(result.matchedRules).toHaveLength(3);
  });
});
