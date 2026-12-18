import { createPictureInPicture } from "./pictureInPicture";
import { WATCH_HEARTBEAT_MS } from "./engine/watchTime";
import type { WatchInterval } from "./engine/watchTime";

import { analyzeChatMessage } from "./engine/analyzer";
import { channelFromPath } from "./engine/statistics";
import type { StatEvent } from "./engine/statistics";

import {
  addQuestion,
  getQuestions,
  getQuestionStats,
} from "./engine/questionFeed";

import {
  detectUserRoles,
  isBotUser,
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

import { getRoleLabel, getRoleTitle } from "./engine/roleLabels";

type ChatMessage = {
  author: string;
  text: string;
  element: HTMLElement;
  authorElement: HTMLElement;
  timestamp: number;
};

type Mode = "clean" | "smart" | "highlight";
type Language = "ru" | "en";

type Filters = {
  spam: boolean;
  questions: boolean;
  highlights: boolean;
  hideSpammers: boolean;
  hideBots: boolean;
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
  language: Language;
  filters: Filters;
  roles: UserRolesSettings;
  quickCopy: boolean;
  hideBadges: boolean;
  hideEmotes: boolean;
  hideEmoji: boolean;
  repeatLabels: boolean;
  antiPaste: boolean;
  antiPasteWindowSeconds: number;
  hideCookieBanner: boolean;
  blacklist: string[];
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
  language: "ru",
  filters: {
    spam: true,
    questions: true,
    highlights: true,
    hideSpammers: false,
    hideBots: false,
  },
  roles: DEFAULT_ROLES,
  quickCopy: true,
  hideBadges: false,
  hideEmotes: false,
  hideEmoji: false,
  repeatLabels: true,
  antiPaste: true,
  antiPasteWindowSeconds: 7,
  hideCookieBanner: false,
  blacklist: [],
};

const MESSAGE_SELECTOR = '[data-a-target="chat-line-message"]';

const HIDDEN_SPAM_CLASS = "smart-chat-hidden-spam";
const HIDDEN_CONTENT_CLASS = "smart-chat-hidden-content";
const HIDDEN_BLACKLIST_CLASS = "smart-chat-hidden-blacklist";
const HIDDEN_BOT_CLASS = "smart-chat-hidden-bot";
const QUICK_COPY_ATTRIBUTE = "data-smart-chat-copy";
const EMOJI_ATTRIBUTE = "data-smart-chat-emoji";

const HIGHLIGHT_CLASS = "smart-chat-highlight";
const HIGHLIGHT_ATTRIBUTE = "data-smart-chat-highlight";

const ROLE_BADGE_ATTRIBUTE = "data-smart-chat-role";
const ROLE_HIGHLIGHT_CLASS = "smart-chat-role-highlight";
const ROLE_HIGHLIGHT_ATTRIBUTE = "data-smart-chat-role-highlight";

const REPEAT_BADGE_ATTRIBUTE = "data-smart-chat-repeat";
const ANTI_PASTE_BADGE_ATTRIBUTE = "data-smart-chat-anti-paste";

const STYLE_ID = "smart-chat-styles";

const CONTENT_RULES_STORAGE_KEY = "smart-chat-content-rules";

const processedMessages = new WeakMap<HTMLElement, string>();
const messageAnalyses = new WeakMap<HTMLElement, MessageAnalysis>();
const repeatAnalyses = new WeakMap<HTMLElement, RepeatAnalysis>();
const antiPasteMatches = new WeakMap<HTMLElement, boolean>();
type AntiPasteEntry = {
  author: string;
  timestamp: number;
  element: HTMLElement;
};
const antiPasteHistory = new Map<string, AntiPasteEntry[]>();

const messageFirstSeenSequence = new WeakMap<HTMLElement, number>();
const spamAuthorFlaggedAt = new Map<string, number>();

let messageSequence = 0;

let pipController: ReturnType<typeof createPictureInPicture> | null = null;
let observer: MutationObserver | null = null;
let initialized = false;

let settings: ChatSettings = DEFAULT_SETTINGS;
let contentRules: ContentFilterRule[] = [];

// Keep batches small and send channel changes in order, even during SPA navigation.
let statsChannel: string | null | undefined;
let statsSettingsReady = false;
let statsRulesReady = false;
const countedMessages = new WeakMap<HTMLElement, string>();
let statsEvents: StatEvent[] = [];
let statsDelivery: Promise<void> = Promise.resolve();

function sendStatistics(channel: string | null, events: StatEvent[]) {
  const time = Date.now();
  statsDelivery = statsDelivery.then(async () => {
    await chrome.runtime.sendMessage({ type: "smart-chat-stats-update", channel, events, time });
  }).catch((error) => console.warn("[Smart Chat] Statistics delivery failed", error));
}

function syncStatisticsChannel() {
  const channel = channelFromPath(location.pathname);
  if (channel === statsChannel) return;
  if (statsChannel && statsEvents.length) sendStatistics(statsChannel, statsEvents);
  statsEvents = [];
  statsChannel = channel;
  sendStatistics(channel, []);
}

function flushStatistics() {
  syncStatisticsChannel();
  if (statsChannel && statsEvents.length) {
    const events = statsEvents;
    statsEvents = [];
    sendStatistics(statsChannel, events);
  }
}

function recordStatistics(message: ChatMessage, analysis: MessageAnalysis) {
  if (!statsSettingsReady || !statsRulesReady) return;
  syncStatisticsChannel();
  if (!statsChannel) return;
  const signature = `${statsChannel}:${message.author}:${message.text}`;
  if (countedMessages.get(message.element) === signature) return;
  countedMessages.set(message.element, signature);
  const classes = message.element.classList;
  const spam = classes.contains(HIDDEN_SPAM_CLASS);
  const content = classes.contains(HIDDEN_CONTENT_CLASS);
  const blacklist = classes.contains(HIDDEN_BLACKLIST_CLASS);
  const bot = classes.contains(HIDDEN_BOT_CLASS);
  const emotes = message.element.querySelectorAll<HTMLImageElement>('[data-a-target="chat-message-text"] img');
  const emoteText = Array.from(emotes, (image) => image.alt).filter(Boolean).join(" ");
  const emoteOnly = !!emoteText && message.text.replace(/\s+/g, " ") === emoteText;
  const emojiOnly = /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F\u200D\s]+$/u.test(message.text);
  statsEvents.push({
    time: message.timestamp,
    question: analysis.question.isQuestion,
    reaction: analysis.highlight.types.includes("reaction") || emoteOnly || emojiOnly,
    important: analysis.highlight.types.includes("important"),
    hidden: spam || content || blacklist || bot,
    spam, content, blacklist, bot,
  });
  if (statsEvents.length >= 100) flushStatistics();
}

