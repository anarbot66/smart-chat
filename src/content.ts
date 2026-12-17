
import { analyzeChatMessage } from "./engine/analyzer";

import {
  addQuestion,
  getQuestions,
  getQuestionStats,
} from "./engine/questionFeed";

import {
  detectUserRoles,
  type UserRole,
} from "./engine/userRoles";

import {
  analyzeRepeat,
  type RepeatAnalysis,
} from "./engine/repeatGuard";

import {
  filterContent,
  type ContentFilterRule,
} from "./engine/contentFilter";

type ChatMessage = {
  author: string;
  text: string;
  element: HTMLElement;
  authorElement: HTMLElement;
  timestamp: number;
};

type Mode = "clean" | "smart" | "highlight";

type Filters = {
  spam: boolean;
  questions: boolean;
  highlights: boolean;
  hideSpammers: boolean;
};

type UserRolesSettings = {
  enabled: boolean;
  broadcaster: boolean;
  moderator: boolean;
  vip: boolean;
  staff: boolean;
  bot: boolean;
};

type ChatSettings = {
  mode: Mode;
  filters: Filters;
  roles: UserRolesSettings;
};

type MessageAnalysis = ReturnType<typeof analyzeChatMessage>;

type HighlightType =
  | "important"
  | "question"
  | "useful"
  | "reaction";

const DEFAULT_ROLES: UserRolesSettings = {
  enabled: true,
  broadcaster: true,
  moderator: true,
  vip: true,
  staff: true,
  bot: true,
};

const DEFAULT_SETTINGS: ChatSettings = {
  mode: "smart",
  filters: {
    spam: true,
    questions: true,
    highlights: true,
    hideSpammers: false,
  },
  roles: DEFAULT_ROLES,
};

const MESSAGE_SELECTOR = '[data-a-target="chat-line-message"]';

const HIDDEN_SPAM_CLASS = "smart-chat-hidden-spam";
const HIDDEN_CONTENT_CLASS = "smart-chat-hidden-content";

const HIGHLIGHT_CLASS = "smart-chat-highlight";
const HIGHLIGHT_ATTRIBUTE = "data-smart-chat-highlight";

const ROLE_BADGE_ATTRIBUTE = "data-smart-chat-role";
const ROLE_HIGHLIGHT_CLASS = "smart-chat-role-highlight";
const ROLE_HIGHLIGHT_ATTRIBUTE = "data-smart-chat-role-highlight";

const REPEAT_BADGE_ATTRIBUTE = "data-smart-chat-repeat";

const STYLE_ID = "smart-chat-styles";

const CONTENT_RULES_STORAGE_KEY = "smart-chat-content-rules";

const processedMessages = new WeakMap<HTMLElement, string>();
const messageAnalyses = new WeakMap<HTMLElement, MessageAnalysis>();
const repeatAnalyses = new WeakMap<HTMLElement, RepeatAnalysis>();

const messageFirstSeenSequence = new WeakMap<HTMLElement, number>();
const spamAuthorFlaggedAt = new Map<string, number>();

let messageSequence = 0;

let observer: MutationObserver | null = null;
let initialized = false;

let settings: ChatSettings = DEFAULT_SETTINGS;
let contentRules: ContentFilterRule[] = [];

const ROLE_LABELS: Record<UserRole, string> = {
  broadcaster: "STREAMER",
  moderator: "MOD",
  vip: "VIP",
  staff: "STAFF",
  bot: "BOT",
};

function normalizeAuthor(author: string): string {
  return author.trim().toLowerCase();
}

function isValidMode(value: unknown): value is Mode {
  return (
    value === "clean" ||
    value === "smart" ||
    value === "highlight"
  );
}

function normalizeSettings(value: unknown): ChatSettings {
  if (!value || typeof value !== "object") {
    return DEFAULT_SETTINGS;
  }

  const data = value as Partial<ChatSettings>;

  const savedFilters = data.filters;
  const savedRoles = data.roles;

  return {
    mode: isValidMode(data.mode) ? data.mode : "smart",

    filters: {
      spam: savedFilters?.spam ?? true,
      questions: savedFilters?.questions ?? true,
      highlights: savedFilters?.highlights ?? true,
      hideSpammers: savedFilters?.hideSpammers ?? false,
    },

    roles: {
      enabled: savedRoles?.enabled ?? true,
      broadcaster: savedRoles?.broadcaster ?? true,
      moderator: savedRoles?.moderator ?? true,
      vip: savedRoles?.vip ?? true,
      staff: savedRoles?.staff ?? true,
      bot: savedRoles?.bot ?? true,
    },
  };
}

