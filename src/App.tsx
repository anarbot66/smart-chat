import { Info, ExternalLink, Link2, CircleDot, Tags, FolderGit2 } from "lucide-react";
import { Settings2, MessageSquare, Palette, Filter, ChartNoAxesCombined, Wrench,
  SlidersHorizontal, ListFilter, Users, PanelsTopLeft, WholeWord, ChartColumn, Clock, Copy, Eraser, PictureInPicture2 } from "lucide-react";

import { useEffect, useState } from "react";
import "./App.scss";
import { Checkbox } from "./components/Checkbox";
import { Select } from "./components/Select";
import { Statistics } from "./components/Statistics";
import { WatchStatistics } from "./components/WatchStatistics";
import { PipSettings } from "./components/PipSettings";

type Language = "ru" | "en";
type Tab = "general" | "filters" | "cleanup" | "content" | "roles" | "appearance" | "tools" | "statistics" | "watch-statistics" | "pip" | "about" | "links";
type Category = "general" | "intelligence" | "appearance" | "filtering" | "tools" | "statistics" | "about";

const categoryIcons = {
  general: Settings2, intelligence: MessageSquare, appearance: Palette,
  filtering: Filter, statistics: ChartNoAxesCombined, tools: Wrench, about: Info,
};
const tabIcons = {
  general: SlidersHorizontal, filters: ListFilter, roles: Users, appearance: PanelsTopLeft,
  content: WholeWord, statistics: ChartColumn, "watch-statistics": Clock,
  tools: Copy, cleanup: Eraser, pip: PictureInPicture2, about: Info, links: Link2,
};

const NAVIGATION_KEY = "smart-chat-navigation";
const tabCategories: Record<Tab, Category> = {
  general: "general", filters: "intelligence", roles: "appearance", appearance: "appearance",
  content: "filtering", statistics: "statistics", "watch-statistics": "statistics",
  tools: "tools", cleanup: "tools", pip: "tools", about: "about", links: "about",
};

type NavigationGroup = {
  key: Category;
  label: string;
  items: {
    key: Tab;
    label: string;
  }[];
};
type ContentMatchMode = "contains" | "whole-word";
type ContentFilterRule = {
  id: string;
  value: string;
  matchMode: ContentMatchMode;
};

type Filters = {
  spam: boolean;
  questions: boolean;
  highlights: boolean;
  hideSpammers: boolean;
  hideBots: boolean;
};

type UserRoles = {
  enabled: boolean;
  broadcaster: boolean;
  moderator: boolean;
  vip: boolean;
  staff: boolean;
  bot: boolean;
};

