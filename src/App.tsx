
import { useEffect, useState } from "react";
import "./App.scss";
import { Checkbox } from "./components/Checkbox";
import { Select } from "./components/Select";
import { Statistics } from "./components/Statistics";
import { WatchStatistics } from "./components/WatchStatistics";
import { PipSettings } from "./components/PipSettings";

type Mode = "clean" | "smart" | "highlight";
type Language = "ru" | "en";
type Tab = "general" | "filters" | "cleanup" | "content" | "roles" | "appearance" | "tools" | "statistics" | "watch-statistics" | "pip";
type Category = "general" | "intelligence" | "appearance" | "filtering" | "tools" | "statistics";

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
  mode: Mode;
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
  mode: "smart",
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
    mode: "Режим работы",
    modes: {
      clean: "Чистый",
      smart: "Умный",
      highlight: "Важное",
    },
    descriptions: {
      clean: "Убирает спам и повторяющиеся сообщения.",
      smart: "Анализирует чат и выделяет главное.",
      highlight: "Помогает замечать важные сообщения.",
    },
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
    mode: "Operating mode",
    modes: {
      clean: "Clean",
      smart: "Smart",
      highlight: "Highlights",
    },
    descriptions: {
      clean: "Removes spam and repeated messages.",
      smart: "Analyzes chat and highlights what matters.",
      highlight: "Helps you notice important messages.",
    },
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
  const [mode, setMode] = useState<Mode>(DEFAULT_SETTINGS.mode);
  const [language, setLanguage] = useState<Language>(() => {
    return localStorage.getItem(LANGUAGE_KEY) === "en" ? "en" : "ru";
  });

  const [tab, setTab] = useState<Tab>("general");
  const [category, setCategory] = useState<Category>("general");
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
        console.error("[Smart Chat] Settings load error:", chrome.runtime.lastError.message);
        setSettingsLoaded(true);
        return;
      }

      const saved = result[STORAGE_KEY] as Partial<ChatSettings> | undefined;

      if (saved) {
        if (saved.language === "ru" || saved.language === "en") {
          setLanguage(saved.language);
        }

        if (
          saved.mode === "clean" ||
          saved.mode === "smart" ||
          saved.mode === "highlight"
        ) {
          setMode(saved.mode);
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
      mode,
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
          console.error("[Smart Chat] Settings save error:", chrome.runtime.lastError.message);
          return;
        }

        console.info("[Smart Chat] Settings saved:", settings);
      }
    );
  }, [mode, language, filters, roles, quickCopy, hideBadges, hideEmotes, hideEmoji, repeatLabels, antiPaste, antiPasteWindowSeconds, hideCookieBanner, blacklist, settingsLoaded]);

  useEffect(() => {
    chrome.storage.local.get(CONTENT_RULES_KEY, (result) => {
      if (chrome.runtime.lastError) {
        console.error("[Smart Chat] Content rules load error:", chrome.runtime.lastError.message);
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
          console.error("[Smart Chat] Content rules save error:", chrome.runtime.lastError.message);
          return;
        }

        console.info("[Smart Chat] Content rules saved:", contentRules);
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
  ];

  const selectTab = (nextTab: Tab, nextCategory: Category) => {
    setTab(nextTab);
    setCategory(nextCategory);
  };

  return (
    <main className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-name">Smart Chat</span>
        </div>
      </header>

      <div className="settings-layout">
        <nav className="sidebar" aria-label={t.title}>
          {navigation.map((group) => (
            <div className="sidebar-group" key={group.key}>
              <button
                type="button"
                className={`sidebar-category ${category === group.key ? "active" : ""}`}
                onClick={() => selectTab(group.items[0].key, group.key)}
                aria-pressed={category === group.key}
              >
                {group.label}
              </button>

              <div className="sidebar-subcategories">
                {group.items.map((item) => (
                  <button
                    type="button"
                    key={item.key}
                    className={`sidebar-subcategory ${tab === item.key ? "active" : ""}`}
                    onClick={() => selectTab(item.key, group.key)}
                    aria-current={tab === item.key ? "page" : undefined}
                  >
                    <span className="sidebar-indicator" aria-hidden="true" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="content" key={tab}>
        {tab === "pip" && <PipSettings language={language} />}
        {tab === "statistics" && <Statistics language={language} />}
        {tab === "watch-statistics" && <WatchStatistics language={language} />}

        {tab === "general" && (
          <>
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <h2>{t.mode}</h2>
                  <p>{t.descriptions[mode]}</p>
                </div>
              </div>

              <div className="mode-selector">
                {(["clean", "smart", "highlight"] as Mode[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={`mode-card ${mode === item ? "active" : ""}`}
                    onClick={() => setMode(item)}
                    aria-pressed={mode === item}
                  >
                    <span className={`mode-symbol mode-${item}`}>
                      {item === "clean" ? "◌" : item === "smart" ? "✳" : "✦"}
                    </span>
                    <span>{t.modes[item]}</span>
                    {mode === item && <span className="mode-check">✓</span>}
                  </button>
                ))}
              </div>
            </section>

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
    </main>
  );
}

export default App;