/* Content Rules */

function normalizeContentRules(
  value: unknown
): ContentFilterRule[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((rule): rule is ContentFilterRule => {
    return (
      rule !== null &&
      typeof rule === "object" &&
      typeof rule.id === "string" &&
      typeof rule.value === "string" &&
      rule.value.trim().length > 0 &&
      (rule.matchMode === "contains" ||
        rule.matchMode === "whole-word")
    );
  });
}

/* Styles */

function injectStyles(): void {
  if (document.getElementById(STYLE_ID)) return;

  const style = document.createElement("style");
  style.id = STYLE_ID;

  style.textContent = `
    /* Spam filtering */

    .${HIDDEN_SPAM_CLASS} {
      display: none !important;
    }

    /* Custom content filtering */

    .${HIDDEN_CONTENT_CLASS} {
      display: none !important;
    }

    /* Highlight base */

    .${HIGHLIGHT_CLASS} {
      box-shadow: inset 3px 0 0 transparent !important;
      transition:
        background-color 160ms ease,
        box-shadow 160ms ease;
    }

    /* Important */

    .${HIGHLIGHT_CLASS}[${HIGHLIGHT_ATTRIBUTE}="important"] {
      background-color: rgba(224, 178, 76, 0.10) !important;
      box-shadow: inset 3px 0 0 #d9aa45 !important;
    }

    /* Questions */

    .${HIGHLIGHT_CLASS}[${HIGHLIGHT_ATTRIBUTE}="question"] {
      background-color: rgba(85, 155, 255, 0.09) !important;
      box-shadow: inset 3px 0 0 #5798ed !important;
    }

    /* Useful messages */

    .${HIGHLIGHT_CLASS}[${HIGHLIGHT_ATTRIBUTE}="useful"] {
      background-color: rgba(220, 220, 220, 0.07) !important;
      box-shadow: inset 3px 0 0 #b8b8b8 !important;
    }

    /* Reactions */

    .${HIGHLIGHT_CLASS}[${HIGHLIGHT_ATTRIBUTE}="reaction"] {
      background-color: rgba(164, 120, 255, 0.09) !important;
      box-shadow: inset 3px 0 0 #a47aff !important;
    }

    /* Role message highlights */

    .${ROLE_HIGHLIGHT_CLASS} {
      transition:
        background-color 160ms ease,
        box-shadow 160ms ease;
    }

    /* Moderator — green */

    .${ROLE_HIGHLIGHT_CLASS}[${ROLE_HIGHLIGHT_ATTRIBUTE}="moderator"] {
      background-color: rgba(55, 190, 125, 0.10) !important;
      box-shadow: inset 3px 0 0 #42c98a !important;
    }

    /* VIP — pink */

    .${ROLE_HIGHLIGHT_CLASS}[${ROLE_HIGHLIGHT_ATTRIBUTE}="vip"] {
      background-color: rgba(242, 112, 166, 0.10) !important;
      box-shadow: inset 3px 0 0 #ec78aa !important;
    }

    /* Bot — cyan */

    .${ROLE_HIGHLIGHT_CLASS}[${ROLE_HIGHLIGHT_ATTRIBUTE}="bot"] {
      background-color: rgba(55, 185, 210, 0.10) !important;
      box-shadow: inset 3px 0 0 #42b9d2 !important;
    }

    /* User roles */

    [${ROLE_BADGE_ATTRIBUTE}] {
      display: inline-flex !important;
      align-items: center;
      vertical-align: middle;
      margin-left: 5px;
      padding: 2px 5px;
      border-radius: 4px;
      font-size: 9px;
      font-weight: 750;
      line-height: 1.3;
      letter-spacing: 0.35px;
      white-space: nowrap;
      pointer-events: none;
    }

    [${ROLE_BADGE_ATTRIBUTE}="broadcaster"] {
      color: #e6b95c;
      background: rgba(230, 185, 92, 0.15);
    }

    [${ROLE_BADGE_ATTRIBUTE}="moderator"] {
      color: #65d69a;
      background: rgba(65, 190, 125, 0.15);
    }

    [${ROLE_BADGE_ATTRIBUTE}="vip"] {
      color: #c29aff;
      background: rgba(164, 120, 255, 0.16);
    }

    [${ROLE_BADGE_ATTRIBUTE}="staff"] {
      color: #ed8cbd;
      background: rgba(237, 140, 189, 0.15);
    }

    [${ROLE_BADGE_ATTRIBUTE}="bot"] {
      color: #73baff;
      background: rgba(80, 155, 255, 0.15);
    }

    /* Repeat Guard */

    [${REPEAT_BADGE_ATTRIBUTE}] {
      display: inline-flex !important;
      align-items: center;
      vertical-align: middle;
      margin-left: 5px;
      padding: 2px 5px;
      border-radius: 4px;
      font-size: 9px;
      font-weight: 750;
      line-height: 1.3;
      letter-spacing: 0.25px;
      white-space: nowrap;
      pointer-events: none;
    }

    [${REPEAT_BADGE_ATTRIBUTE}="watch"] {
      color: #b8b8b8;
      background: rgba(180, 180, 180, 0.13);
    }

    [${REPEAT_BADGE_ATTRIBUTE}="suspicious"] {
      color: #e6a04b;
      background: rgba(230, 160, 75, 0.15);
    }

    [${REPEAT_BADGE_ATTRIBUTE}="spam"] {
      color: #ff6b6b;
      background: rgba(255, 75, 75, 0.15);
    }
  `;

  (document.head || document.documentElement).appendChild(style);
}

