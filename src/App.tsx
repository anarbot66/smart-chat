
import { useEffect, useState } from "react";
import "./App.scss";

type Mode = "clean" | "smart" | "highlight";
type Language = "ru" | "en";
type Tab = "general" | "filters" | "content" | "roles";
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
  filters: Filters;
  roles: UserRoles;
};

const STORAGE_KEY = "smart-chat-settings";
const LANGUAGE_KEY = "smart-chat-language";
const CONTENT_RULES_KEY = "smart-chat-content-rules";

const DEFAULT_SETTINGS: ChatSettings = {
  mode: "smart",
  filters: {
    spam: true,
    questions: true,
    highlights: true,
    hideSpammers: false,
  },
  roles: {
    enabled: true,
    broadcaster: true,
    moderator: true,
    vip: true,
    staff: true,
    bot: true,
  },
};

const translations = {
  ru: {
    title: "Настройки",
    subtitle: "Настрой чат под себя",
    general: "Общие",
    filtersTab: "Фильтры",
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
    ruleHint: "Регистр не учитывается. Правила применяются сразу во всех режимах.",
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
    questions: "Вопросы",
    questionsDescription: "Выделяет вопросы и просьбы зрителей",
    highlights: "Важные сообщения",
    highlightsDescription: "Подсвечивает полезные сообщения и реакции",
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
  },
  en: {
    title: "Settings",
    subtitle: "Make chat your own",
    general: "General",
    filtersTab: "Filters",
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
    ruleHint: "Case-insensitive. Rules apply in every chat mode.",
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
    questions: "Questions",
    questionsDescription: "Highlights viewer questions and requests",
    highlights: "Important messages",
    highlightsDescription: "Highlights useful messages and reactions",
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
  },
};

function App() {
  const [mode, setMode] = useState<Mode>(DEFAULT_SETTINGS.mode);
  const [language, setLanguage] = useState<Language>(() => {
    return localStorage.getItem(LANGUAGE_KEY) === "en" ? "en" : "ru";
  });

  const [tab, setTab] = useState<Tab>("general");
  const [filters, setFilters] = useState<Filters>(DEFAULT_SETTINGS.filters);
  const [roles, setRoles] = useState<UserRoles>(DEFAULT_SETTINGS.roles);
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
      }

      setSettingsLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;

    const settings: ChatSettings = {
      mode,
      filters,
      roles,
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
  }, [mode, filters, roles, settingsLoaded]);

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
  ];

  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: "general", label: t.general, icon: "sliders" },
    { key: "filters", label: t.filtersTab, icon: "filter" },
    { key: "content", label: t.contentTab, icon: "ban" },
    { key: "roles", label: t.rolesTab, icon: "users" },
  ];

  return (
    <main className="app">
      <header className="header">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true">
            <img
    src="/smart-chat-source.png"
    alt="Smart Chat"
  />
          </div>
          <span className="brand-name">Smart Chat</span>
        </div>

        <span className="version-badge">1.0.0</span>
      </header>

      <nav className="tabs" aria-label={t.title}>
        {tabs.map((item) => (
          <button
            type="button"
            key={item.key}
            className={`tab ${tab === item.key ? "active" : ""}`}
            onClick={() => setTab(item.key)}
            aria-pressed={tab === item.key}
          >
            <span className={`tab-icon icon-${item.icon}`} aria-hidden="true">
              {item.icon === "sliders" && "☷"}
              {item.icon === "filter" && "▽"}
              {item.icon === "users" && "♙"}
              {item.icon === "ban" && "⊘"}
            </span>
            {item.label}
          </button>
        ))}
      </nav>

      <div className="content" key={tab}>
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
                {Object.values(filters).filter(Boolean).length}/4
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

            <div className="info-note content-rule-note">
              <span className="info-icon">i</span>
              <p>{t.ruleHint}</p>
            </div>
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

                    <input
                      type="checkbox"
                      checked={roles[option.key]}
                      disabled={!roles.enabled}
                      onChange={() => toggleRole(option.key)}
                    />
                  </label>
                ))}
              </div>
            </section>

            <div className="info-note">
              <span className="info-icon">i</span>
              <p>
                {language === "ru"
                  ? "Smart Chat не изменяет оригинальные значки Twitch. Метки расширения отображаются рядом с ними."
                  : "Smart Chat does not modify original Twitch badges. Extension labels appear next to them."}
              </p>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

export default App;
