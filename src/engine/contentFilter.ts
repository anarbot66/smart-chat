
export type ContentMatchMode = "contains" | "whole-word";

export type ContentFilterRule = {
  id: string;
  value: string;
  matchMode: ContentMatchMode;
};

export type ContentFilterResult = {
  isBlocked: boolean;
  matchedRules: ContentFilterRule[];
};

function normalize(value: string): string {
  return value.normalize("NFKC").toLowerCase().trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesRule(
  message: string,
  rule: ContentFilterRule
): boolean {
  const value = normalize(rule.value);

  if (!value) {
    return false;
  }

  if (rule.matchMode === "contains") {
    return message.includes(value);
  }

  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}_])${escapeRegExp(value)}(?![\\p{L}\\p{N}_])`,
    "u"
  );

  return pattern.test(message);
}

export function filterContent(
  message: string,
  rules: readonly ContentFilterRule[]
): ContentFilterResult {
  const normalizedMessage = normalize(message);

  if (!normalizedMessage || rules.length === 0) {
    return {
      isBlocked: false,
      matchedRules: [],
    };
  }

  const matchedRules = rules.filter((rule) =>
    matchesRule(normalizedMessage, rule)
  );

  return {
    isBlocked: matchedRules.length > 0,
    matchedRules,
  };
}