function getEnabledCategories() {
  const { mode, filters } = settings;

  return {
    spam:
      filters.spam &&
      (mode === "clean" || mode === "smart"),

    questions:
      filters.questions &&
      (mode === "smart" || mode === "highlight"),

    highlights:
      filters.highlights &&
      (mode === "smart" || mode === "highlight"),
  };
}

function getHighlightType(
  types: string[]
): HighlightType | null {
  const priority: HighlightType[] = [
    "important",
    "question",
    "useful",
    "reaction",
  ];

  return priority.find((type) => types.includes(type)) ?? null;
}

/* Spam User Tracking */

function registerSpamAuthor(
  author: string,
  element: HTMLElement
): void {
  const normalizedAuthor = normalizeAuthor(author);

  if (!normalizedAuthor) return;

  if (spamAuthorFlaggedAt.has(normalizedAuthor)) {
    return;
  }

  const sequence = messageFirstSeenSequence.get(element);

  if (sequence === undefined) return;

  spamAuthorFlaggedAt.set(normalizedAuthor, sequence);

  console.info(
    `[Smart Chat] User marked as SPAM: ${normalizedAuthor} (sequence: ${sequence})`
  );
}

function isSpamAuthorMessage(message: ChatMessage): boolean {
  if (!settings.filters.hideSpammers) {
    return false;
  }

  const normalizedAuthor = normalizeAuthor(message.author);

  const flaggedAt = spamAuthorFlaggedAt.get(normalizedAuthor);

  if (flaggedAt === undefined) {
    return false;
  }

  const messageSequenceNumber =
    messageFirstSeenSequence.get(message.element);

  if (messageSequenceNumber === undefined) {
    return false;
  }

  return messageSequenceNumber > flaggedAt;
}

function applyMessageVisibility(
  message: ChatMessage,
  analysis: MessageAnalysis
): void {
  const enabled = getEnabledCategories();

  const isIndividualSpam =
    enabled.spam && analysis.spam.isSpam;

  const isSpammerMessage = isSpamAuthorMessage(message);

  const contentFilterResult = filterContent(
    message.text,
    contentRules
  );

  message.element.classList.toggle(
    HIDDEN_SPAM_CLASS,
    isIndividualSpam || isSpammerMessage
  );

  message.element.classList.toggle(
    HIDDEN_CONTENT_CLASS,
    contentFilterResult.isBlocked
  );
}