// Measure visible playback in short intervals. The worker merges overlapping tabs.
let watchChannel: string | null = null;
let watchPlaying = false;
let watchWasPip = false;
let watchSample = Date.now();
let watchSent = 0;
let watchIntervals: WatchInterval[] = [];
let watchDelivery: Promise<void> = Promise.resolve();

function isWatchingVideo(): boolean {
  if (pipController?.isPlaying()) return true;
  if (document.visibilityState !== "visible") return false;
  return Array.from(document.querySelectorAll("video")).some((video) => {
    const rect = video.getBoundingClientRect();
    return !video.paused && !video.ended && video.readyState >= 2 &&
      rect.width >= 160 && rect.height >= 90 && rect.bottom > 0 && rect.right > 0 &&
      rect.top < window.innerHeight && rect.left < window.innerWidth;
  });
}

function sendWatch() {
  const channel = watchChannel;
  const intervals = watchIntervals.flatMap(({ start, end }) => {
    const chunks: WatchInterval[] = [];
    for (let cursor = start; cursor < end; cursor += 15000) {
      chunks.push({ start: cursor, end: Math.min(end, cursor + 15000) });
    }
    return chunks;
  });
  const playing = watchPlaying;
  watchIntervals = [];
  watchSent = Date.now();
  watchDelivery = watchDelivery.then(async () => {
    await chrome.runtime.sendMessage({ type: "smart-chat-watch-update", channel, intervals, playing });
  }).catch((error) => console.warn("[Smart Chat] Watch time delivery failed", error));
}

