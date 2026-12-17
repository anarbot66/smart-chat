
import { describe, expect, it } from "vitest";
import {
  analyzeMessage,
  resetSpamDetection,
} from "../filters";
import { analyzeQuestion } from "../questions";
import { analyzeHighlight } from "../highlights";

type LoadResult = {
  targetRate: number;
  totalMessages: number;
  durationMs: number;
  messagesPerSecond: number;
  averageMs: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
};

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.ceil(sorted.length * p) - 1
  );

  return sorted[index] ?? 0;
}

function createMessage(index: number, rate: number) {
  const texts = [
    "Почему ты сегодня не играешь?",
    "Сегодня отличный стрим",
    "Советую попробовать другую настройку",
    "АХАХАХАХА",
    "Внимание, сервер отключился",
    "Кто-нибудь знает ответ?",
    "Го катку после стрима",
    "Сейчас будет интересный момент",
    "Покажи свои настройки",
    "Какой у тебя ранг?",
  ];

  return {
    author: `viewer_${index % 100}`,
    text: `${texts[index % texts.length]} #${index}`,
    timestamp: 1_000_000 + Math.floor(index * 1000 / rate),
  };
}

function runLoadTest(
  targetRate: number,
  durationSeconds = 30
): LoadResult {
  resetSpamDetection();

  const totalMessages = targetRate * durationSeconds;
  const processingTimes: number[] = [];

  const startedAt = performance.now();

  for (let i = 0; i < totalMessages; i++) {
    const message = createMessage(i, targetRate);

    const messageStartedAt = performance.now();

    analyzeMessage(message);
    analyzeQuestion(message.text);
    analyzeHighlight(message);

    processingTimes.push(
      performance.now() - messageStartedAt
    );
  }

  const durationMs = performance.now() - startedAt;

  return {
    targetRate,
    totalMessages,
    durationMs,
    messagesPerSecond:
      totalMessages / (durationMs / 1000),
    averageMs:
      processingTimes.reduce((sum, value) => sum + value, 0) /
      processingTimes.length,
    p95Ms: percentile(processingTimes, 0.95),
    p99Ms: percentile(processingTimes, 0.99),
    maxMs: Math.max(...processingTimes),
  };
}

describe("Smart Chat — Load Tests", () => {
  it("measures performance at different message rates", () => {
    const rates = [100, 250, 500];
    const results: LoadResult[] = [];

    for (const rate of rates) {
      const result = runLoadTest(rate);

      results.push(result);

      console.log(`\n--- LOAD TEST: ${rate} messages/sec ---`);
      console.log({
        messages: result.totalMessages,
        durationMs: result.durationMs.toFixed(2),
        actualMessagesPerSecond:
          result.messagesPerSecond.toFixed(2),
        averageMs: result.averageMs.toFixed(4),
        p95Ms: result.p95Ms.toFixed(4),
        p99Ms: result.p99Ms.toFixed(4),
        maxMs: result.maxMs.toFixed(4),
      });
    }

    console.log("\n========== LOAD TEST SUMMARY ==========");

    console.table(
      results.map((result) => ({
        target: result.targetRate,
        messages: result.totalMessages,
        actualPerSecond: result.messagesPerSecond.toFixed(2),
        averageMs: result.averageMs.toFixed(4),
        p95Ms: result.p95Ms.toFixed(4),
        p99Ms: result.p99Ms.toFixed(4),
        maxMs: result.maxMs.toFixed(4),
      }))
    );

    expect(results).toHaveLength(3);
    expect(
      results.every((result) => result.totalMessages > 0)
    ).toBe(true);
  });
});