/* Highlights */

function applyMessageHighlight(
  element: HTMLElement,
  analysis: MessageAnalysis
): void {
  const enabled = getEnabledCategories();

  if (!enabled.highlights) {
    element.classList.remove(HIGHLIGHT_CLASS);
    element.removeAttribute(HIGHLIGHT_ATTRIBUTE);
    return;
  }

  const highlightType = getHighlightType(
    analysis.highlight.types
  );

  if (!highlightType) {
    element.classList.remove(HIGHLIGHT_CLASS);
    element.removeAttribute(HIGHLIGHT_ATTRIBUTE);
    return;
  }

  element.classList.add(HIGHLIGHT_CLASS);
  element.setAttribute(HIGHLIGHT_ATTRIBUTE, highlightType);
}

/* User Roles */

function applyUserRoles(message: ChatMessage): UserRole[] {
  const container = message.authorElement.parentElement;

  if (!container) return [];

  if (!settings.roles.enabled) {
    container
      .querySelectorAll<HTMLElement>(`[${ROLE_BADGE_ATTRIBUTE}]`)
      .forEach((badge) => badge.remove());

    return [];
  }

  const badgeImages = [
    ...message.element.querySelectorAll<HTMLImageElement>(
      'button[data-a-target="chat-badge"] img'
    ),
  ];

  const badgeNames = badgeImages.map(
    (image) => image.getAttribute("alt") ?? ""
  );

  const detectedRoles = detectUserRoles(badgeNames).roles;

  const roles = detectedRoles.filter(
    (role) => settings.roles[role]
  );

  const existingBadges = [
    ...container.querySelectorAll<HTMLElement>(
      `[${ROLE_BADGE_ATTRIBUTE}]`
    ),
  ];

  const existingRoles = existingBadges.map(
    (badge) => badge.getAttribute(ROLE_BADGE_ATTRIBUTE)
  );

  const sameRoles =
    roles.length === existingRoles.length &&
    roles.every((role) => existingRoles.includes(role));

  if (sameRoles) {
    return roles;
  }

  existingBadges.forEach((badge) => badge.remove());

  for (const role of roles) {
    const badge = document.createElement("span");

    badge.setAttribute(ROLE_BADGE_ATTRIBUTE, role);
    badge.textContent = ROLE_LABELS[role];
    badge.title = `Роль Twitch: ${ROLE_LABELS[role]}`;

    message.authorElement.insertAdjacentElement(
      "afterend",
      badge
    );
  }

  return roles;
}

/* Role Message Highlight */

function applyMessageRoleHighlight(
  element: HTMLElement,
  roles: UserRole[]
): void {
  const priority: UserRole[] = [
    "moderator",
    "vip",
    "bot",
  ];

  const highlightedRole =
    priority.find((role) => roles.includes(role)) ?? null;

  if (!highlightedRole) {
    element.classList.remove(ROLE_HIGHLIGHT_CLASS);
    element.removeAttribute(ROLE_HIGHLIGHT_ATTRIBUTE);
    return;
  }

  element.classList.add(ROLE_HIGHLIGHT_CLASS);
  element.setAttribute(
    ROLE_HIGHLIGHT_ATTRIBUTE,
    highlightedRole
  );
}

/* Repeat Guard */

function applyRepeatBadge(
  message: ChatMessage,
  analysis: RepeatAnalysis
): void {
  const container = message.authorElement.parentElement;

  if (!container) return;

  const existingBadges = [
    ...container.querySelectorAll<HTMLElement>(
      `[${REPEAT_BADGE_ATTRIBUTE}]`
    ),
  ];

  if (analysis.status === "normal") {
    existingBadges.forEach((badge) => badge.remove());
    return;
  }

  const label =
    analysis.status === "spam"
      ? `SPAM ×${analysis.count}`
      : `REPEAT ×${analysis.count}`;

  const existingBadge = existingBadges[0];

  if (
    existingBadge &&
    existingBadges.length === 1 &&
    existingBadge.getAttribute(REPEAT_BADGE_ATTRIBUTE) ===
      analysis.status &&
    existingBadge.textContent === label
  ) {
    return;
  }

  existingBadges.forEach((badge) => badge.remove());

  const badge = document.createElement("span");

  badge.setAttribute(REPEAT_BADGE_ATTRIBUTE, analysis.status);
  badge.textContent = label;
  badge.title = `Повтор одинакового сообщения: ${analysis.count}`;

  message.authorElement.insertAdjacentElement(
    "afterend",
    badge
  );
}

