
import { analyzeQuestion } from "./questions";
import type { QuestionAnalysis } from "./questions";

export type HighlightType =
  | "question"
  | "useful"
  | "reaction"
  | "important";

export type HighlightInput = {
  author: string;
  text: string;
};

export type HighlightResult = {
  types: HighlightType[];
  score: number;
  reasons: string[];
};

const USEFUL_PATTERNS = [
  /(?:^|[^\p{L}])(?:советую|рекомендую|попробуй|попробуйте)(?=$|[^\p{L}])/iu,
  /(?:^|[^\p{L}])(?:нужно|надо|стоит)(?=$|[^\p{L}]).{0,50}(?:сделать|попробовать|нажать|включить)/iu,
  /(?:^|[^\p{L}])(?:потому что|дело в том|это значит|объясню)(?=$|[^\p{L}])/iu,
  /(?:^|[^\p{L}])(?:нажми|нажмите|открой|откройте|выбери|выберите)(?=$|[^\p{L}])/iu,
  /(?:^|[^\p{L}])(?:сначала|затем|после этого|в итоге)(?=$|[^\p{L}])/iu,
];

const REACTION_PATTERNS = [
  /^(?:ах){2,}[а-яё]*[!?.\s]*$/iu,
  /^(?:ха){2,}[а-яё]*[!?.\s]*$/iu,
  /^(лол+|кек+|ору+|имба+)[!?.\s]*$/iu,
  /^(ого+|вау+|жесть|круто|невероятно|капец)[!?.\s]*$/iu,
  /^(да+|нет+|оо+|аа+)[!?.\s]*$/iu,
];

const IMPORTANT_PATTERNS = [
  /(?:^|[^\p{L}])(?:внимание|важно|осторожно|предупреждение)(?=$|[^\p{L}])/iu,
  /(?:^|[^\p{L}])(?:таймкод|момент на)(?=$|[^\p{L}])/iu,
  /(?:^|[^\p{L}])(?:победа|поражение|финал|результат матча)(?=$|[^\p{L}])/iu,
    /(?:^|[^\p{L}])(?:сервер упал|сервер отключился|стрим отключился|технические проблемы)(?=$|[^\p{L}])/iu,
];

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}


export function analyzeHighlight(
  message: HighlightInput,
  questionAnalysis?: QuestionAnalysis
): HighlightResult {
  const text = message.text.trim();
  const types: HighlightType[] = [];
  const reasons: string[] = [];

  if (!text || !message.author.trim()) {
    return { types, score: 0, reasons };
  }

  const question =
    questionAnalysis ?? analyzeQuestion(text);

  if (question.isQuestion) {
    types.push("question");
    reasons.push("Detected question or request");
  }

  if (matchesAny(text, USEFUL_PATTERNS)) {
    types.push("useful");
    reasons.push("Potentially useful information");
  }

  if (matchesAny(text, REACTION_PATTERNS)) {
    types.push("reaction");
    reasons.push("Emotional chat reaction");
  }

  if (matchesAny(text, IMPORTANT_PATTERNS)) {
    types.push("important");
    reasons.push("Potentially important information");
  }

  const weights: Record<HighlightType, number> = {
    question: 30,
    useful: 35,
    reaction: 10,
    important: 40,
  };

  const score = Math.min(
    100,
    types.reduce((total, type) => total + weights[type], 0)
  );

  return { types, score, reasons };
}

