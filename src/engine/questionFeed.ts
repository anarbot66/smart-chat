
import type { QuestionAnalysis } from "./questions";

export type QuestionRecord = {
  id: number;
  text: string;
  normalizedText: string;
  questionType: NonNullable<QuestionAnalysis["questionType"]>;
  confidence: number;
  authors: string[];
  occurrences: number;
  firstSeenAt: number;
  lastSeenAt: number;
};

const MAX_QUESTIONS = 100;
const MAX_AUTHORS_PER_QUESTION = 20;

const questions = new Map<string, QuestionRecord>();

let nextId = 1;

function normalizeQuestion(text: string): string {
  return text
    .toLowerCase()
    .replace(/[?!.,]+$/u, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function addQuestion(
  author: string,
  text: string,
  analysis: QuestionAnalysis
): QuestionRecord | null {
  if (!analysis.isQuestion || !analysis.questionType) {
    return null;
  }

  const normalizedText = normalizeQuestion(text);

  if (!normalizedText) {
    return null;
  }

  const now = Date.now();
  const existing = questions.get(normalizedText);

  if (existing) {
    existing.occurrences += 1;
    existing.lastSeenAt = now;

    if (
      author &&
      !existing.authors.includes(author) &&
      existing.authors.length < MAX_AUTHORS_PER_QUESTION
    ) {
      existing.authors.push(author);
    }

    existing.confidence = Math.max(
      existing.confidence,
      analysis.confidence
    );

    return { ...existing, authors: [...existing.authors] };
  }

  if (questions.size >= MAX_QUESTIONS) {
    const oldestKey = questions.keys().next().value;

    if (oldestKey !== undefined) {
      questions.delete(oldestKey);
    }
  }

  const record: QuestionRecord = {
    id: nextId++,
    text: text.trim(),
    normalizedText,
    questionType: analysis.questionType,
    confidence: analysis.confidence,
    authors: author ? [author] : [],
    occurrences: 1,
    firstSeenAt: now,
    lastSeenAt: now,
  };

  questions.set(normalizedText, record);

  return { ...record, authors: [...record.authors] };
}

export function getQuestions(): QuestionRecord[] {
  return Array.from(questions.values())
    .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
    .map((question) => ({
      ...question,
      authors: [...question.authors],
    }));
}

export function getQuestionStats() {
  const records = Array.from(questions.values());

  return {
    totalQuestions: records.length,
    totalOccurrences: records.reduce(
      (sum, question) => sum + question.occurrences,
      0
    ),
  };
}

export function clearQuestions(): void {
  questions.clear();
}
