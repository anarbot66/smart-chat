
import {
  analyzeMessage,
  type MessageInput,
  type MessageAnalysis,
} from "./filters";

import {
  analyzeQuestion,
  type QuestionAnalysis,
} from "./questions";

import {
  analyzeHighlight,
  type HighlightResult,
} from "./highlights";

export type FullMessageAnalysis = {
  spam: MessageAnalysis;
  question: QuestionAnalysis;
  highlight: HighlightResult;
};

export function analyzeChatMessage(
  message: MessageInput
): FullMessageAnalysis {
  const question = analyzeQuestion(message.text);

  return {
    spam: analyzeMessage(message),
    question,
    highlight: analyzeHighlight(
      {
        author: message.author,
        text: message.text,
      },
      question
    ),
  };
}
