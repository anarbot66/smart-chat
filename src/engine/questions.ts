
export type QuestionType =
  | "direct"
  | "implicit"
  | "request"
  | null;

export type QuestionAnalysis = {
  isQuestion: boolean;
  confidence: number;
  questionType: QuestionType;
};

const DIRECT_PATTERNS = [
  /^(кто|что|где|куда|откуда|когда|почему|зачем|как|какой|какая|какие|какое|чей|чья|чьё|чьи|сколько)\s+\S+/iu,
];

const REQUEST_PATTERNS = [
  /^(покажи|расскажи|объясни|скажи|ответь|включи|выключи|поставь|запусти|сыграй|попробуй|посмотри|прочитай|подскажи|скинь|дай|помоги|назови|напиши|предложи)(?=\s|$|[?!,.])/iu,
  /^(можешь|можете|мог бы|могла бы|не мог бы|не могла бы)\s+/iu,
  /^(а\s+)?можно\s+(ли\s+)?[\p{L}-]+(?:ть|ти|чь)(?=\s|$|[?!,.])/iu,
];

const IMPLICIT_PATTERNS = [
  /^(а\s+)?(ты|вы)\s+.+\s+(будешь|будете|будет|играешь|играете|играет|сделаешь|сделаете|сможешь|сможете|можешь|можете|знаешь|знаете|смотрел|смотрела|смотрели|смотришь|собираешься|планируешь)(?=\s|$|[?!,.])/iu,

  /^(а\s+)?(ты|вы)\s+(сегодня|завтра|сейчас|потом|уже|ещё)\s+.+/iu,

  /^(а\s+)?(ты|вы)\s+.+\s+(ли)(?=\s|$|[?!,.])/iu,

  /^(а\s+)?интересно\s+(кто|что|где|куда|когда|почему|зачем|как|какой|какая|какие|сколько)\b/iu,
  /^(а\s+)?интересно,\s+(ты|вы)\b/iu,
  /^хотелось бы знать,\s+/iu,

  /^(а\s+)?(ты|вы)\s+(смотрел|смотрела|смотрели|видел|видела|видели|слышал|слышала|слышали|пробовал|пробовала|играл|играла|играли|знаешь|знали|помнишь|слышишь)(?=\s|$|[?!,.])/iu,
];

const SINGLE_WORD_QUESTION_PATTERNS = [
  /^(кто|что|где|куда|откуда|когда|почему|зачем|как|какой|какая|какие|какое|чей|чья|чьё|чьи|сколько)\?+$/iu,
];

const SHORT_ADDRESS_PATTERNS = [
  /^(алло|ау|эй|народ|ребят|ребята|чат|брат|братишка|бро|друзья)\s*[!?.,]*$/iu,
];

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

function matchesAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((pattern) => pattern.test(text));
}

function startsWithLaughter(text: string): boolean {
  return /^(?:ха){2,}|^(?:хе){2,}|^(?:хи){2,}|^(?:ах){2,}/iu.test(text);
}

function result(
  isQuestion: boolean,
  confidence = 0,
  questionType: QuestionType = null
): QuestionAnalysis {
  return { isQuestion, confidence, questionType };
}

export function analyzeQuestion(text: string): QuestionAnalysis {
  const normalized = normalizeText(text);

  if (!normalized || normalized.length < 3) {
    return result(false);
  }

  if (startsWithLaughter(normalized)) {
    return result(false);
  }

  // Короткие обращения не являются вопросами.
  if (matchesAny(normalized, SHORT_ADDRESS_PATTERNS)) {
    return result(false);
  }

  // Сначала проверяем полноценные вопросы.
  if (matchesAny(normalized, DIRECT_PATTERNS)) {
    // "Какой ... веселый" — часто оценочное высказывание.
    if (
      /^какой\s+.+\s+(веселый|весёлая|смешной|смешная|красивый|красивая|милый|милая)[.!)]*$/iu.test(
        normalized
      )
    ) {
      return result(false);
    }

    return result(true, 90, "direct");
  }

  if (matchesAny(normalized, SINGLE_WORD_QUESTION_PATTERNS)) {
    return result(true, 90, "direct");
  }

  // Просьбы и команды.
  if (matchesAny(normalized, REQUEST_PATTERNS)) {
    return result(true, 85, "request");
  }

  if (matchesAny(normalized, IMPLICIT_PATTERNS)) {
    return result(true, 75, "implicit");
  }

  // Общий fallback для вопросительного знака.
  // Не срабатывает на короткие обращения.
  if (/\?\s*["»')\]]*\s*$/u.test(normalized)) {
    return result(true, 85, "direct");
  }

  return result(false);
}
