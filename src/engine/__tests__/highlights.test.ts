
import { describe, expect, it } from "vitest";
import { analyzeHighlight } from "../highlights";

describe("Highlight Detection", () => {
  it("detects questions", () => {
    const result = analyzeHighlight({
      author: "viewer1",
      text: "Почему ты сегодня не стримил?",
    });

    expect(result.types).toContain("question");
  });

  it("detects useful advice", () => {
    const result = analyzeHighlight({
      author: "viewer2",
      text: "Советую попробовать другую настройку",
    });

    expect(result.types).toContain("useful");
  });

  it("detects emotional reactions", () => {
    const result = analyzeHighlight({
      author: "viewer3",
      text: "АХАХАХА",
    });

    expect(result.types).toContain("reaction");
  });

  it("detects important information", () => {
    const result = analyzeHighlight({
      author: "viewer4",
      text: "Внимание, сервер упал",
    });

    expect(result.types).toContain("important");
  });

  it("does not classify ordinary messages", () => {
    const result = analyzeHighlight({
      author: "viewer5",
      text: "Сегодня хорошая погода",
    });

    expect(result.types).toHaveLength(0);
    expect(result.score).toBe(0);
  });

  it("does not classify empty messages", () => {
    const result = analyzeHighlight({
      author: "viewer6",
      text: "",
    });

    expect(result.types).toHaveLength(0);
    expect(result.score).toBe(0);
  });

  it("combines multiple highlight types", () => {
    const result = analyzeHighlight({
      author: "viewer7",
      text: "Внимание, почему сервер упал?",
    });

    expect(result.types).toContain("question");
    expect(result.types).toContain("important");
    expect(result.score).toBe(70);
  });
});
