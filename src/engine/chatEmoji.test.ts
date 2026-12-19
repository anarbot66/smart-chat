import { describe, expect, it } from "vitest";
import { removeEmoji } from "./chatEmoji";

describe("removeEmoji", () => {
  it("removes joined, modified, flag and keycap emoji", () => {
    expect(removeEmoji("Hi 👩🏽‍💻 🇬🇧 1️⃣ chat")).toBe("Hi    chat");
  });

  it("keeps ordinary text and numbers on repeated calls", () => {
    expect(removeEmoji("hello 123")).toBe("hello 123");
    expect(removeEmoji("hello 🙂")).toBe("hello ");
    expect(removeEmoji("hello 🙂")).toBe("hello ");
  });
});