function sampleWatch(stop = false) {
  const now = Date.now();
  const channel = channelFromPath(location.pathname);
  const playing = !stop && !!channel && isWatchingVideo();
  if (watchChannel && watchPlaying && now > watchSample) {
    // PiP has its own visible window even when the Twitch tab is in the background.
    const start = Math.max(watchSample, now - (watchWasPip ? 60000 : 2000));
    const last = watchIntervals[watchIntervals.length - 1];
    if (last && last.end === start) last.end = now;
    else watchIntervals.push({ start, end: now });
  }
  watchSample = now;
  watchWasPip = !!pipController?.isPlaying();
  if (channel !== watchChannel) {
    if (watchChannel) { watchPlaying = false; sendWatch(); }
    watchChannel = channel;
    watchPlaying = playing;
    sendWatch();
  } else {
    const changed = playing !== watchPlaying;
    watchPlaying = playing;
    if (channel && (changed || stop || now - watchSent >= WATCH_HEARTBEAT_MS)) sendWatch();
  }
}

function initializeWatchTime() {
  sampleWatch();
  window.setInterval(() => sampleWatch(), 1000);
  document.addEventListener("visibilitychange", () => sampleWatch());
  document.addEventListener("play", () => sampleWatch(), true);
  document.addEventListener("pause", () => sampleWatch(), true);
  document.addEventListener("ended", () => sampleWatch(), true);
  window.addEventListener("popstate", () => sampleWatch());
  window.addEventListener("pagehide", () => sampleWatch(true));
}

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
    language: data.language === "en" ? "en" : "ru",

    filters: {
      spam: savedFilters?.spam ?? true,
      questions: savedFilters?.questions ?? true,
      highlights: savedFilters?.highlights ?? true,
      hideSpammers: savedFilters?.hideSpammers ?? false,
      hideBots: savedFilters?.hideBots ?? false,
    },

    roles: {
      enabled: savedRoles?.enabled ?? true,
      broadcaster: savedRoles?.broadcaster ?? true,
      moderator: savedRoles?.moderator ?? true,
      vip: savedRoles?.vip ?? true,
      staff: savedRoles?.staff ?? true,
      bot: savedRoles?.bot ?? true,
    },

    quickCopy: data.quickCopy ?? true,
    hideBadges: data.hideBadges ?? false,
    hideEmotes: data.hideEmotes ?? false,
    hideEmoji: data.hideEmoji ?? false,
    repeatLabels: data.repeatLabels ?? true,
    antiPaste: data.antiPaste ?? true,
    antiPasteWindowSeconds:
      typeof data.antiPasteWindowSeconds === "number" &&
      data.antiPasteWindowSeconds >= 5 &&
      data.antiPasteWindowSeconds <= 10
        ? data.antiPasteWindowSeconds
        : 7,
    hideCookieBanner: data.hideCookieBanner ?? false,
    blacklist: Array.isArray(data.blacklist)
      ? data.blacklist.filter((name): name is string =>
          typeof name === "string" && name.trim().length > 0
        ).map((name) => name.trim().toLowerCase())
      : [],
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

    [${ANTI_PASTE_BADGE_ATTRIBUTE}] {
      display: inline-flex !important;
      align-items: center;
      vertical-align: middle;
      margin-left: 5px;
      padding: 2px 5px;
      border-radius: 4px;
      color: #e6a04b;
      background: rgba(230, 160, 75, 0.15);
      font-size: 9px;
      font-weight: 750;
      line-height: 1.3;
      letter-spacing: 0.25px;
      white-space: nowrap;
      pointer-events: none;
    }

    /* Hide Twitch cookie consent banner */
    .smart-chat-cookie-banner-hidden {
      display: none !important;
      visibility: hidden !important;
    }

    .${HIDDEN_BOT_CLASS} {
      display: none !important;
    }

    /* Local blacklist */
    .${HIDDEN_BLACKLIST_CLASS} {
      display: none !important;
    }

    /* Hide original Twitch and extension badges, but keep Smart Chat role labels */
    .smart-chat-hide-badges button[data-a-target="chat-badge"] {
      display: none !important;
    }

    /* Hide graphical emotes from Twitch and emote extensions */
    .smart-chat-hide-emotes [data-a-target="chat-message-text"] img,
    .smart-chat-hide-emotes [data-a-target="chat-message-text"] video,
    .smart-chat-hide-emotes [data-a-target="chat-message-text"] [data-a-target*="emote"],
    .smart-chat-hide-emotes .chat-line__message--emote,
    .smart-chat-hide-emotes .chat-line__message--emote-button {
      display: none !important;
    }

    [${EMOJI_ATTRIBUTE}] {
      display: none !important;
    }

    [${QUICK_COPY_ATTRIBUTE}] {
      display: inline-flex !important;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      margin-left: 6px;
      padding: 0;
      border: 1px solid rgba(160, 160, 160, 0.25);
      border-radius: 5px;
      background: rgba(30, 30, 30, 0.75);
      color: #bdbdbd;
      font-size: 12px;
      line-height: 1;
      opacity: 0.55;
      cursor: pointer;
      vertical-align: middle;
      transition: opacity 140ms ease, color 140ms ease, background 140ms ease;
    }

    [${QUICK_COPY_ATTRIBUTE}]:hover {
      opacity: 1;
      color: #fff;
      background: #333;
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

function getBadgeNames(element: HTMLElement): string[] {
  return Array.from(element.querySelectorAll<HTMLImageElement>(
    'button[data-a-target="chat-badge"] img'
  ), (image) => image.getAttribute("alt") ?? "");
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

  const isBot = settings.filters.hideBots && isBotUser(message.author, getBadgeNames(message.element));

  const isBlacklisted = settings.blacklist.includes(
    normalizeAuthor(message.author)
  );

  message.element.classList.toggle(
    HIDDEN_SPAM_CLASS,
    isIndividualSpam || isSpammerMessage
  );

  message.element.classList.toggle(
    HIDDEN_CONTENT_CLASS,
    contentFilterResult.isBlocked
  );

  message.element.classList.toggle(
    HIDDEN_BLACKLIST_CLASS,
    isBlacklisted
  );
  message.element.classList.toggle(HIDDEN_BOT_CLASS, isBot);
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

  const badgeNames = getBadgeNames(message.element);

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
    const roleLabel = getRoleLabel(role, settings.language);
    badge.textContent = roleLabel;
    badge.title = getRoleTitle(roleLabel, settings.language);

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
    "bot",
    "moderator",
    "vip",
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

  if (!settings.repeatLabels) {
    existingBadges.forEach((badge) => badge.remove());
    return;
  }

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

/* Cross-user copy-pasta detection */

function normalizePasteText(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function applyAntiPasteBadge(message: ChatMessage): void {
  const container = message.authorElement.parentElement;
  if (!container) return;

  const existing = container.querySelector<HTMLElement>(
    `[${ANTI_PASTE_BADGE_ATTRIBUTE}]`
  );

  if (!settings.antiPaste || !antiPasteMatches.get(message.element)) {
    existing?.remove();
    return;
  }

  if (existing) return;

  const badge = document.createElement("span");
  badge.setAttribute(ANTI_PASTE_BADGE_ATTRIBUTE, "true");
  badge.textContent = "COPYPASTA";
  badge.title = "Одинаковое сообщение от разных пользователей";
  message.authorElement.insertAdjacentElement("afterend", badge);
}

function detectCrossUserCopyPasta(message: ChatMessage): void {
  if (!settings.antiPaste) return;

  const normalizedText = normalizePasteText(message.text);
  if (normalizedText.length < 8) return;

  const now = message.timestamp;
  const windowMs = settings.antiPasteWindowSeconds * 1000;
  const author = normalizeAuthor(message.author);
  const entries = (antiPasteHistory.get(normalizedText) ?? []).filter(
    (entry) => now - entry.timestamp <= windowMs && entry.element.isConnected
  );

  const hasDifferentAuthor = entries.some(
    (entry) => normalizeAuthor(entry.author) !== author
  );

  if (hasDifferentAuthor) {
    antiPasteMatches.set(message.element, true);

    for (const entry of entries) {
      if (normalizeAuthor(entry.author) === author) continue;
      antiPasteMatches.set(entry.element, true);
      const previousMessage = parseMessage(entry.element);
      if (previousMessage) applyAntiPasteBadge(previousMessage);
    }
  }

  // Keep only one entry per author/message element to avoid duplicate observer events.
  const withoutCurrent = entries.filter((entry) => entry.element !== message.element);
  withoutCurrent.push({
    author: message.author,
    timestamp: now,
    element: message.element,
  });

  antiPasteHistory.set(normalizedText, withoutCurrent.slice(-30));

  // Bound memory use for fast-moving chats.
  if (antiPasteHistory.size > 500) {
    const firstKey = antiPasteHistory.keys().next().value;
    if (firstKey !== undefined) antiPasteHistory.delete(firstKey);
  }
}

/* Appearance and message tools */

const EMOJI_PATTERN =
  /(?:\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?)*)|(?:\p{Regional_Indicator}{2})|(?:[0-9#*]\uFE0F?\u20E3)/gu;

function applyEmojiVisibility(messageElement: HTMLElement): void {
  const textContainer = messageElement.querySelector<HTMLElement>(
    '[data-a-target="chat-message-text"]'
  );

  if (!textContainer) return;

  if (!settings.hideEmoji) {
    textContainer
      .querySelectorAll<HTMLElement>(`[${EMOJI_ATTRIBUTE}]`)
      .forEach((element) => {
        element.replaceWith(document.createTextNode(element.textContent ?? ""));
      });
    return;
  }

  const walker = document.createTreeWalker(
    textContainer,
    NodeFilter.SHOW_TEXT
  );

  const textNodes: Text[] = [];
  let current = walker.nextNode();

  while (current) {
    const parent = current.parentElement;
    if (
      parent &&
      !parent.closest(
        `a, button, [${EMOJI_ATTRIBUTE}], [data-a-target="emote"]`
      )
    ) {
      textNodes.push(current as Text);
    }
    current = walker.nextNode();
  }

  for (const textNode of textNodes) {
    const value = textNode.nodeValue ?? "";
    EMOJI_PATTERN.lastIndex = 0;

    if (!EMOJI_PATTERN.test(value)) continue;

    EMOJI_PATTERN.lastIndex = 0;
    const fragment = document.createDocumentFragment();
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = EMOJI_PATTERN.exec(value)) !== null) {
      if (match.index > lastIndex) {
        fragment.append(
          document.createTextNode(value.slice(lastIndex, match.index))
        );
      }

      const hiddenEmoji = document.createElement("span");
      hiddenEmoji.setAttribute(EMOJI_ATTRIBUTE, "true");
      hiddenEmoji.textContent = match[0];
      fragment.append(hiddenEmoji);
      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < value.length) {
      fragment.append(document.createTextNode(value.slice(lastIndex)));
    }

    textNode.replaceWith(fragment);
  }
}

function applyAppearance(message: ChatMessage): void {
  message.element.classList.toggle(
    "smart-chat-hide-badges",
    settings.hideBadges
  );
  message.element.classList.toggle(
    "smart-chat-hide-emotes",
    settings.hideEmotes
  );
  applyEmojiVisibility(message.element);
}

function applyQuickCopy(message: ChatMessage): void {
  const existing = message.element.querySelector<HTMLButtonElement>(
    `[${QUICK_COPY_ATTRIBUTE}]`
  );

  if (!settings.quickCopy) {
    existing?.remove();
    return;
  }

  if (existing) {
    existing.dataset.copyText = message.text;
    return;
  }

  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute(QUICK_COPY_ATTRIBUTE, "true");
  button.dataset.copyText = message.text;
  button.textContent = "⧉";
  button.title = "Скопировать сообщение";
  button.setAttribute("aria-label", "Скопировать сообщение");

  button.addEventListener("click", async (event) => {
    event.preventDefault();
    event.stopPropagation();

    const text = button.dataset.copyText ?? "";
    if (!text) return;

    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "✓";
      window.setTimeout(() => {
        if (button.isConnected) button.textContent = "⧉";
      }, 900);
    } catch {
      button.textContent = "!";
      window.setTimeout(() => {
        if (button.isConnected) button.textContent = "⧉";
      }, 1200);
    }
  });

  message.authorElement.insertAdjacentElement("afterend", button);
}

function applyMessageEffects(
  message: ChatMessage,
  analysis: MessageAnalysis
): void {
  applyMessageVisibility(message, analysis);
  applyMessageHighlight(message.element, analysis);
  applyAppearance(message);
  applyQuickCopy(message);
  applyAntiPasteBadge(message);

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
        recordStatistics(message, analysis);
      }
    });
  pipController?.refresh();
}