function applyMessageEffects(
  message: ChatMessage,
  analysis: MessageAnalysis
): void {
  applyMessageVisibility(message, analysis);
  applyMessageHighlight(message.element, analysis);

  const roles = applyUserRoles(message);

  applyMessageRoleHighlight(message.element, roles);

  const repeatAnalysis = repeatAnalyses.get(message.element);

  if (repeatAnalysis) {
    applyRepeatBadge(message, repeatAnalysis);
  }
}

/* Settings */

function refreshMessages(): void {
  document
    .querySelectorAll<HTMLElement>(MESSAGE_SELECTOR)
    .forEach((element) => {
      const analysis = messageAnalyses.get(element);
      const message = parseMessage(element);

      if (analysis && message) {
        applyMessageEffects(message, analysis);
      }
    });
}

function loadSettings(): void {
  chrome.storage.local.get("smart-chat-settings", (result) => {
    if (chrome.runtime.lastError) {
      console.error(
        "[Smart Chat] Settings load error:",
        chrome.runtime.lastError.message
      );
      return;
    }

    settings = normalizeSettings(
      result["smart-chat-settings"]
    );

    refreshMessages();

    console.info("[Smart Chat] Settings loaded:", settings);
  });
}

function subscribeToSettings(): void {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (
      areaName !== "local" ||
      !changes["smart-chat-settings"]
    ) {
      return;
    }

    settings = normalizeSettings(
      changes["smart-chat-settings"].newValue
    );

    refreshMessages();

    console.info("[Smart Chat] Settings updated:", settings);
  });
}

/* Content Rules Settings */

function loadContentRules(): void {
  chrome.storage.local.get(
    CONTENT_RULES_STORAGE_KEY,
    (result) => {
      if (chrome.runtime.lastError) {
        console.error(
          "[Smart Chat] Content rules load error:",
          chrome.runtime.lastError.message
        );
        return;
      }

      contentRules = normalizeContentRules(
        result[CONTENT_RULES_STORAGE_KEY]
      );

      refreshMessages();

      console.info(
        `[Smart Chat] Content rules loaded: ${contentRules.length}`
      );
    }
  );
}

function subscribeToContentRules(): void {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (
      areaName !== "local" ||
      !changes[CONTENT_RULES_STORAGE_KEY]
    ) {
      return;
    }

    contentRules = normalizeContentRules(
      changes[CONTENT_RULES_STORAGE_KEY].newValue
    );

    refreshMessages();

    console.info(
      `[Smart Chat] Content rules updated: ${contentRules.length}`
    );
  });
}

/* Message parsing */

function parseMessage(element: HTMLElement): ChatMessage | null {
  const authorElement = element.querySelector<HTMLElement>(
    '[data-a-target="chat-message-username"]'
  );

  const messageElement = element.querySelector<HTMLElement>(
    '[data-a-target="chat-message-text"]'
  );

  if (!authorElement || !messageElement) {
    return null;
  }

  const author =
    authorElement.getAttribute("data-a-user") ??
    authorElement.textContent?.trim() ??
    "";

  const messageText = messageElement.textContent?.trim() ?? "";

  if (!author || !messageText) return null;

  return {
    author,
    text: messageText,
    element,
    authorElement,
    timestamp: Date.now(),
  };
}

/* Message processing */

