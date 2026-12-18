import { useRef, useState } from "react";
import { createBackup, parseBackup } from "../engine/statisticsBackup";
import { STATS_KEY } from "../engine/statistics";
import { WATCH_KEY } from "../engine/watchTime";
import type { StatisticsBackup as Backup } from "../engine/statisticsBackup";
import "./Statistics.scss";

const labels = {
  ru: {
    title: "Резервная копия", hint: "Сохрани статистику и время просмотра в файл перед удалением расширения.",
    export: "Экспортировать", import: "Выбрать файл", confirm: "Восстановить", cancel: "Отмена",
    merge: "При восстановлении для каждого счётчика и канала сохранится большее значение. Повторный импорт не удвоит данные.",
    exported: "Файл подготовлен к скачиванию.", restored: "Статистика восстановлена.",
    error: "Не удалось обработать файл статистики.",
  },
  en: {
    title: "Statistics backup", hint: "Export statistics and watch time before removing the extension.",
    export: "Export", import: "Choose file", confirm: "Restore", cancel: "Cancel",
    merge: "Restore keeps the larger value for each counter and channel. Importing the same file twice will not double the data.",
    exported: "Download prepared.", restored: "Statistics restored.",
    error: "Could not process the statistics file.",
  },
};

export function StatisticsBackup({ language }: { language: "ru" | "en" }) {
  const t = labels[language];
  const input = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [status, setStatus] = useState("");

  const exportFile = async () => {
    try {
      const stored = await chrome.storage.local.get([STATS_KEY, WATCH_KEY]);
      const result = createBackup(stored[STATS_KEY], stored[WATCH_KEY], Date.now());
      const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `smart-chat-statistics-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      setStatus(t.exported);
    } catch (error) {
      console.error("[Smart Chat] Statistics export failed", error);
      setStatus(t.error);
    }
  };

  const selectFile = async (file?: File) => {
    if (!file) return;
    try {
      setBackup(parseBackup(JSON.parse(await file.text()) as unknown));
      setStatus("");
    } catch { setBackup(null); setStatus(t.error); }
    if (input.current) input.current.value = "";
  };

  const restore = async () => {
    if (!backup) return;
    try {
      const result = await chrome.runtime.sendMessage({ type: "smart-chat-backup-import", backup }) as { ok?: boolean };
      if (!result.ok) throw new Error("Import failed");
      setBackup(null);
      setStatus(t.restored);
    } catch { setStatus(t.error); }
  };

  return (
    <section className="panel statistics-backup">
      <div className="panel-heading"><div><h2>{t.title}</h2><p>{t.hint}</p></div></div>
      <div className="backup-actions">
        <button type="button" onClick={() => void exportFile()}>{t.export}</button>
        <button type="button" onClick={() => input.current?.click()}>{t.import}</button>
        <input ref={input} type="file" accept=".json,application/json" hidden
          onChange={(event) => void selectFile(event.target.files?.[0])} />
      </div>
      {backup && (
        <div className="backup-preview">
          <p>{t.merge}</p>
          <div className="backup-actions">
            <button type="button" onClick={() => void restore()}>{t.confirm}</button>
            <button type="button" onClick={() => setBackup(null)}>{t.cancel}</button>
          </div>
        </div>
      )}
      {status && <p className="statistics-hint" role="status">{status}</p>}
    </section>
  );
}