function applyCleanupSettings(root: ParentNode = document): void {
  const selector = '[data-a-target="consent-banner"]';

  if (root instanceof Element && root.matches(selector)) {
    root.classList.toggle(
      "smart-chat-cookie-banner-hidden",
      settings.hideCookieBanner
    );
  }

  root.querySelectorAll<HTMLElement>(selector).forEach((banner) => {
    banner.classList.toggle(
      "smart-chat-cookie-banner-hidden",
      settings.hideCookieBanner
    );
  });
}

function loadSettings(): void {
  chrome.storage.local.get("smart-chat-settings", (result) => {
    statsSettingsReady = true;
    if (chrome.runtime.lastError) { refreshMessages(); return; }

    settings = normalizeSettings(result["smart-chat-settings"]);
    applyCleanupSettings();
    refreshMessages();
  });
}

function subscribeToSettings(): void {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes["smart-chat-settings"]) {
      return;
    }

    settings = normalizeSettings(changes["smart-chat-settings"].newValue);
    applyCleanupSettings();
    refreshMessages();
  });
}

/* Content Rules Settings */

function loadContentRules(): void {
  chrome.storage.local.get(CONTENT_RULES_STORAGE_KEY, (result) => {
    statsRulesReady = true;
    if (chrome.runtime.lastError) { refreshMessages(); return; }

    contentRules = normalizeContentRules(
      result[CONTENT_RULES_STORAGE_KEY]
    );
    refreshMessages();
  });
}