function processMessage(element: HTMLElement): void {
  const message = parseMessage(element);

  if (!message) return;

  if (!messageFirstSeenSequence.has(element)) {
    messageSequence += 1;
    messageFirstSeenSequence.set(element, messageSequence);
  }

  const signature = `${message.author}:${message.text}`;

  if (processedMessages.get(element) === signature) {
    const cachedAnalysis = messageAnalyses.get(element);

    if (cachedAnalysis) {
      applyMessageEffects(message, cachedAnalysis);
    }

    return;
  }

  processedMessages.set(element, signature);

  const analysis = analyzeChatMessage({
    author: message.author,
    text: message.text,
    timestamp: message.timestamp,
  });

  messageAnalyses.set(element, analysis);

  const repeatAnalysis = analyzeRepeat(
    message.author,
    message.text,
    message.timestamp
  );

  repeatAnalyses.set(element, repeatAnalysis);

  if (repeatAnalysis.status === "spam") {
    registerSpamAuthor(message.author, element);
  }

  applyMessageEffects(message, analysis);

  const enabled = getEnabledCategories();

  /* Question Feed */

  if (
    enabled.questions &&
    analysis.question.isQuestion
  ) {
    const record = addQuestion(
      message.author,
      message.text,
      analysis.question
    );

    console.info("[Smart Chat] Question added to feed:", record);

    console.info("[Smart Chat] Question detected:", {
      author: message.author,
      text: message.text,
      confidence: analysis.question.confidence,
      type: analysis.question.questionType,
    });
  }

  /* Spam detection */

  if (enabled.spam && analysis.spam.isSpam) {
    console.warn("[Smart Chat] Spam detected:", {
      author: message.author,
      text: message.text,
      score: analysis.spam.score,
      level: analysis.spam.level,
      types: analysis.spam.detectedTypes,
    });
  }

  /* Repeat detection */

  if (repeatAnalysis.isRepeated) {
    console.warn("[Smart Chat] Repeat detected:", {
      author: message.author,
      text: message.text,
      count: repeatAnalysis.count,
      status: repeatAnalysis.status,
      isSpam: repeatAnalysis.isSpam,
    });
  }

  /* Highlight detection */

  if (
    enabled.highlights &&
    analysis.highlight.types.length > 0
  ) {
    console.info("[Smart Chat] Highlight detected:", {
      author: message.author,
      text: message.text,
      types: analysis.highlight.types,
      score: analysis.highlight.score,
    });
  }
}

/* DOM scanning */

function scanMessages(root: ParentNode): void {
  if (
    root instanceof HTMLElement &&
    root.matches(MESSAGE_SELECTOR)
  ) {
    processMessage(root);
  }

  root.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR).forEach(
    processMessage
  );
}

function processClosestMessage(target: Node): void {
  const element =
    target instanceof HTMLElement
      ? target
      : target.parentElement;

  const messageElement = element?.closest<HTMLElement>(
    MESSAGE_SELECTOR
  );

  if (messageElement) {
    processMessage(messageElement);
  }
}

/* Initialization */

function initialize(): void {
  if (initialized || !document.body) return;

  initialized = true;

  injectStyles();
  scanMessages(document);

  observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (
        mutation.type === "characterData" ||
        mutation.type === "childList"
      ) {
        processClosestMessage(mutation.target);
      }

      for (const node of mutation.addedNodes) {
        if (node instanceof HTMLElement) {
          scanMessages(node);
        } else if (node.parentElement) {
          processClosestMessage(node);
        }
      }
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  console.info("[Smart Chat] Observer initialized");
}

loadSettings();
subscribeToSettings();

loadContentRules();
subscribeToContentRules();

if (document.body) {
  initialize();
} else {
  document.addEventListener("DOMContentLoaded", initialize, {
    once: true,
  });
}

/* DEBUG INTERFACE */

declare global {
  interface Window {
    __SMART_CHAT_DEBUG__?: {
      getQuestions: typeof getQuestions;
      getQuestionStats: typeof getQuestionStats;
      getSettings: () => ChatSettings;
      getEnabledCategories: typeof getEnabledCategories;
      getSpammerStats: () => {
        count: number;
        authors: string[];
      };
      getContentFilterRules: () => ContentFilterRule[];
    };
  }
}

window.__SMART_CHAT_DEBUG__ = {
  getQuestions,
  getQuestionStats,
  getSettings: () => settings,
  getEnabledCategories,

  getSpammerStats: () => ({
    count: spamAuthorFlaggedAt.size,
    authors: [...spamAuthorFlaggedAt.keys()],
  }),

  getContentFilterRules: () => [...contentRules],
};

console.info("[Smart Chat] Debug interface initialized");
