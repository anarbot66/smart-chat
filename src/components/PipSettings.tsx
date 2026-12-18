import { useEffect, useState } from "react";
import { DEFAULT_PIP_SETTINGS, normalizePipSettings, PIP_SETTINGS_KEY } from "../engine/pipSettings";
import type { PipSettings as Settings } from "../engine/pipSettings";
import { Select } from "./Select";

export function PipSettings({ language }: { language: "ru" | "en" }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_PIP_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const ru = language === "ru";
  useEffect(() => {
    void chrome.storage.local.get(PIP_SETTINGS_KEY).then((data) => {
      setSettings(normalizePipSettings(data[PIP_SETTINGS_KEY]));
      setLoaded(true);
    }).catch(() => setLoaded(true));
  }, []);
  const save = (next: Settings) => {
    setSettings(next);
    void chrome.storage.local.set({ [PIP_SETTINGS_KEY]: next });
  };
  return (
    <section className="panel">
      <div className="panel-heading"><div>
        <h2>{ru ? "Картинка в картинке" : "Picture-in-Picture"}</h2>
        <p>{ru ? "Настройки плавающего окна Twitch" : "Floating Twitch window settings"}</p>
      </div></div>
      <div className="settings-list">
        <div className="setting">
          <div className="setting-copy"><span className="setting-name">{ru ? "Сторона чата" : "Chat side"}</span></div>
          <Select label={ru ? "Сторона чата" : "Chat side"} value={settings.chatSide} disabled={!loaded}
            options={[{ value: "left", label: ru ? "Слева" : "Left" }, { value: "right", label: ru ? "Справа" : "Right" }]}
            onChange={(chatSide) => save({ ...settings, chatSide })} />
        </div>
        <div className="setting">
          <div className="setting-copy">
            <span className="setting-name">{ru ? "Разворачивать чат" : "Expand chat"}</span>
            <span className="setting-description">{ru ? "Показывать чат при открытии окна" : "Show chat when the window opens"}</span>
          </div>
          <button type="button" className={`toggle ${settings.chatExpanded ? "active" : ""}`} disabled={!loaded}
            aria-label={ru ? "Разворачивать чат" : "Expand chat"} aria-pressed={settings.chatExpanded}
            onClick={() => save({ ...settings, chatExpanded: !settings.chatExpanded })}><span /></button>
        </div>
      </div>
    </section>
  );
}