function subscribeToContentRules(): void {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !changes[CONTENT_RULES_STORAGE_KEY]) {
      return;
    }

    contentRules = normalizeContentRules(
      changes[CONTENT_RULES_STORAGE_KEY].newValue
    );
    refreshMessages();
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

  const messageText = messageElement.textContent?.trim() ||
    Array.from(messageElement.querySelectorAll("img"), (image) => image.alt).filter(Boolean).join(" ");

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
    if (cachedAnalysis) applyMessageEffects(message, cachedAnalysis);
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
  detectCrossUserCopyPasta(message);

  if (repeatAnalysis.status === "spam") {
    registerSpamAuthor(message.author, element);
  }

  applyMessageEffects(message, analysis);
  recordStatistics(message, analysis);

  const enabled = getEnabledCategories();

  if (enabled.questions && analysis.question.isQuestion) {
    addQuestion(message.author, message.text, analysis.question);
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

// Use Twitch's composer so its own login and chat restrictions still apply.
async function sendPipChatMessage(text: string): Promise<"sent" | "unavailable" | "draft" | "blocked"> {
  const findEditor = () => document.querySelector<HTMLElement>(
    'textarea[data-a-target="chat-input"], input[data-a-target="chat-input"], ' +
    '[data-a-target="chat-input"][contenteditable="true"], [data-a-target="chat-input"] [contenteditable="true"], ' +
    '[data-a-target="chat-input"] [data-slate-editor="true"], [data-a-target="chat-input"] textarea'
  );
  const editor = findEditor();
  if (!editor || !text.trim()) return "unavailable";
  const isTextField = (node: HTMLElement): node is HTMLTextAreaElement | HTMLInputElement =>
    node instanceof HTMLTextAreaElement || node instanceof HTMLInputElement;
  const readDraft = (node: HTMLElement) => {
    if (isTextField(node)) return node.value.trim();
    const copy = node.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[data-slate-placeholder], [data-placeholder]").forEach(item => item.remove());
    return (copy.textContent ?? "").replace(/[\u200B\uFEFF]/g, "").trim();
  };
  const draft = readDraft(editor);
  if (draft && draft !== text.trim()) return "draft";

  if (!draft) {
    editor.focus();
    if (isTextField(editor)) {
      // Use the native setter so React observes the subsequent input event.
      const prototype = editor instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(editor, text);
      editor.dispatchEvent(new Event("input", { bubbles: true }));
      editor.dispatchEvent(new Event("change", { bubbles: true }));
    } else {
      const selection = document.getSelection();
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      selection?.removeAllRanges();
      selection?.addRange(range);
      const clipboard = new DataTransfer();
      clipboard.setData("text/plain", text);
      editor.dispatchEvent(new ClipboardEvent("paste", {
        clipboardData: clipboard, bubbles: true, cancelable: true,
      }));
      await new Promise<void>(resolve => window.setTimeout(resolve, 50));
      if (!readDraft(editor)) document.execCommand("insertText", false, text);
    }
    await new Promise<void>(resolve => window.setTimeout(resolve, 100));
    if (!readDraft(editor)) return "blocked";
  }

  // Twitch may render the send button only after the draft is entered.
  const send = document.querySelector<HTMLButtonElement>('[data-a-target="chat-send-button"]') ??
    editor.closest("form")?.querySelector<HTMLButtonElement>('button[type="submit"]');
  if (send) {
    if (send.disabled) return "blocked";
    send.click();
  } else {
    editor.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter", code: "Enter", bubbles: true, cancelable: true,
    }));
  }
  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise<void>(resolve => window.setTimeout(resolve, 100));
    const current = findEditor();
    if (current && !readDraft(current)) return "sent";
  }
  return "blocked";
}

