import { useEffect, useState } from "react";
import { channelFromPath, emptyCounters } from "../engine/statistics";
import type { Counters, StreamStatistics } from "../engine/statistics";
import { formatWatchTime } from "../engine/watchTime";
import type { WatchSession } from "../engine/watchTime";
import { StatisticsBackup } from "./StatisticsBackup";
import "./Statistics.scss";

type StatisticsData = { total: Counters; stream: StreamStatistics | null; watch?: WatchSession | null };

const labels = {
  ru: {
    watch: "Время просмотра", stream: "Текущий стрим", total: "За всё время", empty: "Открой канал Twitch, чтобы увидеть статистику стрима.",
    messages: "Сообщения", questions: "Вопросы", reactions: "Реакции", reactionMoments: "Моменты реакций",
    important: "Важные сообщения", hidden: "Скрыто сообщений", hiddenSpam: "Из-за спама",
    hiddenContent: "По словам", hiddenBlacklist: "Из чёрного списка", hiddenBots: "Из-за ботов",
    error: "Не удалось загрузить статистику.",
  },
  en: {
    watch: "Watch time", stream: "Current stream", total: "All time", empty: "Open a Twitch channel to see stream statistics.",
    messages: "Messages", questions: "Questions", reactions: "Reactions", reactionMoments: "Reaction moments",
    important: "Important messages", hidden: "Hidden messages", hiddenSpam: "Due to spam",
    hiddenContent: "By content rules", hiddenBlacklist: "From blacklist", hiddenBots: "Due to bots",
    error: "Could not load statistics.",
  },
};

export function Statistics({ language }: { language: "ru" | "en" }) {
  const [data, setData] = useState<StatisticsData>({ total: emptyCounters(), stream: null });
  const [error, setError] = useState(false);
  const [now, setNow] = useState(Date.now);
  const t = labels[language];

  useEffect(() => {
    let disposed = false;
    const load = async () => {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const url = tab?.url ? new URL(tab.url) : null;
        const channel = url?.hostname === "www.twitch.tv" ? channelFromPath(url.pathname) : null;
        const response = await chrome.runtime.sendMessage({
          type: "smart-chat-stats-read", tabId: channel ? tab?.id : undefined,
        }) as StatisticsData & { error?: boolean };
        if (response.error) throw new Error("Statistics unavailable");
        if (!disposed) {
          setData({ ...response, stream: response.stream?.channel === channel ? response.stream : null,
            watch: response.watch?.channel === channel ? response.watch : null });
          setError(false);
        }
      } catch {
        if (!disposed) setError(true);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 2000);
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { disposed = true; window.clearInterval(timer); window.clearInterval(clock); };
  }, []);

  const rows: (keyof Counters)[] = [
    "messages", "questions", "reactions", "reactionMoments", "important",
    "hidden", "hiddenSpam", "hiddenContent", "hiddenBlacklist", "hiddenBots",
  ];
  const renderCounters = (counters: Counters) => (
    <dl className="statistics-list">
      {rows.map((key) => (
        <div key={key} className={key.startsWith("hidden") && key !== "hidden" ? "statistics-subrow" : ""}>
          <dt>{t[key]}</dt><dd>{(counters[key] ?? 0).toLocaleString(language)}</dd>
        </div>
      ))}
    </dl>
  );

  return (
    <div className="statistics">
      {error && <p role="status">{t.error}</p>}
      <section className="panel">
        <div className="panel-heading">
          <div><h2>{t.stream}</h2>{data.stream && <p>{data.stream.channel}</p>}</div>
        </div>
        {data.watch && (
          <div className="statistics-watch">
            <span>{t.watch}</span>
            <strong>{formatWatchTime(data.watch.durationMs + (data.watch.playing ?
              Math.max(0, Math.min(7000, now - data.watch.lastEnd)) : 0), true)}</strong>
          </div>
        )}
        {data.stream ? renderCounters(data.stream.counters) : <p className="statistics-empty">{t.empty}</p>}
      </section>
      <section className="panel">
        <div className="panel-heading"><h2>{t.total}</h2></div>
        {renderCounters(data.total)}
      </section>
      <StatisticsBackup language={language} />
    </div>
  );
}
