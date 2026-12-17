
import { describe, expect, it } from "vitest";
import { detectUserRoles } from "../userRoles";

describe("User Roles Detection", () => {
  it("detects moderator", () => {
    const result = detectUserRoles([
      'Значок «Модератор»',
    ]);

    expect(result.isModerator).toBe(true);
  });

  it("detects VIP", () => {
    const result = detectUserRoles([
      'Значок «VIP»',
    ]);

    expect(result.isVip).toBe(true);
  });

  it("detects broadcaster", () => {
    const result = detectUserRoles([
      'Значок «Broadcaster»',
    ]);

    expect(result.isBroadcaster).toBe(true);
  });

  it("detects staff", () => {
    const result = detectUserRoles([
      'Twitch Staff',
    ]);

    expect(result.isStaff).toBe(true);
  });

  it("detects bot", () => {
    const result = detectUserRoles([
      'Bot Badge',
    ]);

    expect(result.isBot).toBe(true);
  });

  it("detects multiple roles", () => {
    const result = detectUserRoles([
      'Значок «Модератор»',
      'Значок «VIP»',
    ]);

    expect(result.roles).toContain("moderator");
    expect(result.roles).toContain("vip");
  });

  it("ignores unrelated badges", () => {
    const result = detectUserRoles([
      'Значок «Итоги на Twitch — 2025»',
    ]);

    expect(result.roles).toEqual([]);
  });

  it("returns empty roles for empty input", () => {
    const result = detectUserRoles([]);

    expect(result.roles).toEqual([]);
  });
});