function getPipChatRows() {
  return Array.from(document.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR)).slice(-150).flatMap((element) => {
    if ([HIDDEN_SPAM_CLASS, HIDDEN_CONTENT_CLASS, HIDDEN_BLACKLIST_CLASS, HIDDEN_BOT_CLASS]
      .some(name => element.classList.contains(name))) return [];
    const message = parseMessage(element);
    const body = element.querySelector<HTMLElement>('[data-a-target="chat-message-text"]');
    if (!message || !body) return [];
    const badges = settings.hideBadges ? [] : Array.from(
      element.querySelectorAll<HTMLImageElement>('button[data-a-target="chat-badge"] img'),
      image => ({ src: image.currentSrc || image.src, label: image.alt })
    );
    const roles = Array.from(element.querySelectorAll<HTMLElement>(`[${ROLE_BADGE_ATTRIBUTE}]`), badge => ({
      key: badge.getAttribute(ROLE_BADGE_ATTRIBUTE) ?? "", label: badge.textContent ?? "",
    }));
    const markers: { key: string; label: string }[] = [];
    const repeat = element.querySelector<HTMLElement>(`[${REPEAT_BADGE_ATTRIBUTE}]`);
    if (repeat) markers.push({ key: repeat.getAttribute(REPEAT_BADGE_ATTRIBUTE) ?? "", label: repeat.textContent ?? "" });
    const antiPaste = element.querySelector<HTMLElement>(`[${ANTI_PASTE_BADGE_ATTRIBUTE}]`);
    if (antiPaste) markers.push({ key: "copy", label: antiPaste.textContent ?? "" });
    return [{ source: element, author: message.author, body, roles, badges, markers,
      color: getComputedStyle(message.authorElement).color,
      timestamp: element.querySelector<HTMLElement>('.chat-line__timestamp, [data-a-target="chat-timestamp"]')?.textContent?.trim() ?? "",
      copyText: settings.quickCopy ? message.text : null,
      hideEmotes: settings.hideEmotes, hideEmoji: settings.hideEmoji,
      highlight: element.getAttribute(HIGHLIGHT_ATTRIBUTE),
      roleHighlight: element.getAttribute(ROLE_HIGHLIGHT_ATTRIBUTE) }];
  });
}

/* Initialization */

function initialize(): void {
  if (initialized || !document.body) return;

  initialized = true;

  injectStyles();
  pipController = createPictureInPicture(getPipChatRows, () => settings.language, () => {
    sampleWatch();
    flushStatistics();
  }, sendPipChatMessage);
  applyCleanupSettings();
  syncStatisticsChannel();
  initializeWatchTime();
  window.setInterval(flushStatistics, 1000);
  window.addEventListener("popstate", syncStatisticsChannel);
  window.addEventListener("pagehide", flushStatistics);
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
          applyCleanupSettings(node);
          scanMessages(node);
        } else if (node.parentElement) {
          applyCleanupSettings(node.parentElement);
          processClosestMessage(node);
        }
      }
    }
    pipController?.refresh();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });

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
