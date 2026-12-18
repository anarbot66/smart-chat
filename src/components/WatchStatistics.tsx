import { useEffect, useState } from "react";
import { formatWatchTime } from "../engine/watchTime";
import type { WatchHistory } from "../engine/watchTime";
import "./Statistics.scss";

type WatchData = { history: WatchHistory; bytes: number; quota: number };

const labels = {
  ru: {
    title: "Просмотр по каналам", total: "Всего просмотрено", empty: "Пока нет данных о просмотре.",
    search: "Найти канал", noResults: "Каналы не найдены",
    hint: "Время учитывается при воспроизведении видео в видимой вкладке Twitch. Данные хранятся на этом устройстве.",
    error: "Не удалось загрузить время просмотра.", channels: "Каналов",
  },
  en: {
    title: "Watch time by channel", total: "Total watch time", empty: "No watch history yet.",
    search: "Find a channel", noResults: "No matching channels",
    hint: "Time is counted while video plays in a visible Twitch tab. Data stays on this device.",
    error: "Could not load watch time.", channels: "Channels",
  },
};

export function WatchStatistics({ language }: { language: "ru" | "en" }) {
  const [data, setData] = useState<WatchData | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState(false);
  const t = labels[language];

  useEffect(() => {
    let disposed = false;
    const load = async () => {
      try {
        const result = await chrome.runtime.sendMessage({ type: "smart-chat-watch-read" }) as WatchData & { error?: boolean };
        if (result.error) throw new Error("Watch history unavailable");
        if (!disposed) { setData(result); setError(false); }
      } catch {
        if (!disposed) setError(true);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 5000);
    return () => { disposed = true; window.clearInterval(timer); };
  }, []);

  const entries = Object.entries(data?.history ?? {}).sort((a, b) => b[1].durationMs - a[1].durationMs);
  const total = entries.reduce((sum, [, channel]) => sum + channel.durationMs, 0);
  const filtered = entries.filter(([channel]) => channel.includes(query.trim().toLowerCase()));

  return (
    <div className="watch-statistics">
      {error && <p role="status">{t.error}</p>}
      <section className="panel">
        <div className="panel-heading"><h2>{t.total}</h2></div>
        <div className="watch-total">{formatWatchTime(total, true)}</div>
        <div className="statistics-watch"><span>{t.channels}</span><strong>{entries.length}</strong></div>
      </section>
      <section className="panel">
        <div className="panel-heading"><h2>{t.title}</h2></div>
        <input className="rule-input" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
          placeholder={t.search} aria-label={t.search} />
        {filtered.length ? (
          <dl className="statistics-list watch-channel-list">
            {filtered.map(([channel, record]) => (
              <div key={channel}><dt>{channel}</dt><dd>{formatWatchTime(record.durationMs, true)}</dd></div>
            ))}
          </dl>
        ) : <p className="statistics-empty">{entries.length ? t.noResults : t.empty}</p>}
      </section>
    </div>
  );
}