type ChatSettings = {
  language: Language;
  filters: Filters;
  roles: UserRoles;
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

const STORAGE_KEY = "smart-chat-settings";
const LANGUAGE_KEY = "smart-chat-language";
const CONTENT_RULES_KEY = "smart-chat-content-rules";

const DEFAULT_SETTINGS: ChatSettings = {
  language: "ru",
  filters: {
    spam: true,
    questions: true,
    highlights: true,
    hideSpammers: false,
    hideBots: false,
  },
  roles: {
    enabled: true,
    broadcaster: true,
    moderator: true,
    vip: true,
    staff: true,
    bot: true,
  },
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

const translations = {
  ru: {
    title: "Настройки",
    subtitle: "Настрой чат под себя",
    general: "Общие",
    filtersTab: "Фильтры",
    cleanupTab: "Очистка",
    cleanupTitle: "Очистка чата",
    cleanupDescription: "Скрывай системные элементы Twitch, которые мешают просмотру",
    hideCookieBanner: "Скрывать баннер cookies",
    hideCookieBannerDescription: "Скрывает окно согласия на cookie-файлы Twitch без выбора настроек за тебя",
    rolesTab: "Роли",
    contentTab: "Слова",
    contentTitle: "Фильтр содержимого",
    contentDescription: "Скрывай сообщения с выбранными словами и символами",
    rulesTitle: "Твои правила",
    rulePlaceholder: "Слово, фраза, цифры или символы",
    contains: "Содержит",
    wholeWord: "Целое слово",
    addRule: "Добавить правило",
    emptyRules: "Пока нет правил фильтрации",
    removeRule: "Удалить правило",
    duplicateRule: "Такое правило уже есть",
    language: "Язык интерфейса",
    languageDescription: "Язык настроек расширения",
    filters: "Фильтрация сообщений",
    spam: "Спам и повторы",
    spamDescription: "Находит повторяющиеся и подозрительные сообщения",
    repeatLabels: "Показывать метки повторов",
    repeatLabelsDescription: "Отображает REPEAT и SPAM рядом с именами пользователей",
    antiPaste: "Анти-паста",
    antiPasteDescription: "Находит одинаковые сообщения от разных пользователей",
    antiPasteWindow: "Интервал обнаружения",
    antiPasteWindowDescription: "Максимальное время между одинаковыми сообщениями",
    questions: "Вопросы",
    questionsDescription: "Выделяет вопросы и просьбы зрителей",
    highlights: "Важные сообщения",
    highlightsDescription: "Подсвечивает полезные сообщения и реакции",
    hideBots: "Скрывать сообщения ботов",
    hideBotsDescription: "Скрывает сообщения известных ботов и аккаунтов с меткой бота",
    hideSpammers: "Скрывать спамеров",
    hideSpammersDescription: "Скрывает новые сообщения пользователей с меткой SPAM",
    roles: "Роли пользователей",
    rolesDescription: "Показывать метки рядом с именами пользователей",
    showRoles: "Отображать роли",
    roleOptions: "Выбери отображаемые роли",
    broadcaster: "Стример",
    moderator: "Модератор",
    vip: "VIP",
    staff: "Сотрудник Twitch",
    bot: "Бот",
    appearanceTab: "Вид",
    toolsTab: "Инструменты",
    appearanceTitle: "Внешний вид чата",
    appearanceDescription: "Убери визуальные элементы, которые мешают читать чат",
    hideBadges: "Скрывать значки",
    hideBadgesDescription: "Скрывает оригинальные значки Twitch рядом с именами",
    hideEmotes: "Скрывать графические эмоты",
    hideEmotesDescription: "Скрывает эмоты Twitch и сторонних расширений",
    hideEmoji: "Скрывать эмодзи",
    hideEmojiDescription: "Скрывает обычные Unicode-эмодзи в тексте",
    toolsTitle: "Инструменты сообщений",
    toolsDescription: "Дополнительные действия и локальные настройки пользователей",
    quickCopy: "Быстрое копирование",
    quickCopyDescription: "Добавляет кнопку копирования рядом с именем автора",
    blacklistTitle: "Локальный чёрный список",
    blacklistDescription: "Сообщения этих пользователей будут скрыты только у тебя",
    blacklistPlaceholder: "Имя пользователя Twitch",
    addUser: "Добавить",
    emptyBlacklist: "Чёрный список пуст",
    removeUser: "Удалить пользователя",
  },
  en: {
    title: "Settings",
    subtitle: "Make chat your own",
    general: "General",
    filtersTab: "Filters",
    cleanupTab: "Cleanup",
    cleanupTitle: "Chat cleanup",
    cleanupDescription: "Hide Twitch system elements that get in the way",
    hideCookieBanner: "Hide cookie banner",
    hideCookieBannerDescription: "Hides the Twitch cookie consent banner without choosing preferences for you",
    rolesTab: "Roles",
    contentTab: "Words",
    contentTitle: "Content filter",
    contentDescription: "Hide messages containing selected words and symbols",
    rulesTitle: "Your rules",
    rulePlaceholder: "Word, phrase, numbers or symbols",
    contains: "Contains",
    wholeWord: "Whole word",
    addRule: "Add rule",
    emptyRules: "No filtering rules yet",
    removeRule: "Remove rule",
    duplicateRule: "This rule already exists",
    language: "Interface language",
    languageDescription: "Extension settings language",
    filters: "Message filtering",
    spam: "Spam and repetition",
    spamDescription: "Detects repeated and suspicious messages",
    repeatLabels: "Show repeat labels",
    repeatLabelsDescription: "Displays REPEAT and SPAM next to usernames",
    antiPaste: "Copy-pasta detection",
    antiPasteDescription: "Detects identical messages from different users",
    antiPasteWindow: "Detection interval",
    antiPasteWindowDescription: "Maximum time between identical messages",
    questions: "Questions",
    questionsDescription: "Highlights viewer questions and requests",
    highlights: "Important messages",
    highlightsDescription: "Highlights useful messages and reactions",
    hideBots: "Hide bot messages",
    hideBotsDescription: "Hides messages from known bots and accounts with a bot badge",
    hideSpammers: "Hide spammers",
    hideSpammersDescription: "Hides new messages from users marked as SPAM",
    roles: "User roles",
    rolesDescription: "Show labels next to usernames",
    showRoles: "Display roles",
    roleOptions: "Choose which roles to display",
    broadcaster: "Broadcaster",
    moderator: "Moderator",
    vip: "VIP",
    staff: "Twitch staff",
    bot: "Bot",
    appearanceTab: "Appearance",
    toolsTab: "Tools",
    appearanceTitle: "Chat appearance",
    appearanceDescription: "Hide visual elements that make chat harder to read",
    hideBadges: "Hide badges",
    hideBadgesDescription: "Hides original Twitch badges next to usernames",
    hideEmotes: "Hide graphic emotes",
    hideEmotesDescription: "Hides Twitch and third-party extension emotes",
    hideEmoji: "Hide emoji",
    hideEmojiDescription: "Hides regular Unicode emoji in message text",
    toolsTitle: "Message tools",
    toolsDescription: "Extra actions and local user controls",
    quickCopy: "Quick Copy",
    quickCopyDescription: "Adds a copy button next to the message author",
    blacklistTitle: "Local blacklist",
    blacklistDescription: "Messages from these users will be hidden only for you",
    blacklistPlaceholder: "Twitch username",
    addUser: "Add user",
    emptyBlacklist: "Blacklist is empty",
    removeUser: "Remove user",
  },
};

function App() {
  const [language, setLanguage] = useState<Language>(() => {
    return localStorage.getItem(LANGUAGE_KEY) === "en" ? "en" : "ru";
  });

  const [tab, setTab] = useState<Tab>("general");
  const [category, setCategory] = useState<Category>("general");
  useEffect(() => {
    let mounted = true;
    void chrome.storage.local.get(NAVIGATION_KEY).then(data => {
      const saved = data[NAVIGATION_KEY];
      if (!mounted || typeof saved !== "string" || !Object.hasOwn(tabCategories, saved)) return;
      const next = saved as Tab;
      setTab(next);
      setCategory(tabCategories[next]);
    }).catch(() => undefined);
    return () => { mounted = false; };
  }, []);

  const [filters, setFilters] = useState<Filters>(DEFAULT_SETTINGS.filters);
  const [roles, setRoles] = useState<UserRoles>(DEFAULT_SETTINGS.roles);
  const [quickCopy, setQuickCopy] = useState(DEFAULT_SETTINGS.quickCopy);
  const [hideBadges, setHideBadges] = useState(DEFAULT_SETTINGS.hideBadges);
  const [hideEmotes, setHideEmotes] = useState(DEFAULT_SETTINGS.hideEmotes);
  const [hideEmoji, setHideEmoji] = useState(DEFAULT_SETTINGS.hideEmoji);
  const [repeatLabels, setRepeatLabels] = useState(DEFAULT_SETTINGS.repeatLabels);
  const [antiPaste, setAntiPaste] = useState(DEFAULT_SETTINGS.antiPaste);
  const [antiPasteWindowSeconds, setAntiPasteWindowSeconds] = useState(DEFAULT_SETTINGS.antiPasteWindowSeconds);
  const [hideCookieBanner, setHideCookieBanner] = useState(DEFAULT_SETTINGS.hideCookieBanner);
  const [blacklist, setBlacklist] = useState<string[]>(DEFAULT_SETTINGS.blacklist);
  const [newBlacklistUser, setNewBlacklistUser] = useState("");
  const [blacklistError, setBlacklistError] = useState("");
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [contentRules, setContentRules] = useState<ContentFilterRule[]>([]);
  const [contentRulesLoaded, setContentRulesLoaded] = useState(false);
  const [newRule, setNewRule] = useState("");
  const [newRuleMode, setNewRuleMode] = useState<ContentMatchMode>("contains");
  const [ruleError, setRuleError] = useState("");

  const t = translations[language];

  useEffect(() => {
    chrome.storage.local.get(STORAGE_KEY, (result) => {
      if (chrome.runtime.lastError) {
        setSettingsLoaded(true);
        return;
      }

      const saved = result[STORAGE_KEY] as Partial<ChatSettings> | undefined;

      if (saved) {
        if (saved.language === "ru" || saved.language === "en") {
          setLanguage(saved.language);
        }


        if (saved.filters) {
          setFilters({
            spam: saved.filters.spam ?? true,
            questions: saved.filters.questions ?? true,
            highlights: saved.filters.highlights ?? true,
            hideSpammers: saved.filters.hideSpammers ?? false,
            hideBots: saved.filters.hideBots ?? false,
          });
        }

        if (saved.roles) {
          setRoles({
            enabled: saved.roles.enabled ?? true,
            broadcaster: saved.roles.broadcaster ?? true,
            moderator: saved.roles.moderator ?? true,
            vip: saved.roles.vip ?? true,
            staff: saved.roles.staff ?? true,
            bot: saved.roles.bot ?? true,
          });
        }

        setQuickCopy(saved.quickCopy ?? true);
        setHideBadges(saved.hideBadges ?? false);
        setHideEmotes(saved.hideEmotes ?? false);
        setHideEmoji(saved.hideEmoji ?? false);
        setRepeatLabels(saved.repeatLabels ?? true);
        setAntiPaste(saved.antiPaste ?? true);
        setHideCookieBanner(saved.hideCookieBanner ?? false);
        setAntiPasteWindowSeconds(
          typeof saved.antiPasteWindowSeconds === "number" &&
          saved.antiPasteWindowSeconds >= 5 &&
          saved.antiPasteWindowSeconds <= 10
            ? saved.antiPasteWindowSeconds
            : 7
        );
        setBlacklist(
          Array.isArray(saved.blacklist)
            ? saved.blacklist.filter((name): name is string =>
                typeof name === "string" && name.trim().length > 0
              ).map((name) => name.trim().toLowerCase())
            : []
        );
      }

      setSettingsLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;

    const settings: ChatSettings = {
      language,
      filters,
      roles,
      quickCopy,
      hideBadges,
      hideEmotes,
      hideEmoji,
      repeatLabels,
      antiPaste,
      antiPasteWindowSeconds,
      hideCookieBanner,
      blacklist,
    };

    chrome.storage.local.set(
      { [STORAGE_KEY]: settings },
      () => {
        if (chrome.runtime.lastError) {
          return;
        }
      }
    );
  }, [language, filters, roles, quickCopy, hideBadges, hideEmotes, hideEmoji, repeatLabels, antiPaste, antiPasteWindowSeconds, hideCookieBanner, blacklist, settingsLoaded]);

  useEffect(() => {
    chrome.storage.local.get(CONTENT_RULES_KEY, (result) => {
      if (chrome.runtime.lastError) {
        setContentRulesLoaded(true);
        return;
      }

      const saved = result[CONTENT_RULES_KEY];
      if (Array.isArray(saved)) {
        const validRules = saved.filter((rule): rule is ContentFilterRule => (
          rule !== null &&
          typeof rule === "object" &&
          typeof rule.id === "string" &&
          typeof rule.value === "string" &&
          rule.value.trim().length > 0 &&
          (rule.matchMode === "contains" || rule.matchMode === "whole-word")
        ));
        setContentRules(validRules);
      }

      setContentRulesLoaded(true);
    });

    const listener = (
      changes: { [key: string]: chrome.storage.StorageChange },
      areaName: string
    ) => {
      if (areaName !== "local" || !changes[CONTENT_RULES_KEY]) return;

      const saved = changes[CONTENT_RULES_KEY].newValue;
      if (!Array.isArray(saved)) {
        setContentRules([]);
        return;
      }

      setContentRules(saved.filter((rule): rule is ContentFilterRule => (
        rule !== null &&
        typeof rule === "object" &&
        typeof rule.id === "string" &&
        typeof rule.value === "string" &&
        rule.value.trim().length > 0 &&
        (rule.matchMode === "contains" || rule.matchMode === "whole-word")
      )));
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  useEffect(() => {
    if (!contentRulesLoaded) return;

    chrome.storage.local.set(
      { [CONTENT_RULES_KEY]: contentRules },
      () => {
        if (chrome.runtime.lastError) {
          return;
        }
      }
    );
  }, [contentRules, contentRulesLoaded]);

  useEffect(() => {
    localStorage.setItem(LANGUAGE_KEY, language);
  }, [language]);

  const toggleFilter = (key: keyof Filters) => {
    setFilters((current) => ({
      ...current,
      [key]: !current[key],
    }));
  };

  const toggleRole = (key: keyof Omit<UserRoles, "enabled">) => {
    setRoles((current) => ({
      ...current,
      [key]: !current[key],
    }));
  };

  const toggleRoles = () => {
    setRoles((current) => ({
      ...current,
      enabled: !current.enabled,
    }));
  };

  const addBlacklistUser = () => {
    const username = newBlacklistUser.trim().replace(/^@/, "").toLowerCase();
    if (!username) return;

    if (!/^[a-z0-9_]{1,25}$/.test(username)) {
      setBlacklistError(language === "ru"
        ? "Введи корректный Twitch-логин"
        : "Enter a valid Twitch username");
      return;
    }

    if (blacklist.includes(username)) {
      setBlacklistError(language === "ru"
        ? "Этот пользователь уже в списке"
        : "This user is already on the list");
      return;
    }

    setBlacklist((current) => [...current, username]);
    setNewBlacklistUser("");
    setBlacklistError("");
  };

  const removeBlacklistUser = (username: string) => {
    setBlacklist((current) => current.filter((name) => name !== username));
  };

  const toggleAppearance = (key: "hideBadges" | "hideEmotes" | "hideEmoji") => {
    const values = { hideBadges, hideEmotes, hideEmoji };
    const setters = {
      hideBadges: setHideBadges,
      hideEmotes: setHideEmotes,
      hideEmoji: setHideEmoji,
    };
    setters[key](!values[key]);
  };

  const addContentRule = () => {
    const value = newRule.trim();
    if (!value) return;

    const duplicate = contentRules.some(
      (rule) =>
        rule.value.toLocaleLowerCase() === value.toLocaleLowerCase() &&
        rule.matchMode === newRuleMode
    );

    if (duplicate) {
      setRuleError(t.duplicateRule);
      return;
    }

    const rule: ContentFilterRule = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      value,
      matchMode: newRuleMode,
    };

    setContentRules((current) => [...current, rule]);
    setNewRule("");
    setRuleError("");
  };

  const removeContentRule = (id: string) => {
    setContentRules((current) => current.filter((rule) => rule.id !== id));
    setRuleError("");
  };

  const roleOptions: {
    key: keyof Omit<UserRoles, "enabled">;
    label: string;
    short: string;
  }[] = [
    { key: "broadcaster", label: t.broadcaster, short: "STR" },
    { key: "moderator", label: t.moderator, short: "MOD" },
    { key: "vip", label: t.vip, short: "VIP" },
    { key: "staff", label: t.staff, short: "STAFF" },
    { key: "bot", label: t.bot, short: "BOT" },
  ];

  const filterOptions: {
    key: keyof Filters;
    title: string;
    description: string;
  }[] = [
    { key: "spam", title: t.spam, description: t.spamDescription },
    { key: "questions", title: t.questions, description: t.questionsDescription },
    { key: "highlights", title: t.highlights, description: t.highlightsDescription },
    { key: "hideSpammers", title: t.hideSpammers, description: t.hideSpammersDescription },
    { key: "hideBots", title: t.hideBots, description: t.hideBotsDescription },
  ];

  const navigation: NavigationGroup[] = [
    {
      key: "general",
      label: language === "ru" ? "Основные" : "General",
      items: [
        {
          key: "general",
          label: language === "ru" ? "Общие" : "Overview",
        },
      ],
    },
    {
      key: "intelligence",
      label: language === "ru" ? "Анализ чата" : "Chat Intelligence",
      items: [
        {
          key: "filters",
          label: language === "ru" ? "Фильтры чата" : "Chat filters",
        },
      ],
    },
    {
      key: "appearance",
      label: language === "ru" ? "Внешний вид" : "Appearance",
      items: [
        {
          key: "roles",
          label: language === "ru" ? "Роли пользователей" : "User roles",
        },
        {
          key: "appearance",
          label: language === "ru" ? "Элементы чата" : "Chat elements",
        },
      ],
    },
    {
      key: "filtering",
      label: language === "ru" ? "Фильтрация" : "Filtering",
      items: [
        {
          key: "content",
          label: language === "ru" ? "Слова и символы" : "Words and symbols",
        },
      ],
    },
    {
      key: "statistics",
      label: language === "ru" ? "Статистика" : "Statistics",
      items: [
        { key: "statistics", label: language === "ru" ? "Обзор" : "Overview" },
        { key: "watch-statistics", label: language === "ru" ? "Время просмотра" : "Watch time" },
      ],
    },
    {
      key: "tools",
      label: language === "ru" ? "Инструменты" : "Tools",
      items: [
        {
          key: "tools",
          label: language === "ru" ? "Инструменты сообщений" : "Message tools",
        },
        { key: "pip", label: "Picture-in-Picture" },
        {
          key: "cleanup",
          label: language === "ru" ? "Очистка Twitch" : "Twitch cleanup",
        },
      ],
    },
    {
      key: "about", label: language === "ru" ? "О проекте" : "About",
      items: [
        { key: "about", label: language === "ru" ? "О проекте" : "About" },
        { key: "links", label: language === "ru" ? "Ссылки" : "Links" },
      ],
    },
  ];

  const selectTab = (nextTab: Tab, nextCategory: Category) => {
    setTab(nextTab);
    setCategory(nextCategory);
    void chrome.storage.local.set({ [NAVIGATION_KEY]: nextTab }).catch(() => undefined);
  };

  return (
    <main className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-name">Smart Chat</span>
        </div>
      </header>

      <div className="settings-layout">

        <div className="content" key={tab}>
        {tab === "about" && (
          <section className="panel">
            <div className="panel-heading"><div>
              <h2>Smart Chat</h2>
              <p>{language === "ru" ? "Расширение для чата Twitch" : "Twitch chat extension"}</p>
            </div></div>
            <p className="about-description">{language === "ru"
              ? "Smart Chat помогает настроить чат Twitch, фильтровать сообщения, выделять важное и отслеживать статистику просмотра."
              : "Smart Chat helps customize Twitch chat, filter messages, highlight important moments and track viewing statistics."}</p>
          </section>
        )}
        {tab === "links" && (
          <section className="panel">
            <div className="panel-heading"><h2>{language === "ru" ? "Ссылки" : "Links"}</h2></div>
            <div className="about-links">
              <a href="https://github.com/anarbot66/smart-chat" target="_blank" rel="noreferrer">
                <FolderGit2 size={20} aria-hidden="true" />
                <span>GitHub<small>{language === "ru" ? "Репозиторий проекта" : "Project repository"}</small></span>
                <ExternalLink size={15} aria-hidden="true" />
              </a>
              <a href="https://github.com/anarbot66/smart-chat/issues" target="_blank" rel="noreferrer">
                <CircleDot size={20} aria-hidden="true" />
                <span>GitHub Issues<small>{language === "ru" ? "Вы можете предложить исправления" : "Suggest fixes and report issues"}</small></span>
                <ExternalLink size={15} aria-hidden="true" />
              </a>
              <a href="https://github.com/anarbot66/smart-chat/releases" target="_blank" rel="noreferrer">
                <Tags size={20} aria-hidden="true" />
                <span>{language === "ru" ? "Релизы" : "Releases"}<small>GitHub Releases</small></span>
                <ExternalLink size={15} aria-hidden="true" />
              </a>
              <a href="https://t.me/godgamewinner" target="_blank" rel="noreferrer">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                  <path d="M21.6 3.3 2.8 10.6c-1.3.5-1.3 1.2-.2 1.5l4.8 1.5 1.9 5.8c.2.7.1 1 .8 1 .5 0 .8-.3 1-.5l2.3-2.3 4.9 3.6c.9.5 1.5.2 1.7-.9L23.4 5c.3-1.4-.5-2-1.8-1.7ZM9.2 13.3l9.5-6c.5-.3.9-.1.5.2l-7.8 7.1-.3 3.2-1.9-4.5Z"/>
                </svg>
                <span>Telegram<small>t.me/godgamewinner</small></span><ExternalLink size={15} aria-hidden="true" />
              </a>
              <a href="https://github.com/anarbot66" target="_blank" rel="noreferrer">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                  <path d="M12 .9a11.1 11.1 0 0 0-3.5 21.6c.6.1.8-.2.8-.5v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.6-1.3-1.6-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 1.7 2.6 1.2 3.3.9.1-.7.4-1.2.7-1.5-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2V22c0 .3.2.6.8.5A11.1 11.1 0 0 0 12 .9Z"/>
                </svg>
                <span>GitHub<small>github.com/anarbot66</small></span><ExternalLink size={15} aria-hidden="true" />
              </a>
            </div>
          </section>
        )}
        {tab === "pip" && <PipSettings language={language} />}
        {tab === "statistics" && <Statistics language={language} />}
        {tab === "watch-statistics" && <WatchStatistics language={language} />}

        {tab === "general" && (
          <>
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>{t.language}</h2>
                  <p>{t.languageDescription}</p>
                </div>
              </div>

              <div className="language-options">
                <button
                  type="button"
                  className={language === "ru" ? "language-option active" : "language-option"}
                  onClick={() => setLanguage("ru")}
                >
                  <span className="language-code">RU</span>
                  Русский
                  {language === "ru" && <span className="option-check">✓</span>}
                </button>

                <button
                  type="button"
                  className={language === "en" ? "language-option active" : "language-option"}
                  onClick={() => setLanguage("en")}
                >
                  <span className="language-code">EN</span>
                  English
                  {language === "en" && <span className="option-check">✓</span>}
                </button>
              </div>
            </section>
          </>
        )}

        {tab === "filters" && (
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>{t.filters}</h2>
                <p>{language === "ru" ? "Управляй обработкой сообщений" : "Control how messages are processed"}</p>
              </div>
              <span className="panel-count">
                {Object.values(filters).filter(Boolean).length}/5
              </span>
            </div>

            <div className="settings-list">
              {filterOptions.map((option) => (
                <div className="setting" key={option.key}>
                  <div className="setting-copy">
                    <span className="setting-name">{option.title}</span>
                    <span className="setting-description">{option.description}</span>
                  </div>

                  <button
                    type="button"
                    className={`toggle ${filters[option.key] ? "active" : ""}`}
                    onClick={() => toggleFilter(option.key)}
                    aria-label={option.title}
                    aria-pressed={filters[option.key]}
                  >
                    <span />
                  </button>
                </div>
              ))}

              <div className="setting">
                <div className="setting-copy">
                  <span className="setting-name">{t.repeatLabels}</span>
                  <span className="setting-description">{t.repeatLabelsDescription}</span>
                </div>
                <button
                  type="button"
                  className={`toggle ${repeatLabels ? "active" : ""}`}
                  onClick={() => setRepeatLabels((current) => !current)}
                  aria-label={t.repeatLabels}
                  aria-pressed={repeatLabels}
                >
                  <span />
                </button>
              </div>

              <div className="setting">
                <div className="setting-copy">
                  <span className="setting-name">{t.antiPaste}</span>
                  <span className="setting-description">{t.antiPasteDescription}</span>
                </div>
                <button
                  type="button"
                  className={`toggle ${antiPaste ? "active" : ""}`}
                  onClick={() => setAntiPaste((current) => !current)}
                  aria-label={t.antiPaste}
                  aria-pressed={antiPaste}
                >
                  <span />
                </button>
              </div>

              {antiPaste && (
                <div className="setting">
                  <div className="setting-copy">
                    <span className="setting-name">{t.antiPasteWindow}</span>
                    <span className="setting-description">{t.antiPasteWindowDescription}</span>
                  </div>
                  <Select
                    value={String(antiPasteWindowSeconds)}
                    onChange={(value) => setAntiPasteWindowSeconds(Number(value))}
                    label={t.antiPasteWindow}
                    options={[5, 6, 7, 8, 9, 10].map((seconds) => ({
                      value: String(seconds),
                      label: `${seconds} s`,
                    }))}
                  />
                </div>
              )}
            </div>
          </section>
        )}

        {tab === "cleanup" && (
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>{t.cleanupTitle}</h2>
                <p>{t.cleanupDescription}</p>
              </div>
              <span className="panel-count">{hideCookieBanner ? "1/1" : "0/1"}</span>
            </div>

            <div className="setting">
              <div className="setting-copy">
                <span className="setting-name">{t.hideCookieBanner}</span>
                <span className="setting-description">{t.hideCookieBannerDescription}</span>
              </div>
              <button
                type="button"
                className={`toggle ${hideCookieBanner ? "active" : ""}`}
                onClick={() => setHideCookieBanner((current) => !current)}
                aria-label={t.hideCookieBanner}
                aria-pressed={hideCookieBanner}
              >
                <span />
              </button>
            </div>
          </section>
        )}

        {tab === "content" && (
          <>
            <section className="panel content-filter-panel">
              <div className="panel-heading">
                <div>
                  <h2>{t.contentTitle}</h2>
                  <p>{t.contentDescription}</p>
                </div>
                <span className="panel-count">{contentRules.length}</span>
              </div>

              <div className="rule-list-heading">{t.rulesTitle}</div>

              {contentRules.length === 0 ? (
                <div className="empty-rules">{t.emptyRules}</div>
              ) : (
                <div className="content-rule-list">
                  {contentRules.map((rule) => (
                    <div className="content-rule" key={rule.id}>
                      <div className="content-rule-copy">
                        <span className="content-rule-value">{rule.value}</span>
                        <span className="content-rule-mode">
                          {rule.matchMode === "contains" ? t.contains : t.wholeWord}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="remove-rule"
                        onClick={() => removeContentRule(rule.id)}
                        aria-label={`${t.removeRule}: ${rule.value}`}
                        title={t.removeRule}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="rule-editor">
                <input
                  className="rule-input"
                  type="text"
                  value={newRule}
                  placeholder={t.rulePlaceholder}
                  onChange={(event) => {
                    setNewRule(event.target.value);
                    setRuleError("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") addContentRule();
                  }}
                  maxLength={120}
                />

                <div className="rule-mode-selector">
                  <button
                    type="button"
                    className={newRuleMode === "contains" ? "active" : ""}
                    onClick={() => setNewRuleMode("contains")}
                    aria-pressed={newRuleMode === "contains"}
                  >
                    {t.contains}
                  </button>
                  <button
                    type="button"
                    className={newRuleMode === "whole-word" ? "active" : ""}
                    onClick={() => setNewRuleMode("whole-word")}
                    aria-pressed={newRuleMode === "whole-word"}
                  >
                    {t.wholeWord}
                  </button>
                </div>

                <button
                  type="button"
                  className="add-rule-button"
                  onClick={addContentRule}
                  disabled={!newRule.trim()}
                >
                  <span>+</span>
                  {t.addRule}
                </button>

                {ruleError && <p className="rule-error">{ruleError}</p>}
              </div>
            </section>
          </>
        )}

        {tab === "roles" && (
          <>
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>{t.roles}</h2>
                  <p>{t.rolesDescription}</p>
                </div>
                <span className="panel-count">
                  {roleOptions.filter((option) => roles[option.key]).length}/5
                </span>
              </div>

              <div className="setting main-setting">
                <div className="setting-copy">
                  <span className="setting-name">{t.showRoles}</span>
                  <span className="setting-description">{t.rolesDescription}</span>
                </div>

                <button
                  type="button"
                  className={`toggle ${roles.enabled ? "active" : ""}`}
                  onClick={toggleRoles}
                  aria-label={t.showRoles}
                  aria-pressed={roles.enabled}
                >
                  <span />
                </button>
              </div>

              <div className={`role-options ${!roles.enabled ? "disabled" : ""}`}>
                <div className="subsection-title">{t.roleOptions}</div>

                {roleOptions.map((option) => (
                  <label className="role-option" key={option.key}>
                    <span className="role-option-name">
                      <span className={`role-chip role-${option.key}`}>
                        {option.short}
                      </span>
                      {option.label}
                    </span>

                    <Checkbox
                      checked={roles[option.key]}
                      disabled={!roles.enabled}
                      onChange={() => toggleRole(option.key)}
                    />
                  </label>
                ))}
              </div>
            </section>
          </>
        )}

        {tab === "appearance" && (
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h2>{t.appearanceTitle}</h2>
                <p>{t.appearanceDescription}</p>
              </div>
              <span className="panel-count">
                {[hideBadges, hideEmotes, hideEmoji].filter(Boolean).length}/3
              </span>
            </div>

            <div className="settings-list">
              {([
                { key: "hideBadges" as const, title: t.hideBadges, description: t.hideBadgesDescription },
                { key: "hideEmotes" as const, title: t.hideEmotes, description: t.hideEmotesDescription },
                { key: "hideEmoji" as const, title: t.hideEmoji, description: t.hideEmojiDescription },
              ]).map((option) => {
                const value = option.key === "hideBadges"
                  ? hideBadges
                  : option.key === "hideEmotes"
                    ? hideEmotes
                    : hideEmoji;

                return (
                  <div className="setting" key={option.key}>
                    <div className="setting-copy">
                      <span className="setting-name">{option.title}</span>
                      <span className="setting-description">{option.description}</span>
                    </div>
                    <button
                      type="button"
                      className={`toggle ${value ? "active" : ""}`}
                      onClick={() => toggleAppearance(option.key)}
                      aria-label={option.title}
                      aria-pressed={value}
                    >
                      <span />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {tab === "tools" && (
          <>
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>{t.toolsTitle}</h2>
                  <p>{t.toolsDescription}</p>
                </div>
              </div>

              <div className="setting">
                <div className="setting-copy">
                  <span className="setting-name">{t.quickCopy}</span>
                  <span className="setting-description">{t.quickCopyDescription}</span>
                </div>
                <button
                  type="button"
                  className={`toggle ${quickCopy ? "active" : ""}`}
                  onClick={() => setQuickCopy((current) => !current)}
                  aria-label={t.quickCopy}
                  aria-pressed={quickCopy}
                >
                  <span />
                </button>
              </div>
            </section>

            <section className="panel blacklist-panel">
              <div className="panel-heading">
                <div>
                  <h2>{t.blacklistTitle}</h2>
                  <p>{t.blacklistDescription}</p>
                </div>
                <span className="panel-count">{blacklist.length}</span>
              </div>

              <div className="blacklist-editor">
                <input
                  className="rule-input"
                  type="text"
                  value={newBlacklistUser}
                  placeholder={t.blacklistPlaceholder}
                  maxLength={25}
                  onChange={(event) => {
                    setNewBlacklistUser(event.target.value);
                    setBlacklistError("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") addBlacklistUser();
                  }}
                />
                <button
                  type="button"
                  className="add-rule-button"
                  onClick={addBlacklistUser}
                  disabled={!newBlacklistUser.trim()}
                >
                  <span>+</span>
                  {t.addUser}
                </button>
                {blacklistError && <p className="rule-error">{blacklistError}</p>}
              </div>

              {blacklist.length === 0 ? (
                <div className="empty-rules">{t.emptyBlacklist}</div>
              ) : (
                <div className="blacklist-list">
                  {blacklist.map((username) => (
                    <div className="blacklist-item" key={username}>
                      <span>{username}</span>
                      <button
                        type="button"
                        className="remove-rule"
                        onClick={() => removeBlacklistUser(username)}
                        aria-label={`${t.removeUser}: ${username}`}
                        title={t.removeUser}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
        </div>
      </div>
      <nav className="bottom-navigation" aria-label={t.title}>
        <div className="bottom-pages" aria-label={navigation.find(group => group.key === category)?.label}>
          {navigation.find(group => group.key === category)?.items.map(item => {
            const Icon = tabIcons[item.key];
            return (
              <button key={item.key} type="button" className={tab === item.key ? "active" : ""}
                aria-current={tab === item.key ? "page" : undefined}
                onClick={() => selectTab(item.key, category)}>
                <Icon size={15} aria-hidden="true" />{item.label}
              </button>
            );
          })}
        </div>
        <div className="bottom-categories">
          {navigation.map(group => {
            const Icon = categoryIcons[group.key];
            return (
              <button key={group.key} type="button" className={category === group.key ? "active" : ""}
                aria-pressed={category === group.key} onClick={() => selectTab(group.items[0].key, group.key)}>
                <Icon size={19} aria-hidden="true" /><span>{group.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </main>
  );
}

export default App;
