
import { describe, expect, it } from "vitest";
import {
  analyzeMessage,
  resetSpamDetection,
} from "../filters";
import { analyzeQuestion } from "../questions";
import { analyzeHighlight } from "../highlights";

type QueuedMessage = {
  author: string;
  text: string;
  timestamp: number;
  arrivalAt: number;
};

type LoadResult = {
  targetRate: number;
  durationSeconds: number;
  produced: number;
  processed: number;
  dropped: number;
  actualRate: number;
  averageProcessingMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  maxLatencyMs: number;
  maxQueueSize: number;
};

const TEXTS = [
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

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(
    sorted.length - 1,
    Math.ceil(sorted.length * p) - 1
  );

  return sorted[index] ?? 0;
}

function runRealtimeLoadTest(
  targetRate: number,
  durationSeconds: number
): Promise<LoadResult> {
  resetSpamDetection();

  const totalMessages = targetRate * durationSeconds;
  const intervalMs = 1000 / targetRate;

  const queue: QueuedMessage[] = [];
  const latencies: number[] = [];
  const processingTimes: number[] = [];

  let produced = 0;
  let processed = 0;
  let maxQueueSize = 0;

  const startedAt = performance.now();

  return new Promise((resolve) => {
    const timer = setInterval(() => {
      const now = performance.now();
      const elapsed = now - startedAt;

      const dueMessages = Math.min(
        totalMessages,
        Math.floor(elapsed / intervalMs) + 1
      );

      while (produced < dueMessages) {
        const index = produced;

        queue.push({
          author: `viewer_${index % 100}`,
          text: `${TEXTS[index % TEXTS.length]} #${index}`,
          timestamp: 1_000_000 + Math.floor(index * intervalMs),
          arrivalAt: startedAt + index * intervalMs,
        });

        produced++;
      }

      maxQueueSize = Math.max(maxQueueSize, queue.length);

      while (queue.length > 0) {
        const message = queue.shift()!;
        const processingStartedAt = performance.now();

        analyzeMessage(message);
        analyzeQuestion(message.text);
        analyzeHighlight(message);

        const processingFinishedAt = performance.now();

        processingTimes.push(
          processingFinishedAt - processingStartedAt
        );

        latencies.push(
          processingFinishedAt - message.arrivalAt
        );

        processed++;
      }

      if (processed >= totalMessages) {
        clearInterval(timer);

        const finishedAt = performance.now();
        const actualDurationMs = finishedAt - startedAt;

        resolve({
          targetRate,
          durationSeconds,
          produced,
          processed,
          dropped: produced - processed,
          actualRate: processed / (actualDurationMs / 1000),
          averageProcessingMs:
            processingTimes.reduce((sum, value) => sum + value, 0) /
            processingTimes.length,
          p95LatencyMs: percentile(latencies, 0.95),
          p99LatencyMs: percentile(latencies, 0.99),
          maxLatencyMs: Math.max(...latencies),
          maxQueueSize,
        });
      }
    }, 1);
  });
}

describe("Smart Chat — Realtime Load Tests", () => {
  it(
    "handles 500 messages/sec for 60 seconds",
    async () => {
      const result = await runRealtimeLoadTest(500, 60);

      console.log("\n========== REALTIME LOAD TEST ==========");
      console.table({
        targetRate: result.targetRate,
        durationSeconds: result.durationSeconds,
        produced: result.produced,
        processed: result.processed,
        dropped: result.dropped,
        actualRate: result.actualRate.toFixed(2),
        averageProcessingMs:
          result.averageProcessingMs.toFixed(4),
        p95LatencyMs: result.p95LatencyMs.toFixed(3),
        p99LatencyMs: result.p99LatencyMs.toFixed(3),
        maxLatencyMs: result.maxLatencyMs.toFixed(3),
        maxQueueSize: result.maxQueueSize,
      });

      expect(result.produced).toBe(30000);
      expect(result.processed).toBe(30000);
      expect(result.dropped).toBe(0);
      expect(result.maxQueueSize).toBeGreaterThan(0);
    },
    70_000
  );
});
