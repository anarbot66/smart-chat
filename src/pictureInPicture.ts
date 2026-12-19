import { removeEmoji } from "./engine/chatEmoji";
import { BADGE_SELECTOR } from "./engine/chatDom";
import { channelFromPath } from "./engine/statistics";
import { DEFAULT_PIP_SETTINGS, normalizePipSettings, PIP_SETTINGS_KEY } from "./engine/pipSettings";
import type { PipSettings } from "./engine/pipSettings";

type DocumentPipApi = { requestWindow(options?: { width?: number; height?: number }): Promise<Window> };
type ChatRow = {
  source: HTMLElement;
  author: string;
  body: HTMLElement;
  authorElement: HTMLElement;
  color: string;
  badges: { src: string; label: string }[];
  roles: { key: string; label: string }[];
  markers: { key: string; label: string }[];
  highlight: string | null;
  roleHighlight: string | null;
  timestamp: string;
  copyText: string | null;
  hideEmotes: boolean;
  hideEmoji: boolean;
};

const PIP_STYLE = `
  * { box-sizing: border-box; }
  html, body { margin: 0; width: 100%; height: 100%; background: #101010; color: #f5f5f7;
    font: 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
  body { display: flex; flex-direction: column; overflow: hidden; }
  .sc-top { min-height: 34px; display: flex; align-items: center; gap: 3px; padding: 3px 8px;
    background: #18181b; border-bottom: 1px solid #303036; }
  .sc-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 650; }
  .sc-top button { display: grid; place-items: center; width: 28px; height: 28px; padding: 4px;
    color: #efeff1; background: transparent; border: 0; border-radius: 4px; cursor: pointer; }
  .sc-top button:hover, .sc-top button[aria-expanded="true"] { background: #303038; }
  .sc-top button:focus-visible { outline: 2px solid #bf94ff; }
  .sc-top svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.8;
    stroke-linecap: round; stroke-linejoin: round; }
  .sc-layout { display: flex; flex: 1; min-height: 0; min-width: 0; }
  .sc-video { flex: 1; min-width: 0; min-height: 0; display: grid; place-items: center; background: #000; }
  video.sc-pip-video { position: static !important; display: block !important; width: 100% !important;
    height: 100% !important; max-width: 100% !important; max-height: 100% !important;
    object-fit: contain !important; transform: none !important; }
  .sc-chat { width: clamp(150px, 30%, 340px); display: flex; flex-direction: column; min-height: 0;
    background: #18181b; padding: 6px 8px; border-left: 1px solid #303036; }
  .sc-chat-lines { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; scrollbar-width: thin; }
  .sc-compose { display: flex; gap: 4px; padding-top: 6px; border-top: 1px solid #303036; }
  .sc-compose input { width: 100%; min-width: 0; padding: 5px; background: #303036; color: #efeff1;
    border: 1px solid #45454d; border-radius: 4px; font: inherit; }
  .sc-compose button { background: #9147ff; color: white; border: 0; border-radius: 4px; cursor: pointer; }
  .sc-compose-status { color: #ffb4a9; font-size: 11px; }
  .sc-layout.left .sc-chat { order: -1; border-left: 0; border-right: 1px solid #303036; }
  .sc-chat[hidden] { display: none; }
  .sc-row { overflow-wrap: anywhere; padding: 4px 3px; line-height: 1.45; color: #efeff1; }
  .sc-author { font-weight: 700; margin-right: 4px; }
  .sc-time { color: #adadb8; font-size: 11px; margin-right: 5px; }
  .sc-copy { color: #adadb8; background: transparent; border: 0; border-radius: 3px;
    padding: 1px 4px; margin-left: 3px; cursor: pointer; opacity: 0; }
  .sc-row:hover .sc-copy, .sc-copy:focus-visible { opacity: 1; }
  .sc-copy:hover { background: #303038; color: #fff; }
  .sc-badge { width: 18px; height: 18px; vertical-align: middle; margin-right: 3px; }
  .sc-role, .sc-marker { display: inline-block; vertical-align: middle; font-size: 9px;
    font-weight: 750; line-height: 1.3; border-radius: 4px; padding: 2px 4px; margin-right: 4px; }
  .sc-role[data-role="broadcaster"] { color: #e6b95c; background: #e6b95c26; }
  .sc-role[data-role="moderator"] { color: #65d69a; background: #41be7d26; }
  .sc-role[data-role="vip"] { color: #c29aff; background: #a478ff29; }
  .sc-role[data-role="staff"] { color: #ed8cbd; background: #ed8cbd26; }
  .sc-role[data-role="bot"] { color: #73baff; background: #509bff26; }
  .sc-marker { color: #e6a04b; background: #e6a04b26; }
  .sc-marker[data-kind="spam"] { color: #ff6b6b; background: #ff4b4b26; }
  .sc-row img:not(.sc-badge) { max-height: 28px; max-width: 100%; vertical-align: middle; }
  .sc-row[data-highlight="important"] { background: #e0b24c1a; box-shadow: inset 3px 0 #d9aa45; }
  .sc-row[data-highlight="question"] { background: #559bff17; box-shadow: inset 3px 0 #5798ed; }
  .sc-row[data-highlight="useful"] { background: #dcdcdc12; box-shadow: inset 3px 0 #b8b8b8; }
  .sc-row[data-highlight="reaction"] { background: #a478ff17; box-shadow: inset 3px 0 #a47aff; }
  .sc-row[data-role-highlight="moderator"] { background: #37be7d1a; box-shadow: inset 3px 0 #42c98a; }
  .sc-row[data-role-highlight="vip"] { background: #f270a61a; box-shadow: inset 3px 0 #ec78aa; }
  .sc-row[data-role-highlight="bot"] { background: #37b9d21a; box-shadow: inset 3px 0 #42b9d2; }
  .sc-empty { color: #999; padding: 8px 0; font-size: 12px; }
`;

function copyBody(source: Node, doc: Document, into: Node, hideEmotes: boolean, hideEmoji: boolean, author: HTMLElement) {
  if (source === author) return;
  if (source instanceof HTMLElement &&
      (source.matches(BADGE_SELECTOR) || source.matches('[data-smart-chat-copy], [data-smart-chat-role], [data-smart-chat-repeat], [data-smart-chat-anti-paste], [aria-hidden="true"]') ||
       (hideEmotes && (source.tagName === "IMG" || source.tagName === "VIDEO")) ||
       (hideEmoji && source.hasAttribute("data-smart-chat-emoji")))) return;
  if (source.nodeType === Node.TEXT_NODE) {
    const text = source.textContent ?? "";
    into.appendChild(doc.createTextNode(hideEmoji ? removeEmoji(text) : text));
  } else if (source instanceof HTMLImageElement) {
    const image = doc.createElement("img");
    image.src = source.currentSrc || source.src;
    image.alt = source.alt;
    into.appendChild(image);
  } else if (source instanceof HTMLElement) {
    for (const child of source.childNodes) copyBody(child, doc, into, hideEmotes, hideEmoji, author);
  }
}

export function createPictureInPicture(
  getRows: () => ChatRow[], getLanguage: () => "ru" | "en",
  onPulse: () => void, sendMessage: (text: string) => Promise<"sent" | "unavailable" | "draft" | "blocked">
) {
  let settings: PipSettings = DEFAULT_PIP_SETTINGS;
  let pip: Window | null = null;
  let video: HTMLVideoElement | null = null;
  let captured: MediaStream | null = null;
  let preview: HTMLVideoElement | null = null;
  let channelPath = "";
  let chat: HTMLElement | null = null;
  let chatPanel: HTMLElement | null = null;
  let pulseTimer = 0;
  let playbackListener: (() => void) | null = null;
  let layout: HTMLElement | null = null;
  let chatButton: HTMLButtonElement | null = null;
  let renderTimer = 0;
  let opening = false;
  const rows = new Map<HTMLElement, { node: HTMLElement; signature: string }>();
  const api = () => (window as Window & { documentPictureInPicture?: DocumentPipApi }).documentPictureInPicture;

  const launcher = document.createElement("button");
  launcher.type = "button";
  launcher.title = "Smart Chat Picture-in-Picture";
  launcher.setAttribute("aria-label", launcher.title);
  launcher.style.cssText = "display:inline-flex;align-items:center;justify-content:center;flex:none;width:30px;height:30px;padding:4px;margin:0 3px;border:0;border-radius:4px;background:transparent;color:white;cursor:pointer";
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("width", "20");
  icon.setAttribute("height", "20");
  icon.setAttribute("fill", "none");
  icon.setAttribute("stroke", "currentColor");
  icon.setAttribute("stroke-width", "2");
  icon.setAttribute("aria-hidden", "true");
  const frame = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  frame.setAttribute("x", "2"); frame.setAttribute("y", "4");
  frame.setAttribute("width", "20"); frame.setAttribute("height", "16"); frame.setAttribute("rx", "2");
  const inset = document.createElementNS("http://www.w3.org/2000/svg", "rect");
  inset.setAttribute("x", "12"); inset.setAttribute("y", "11");
  inset.setAttribute("width", "8"); inset.setAttribute("height", "7"); inset.setAttribute("rx", "1");
  icon.append(frame, inset);
  launcher.appendChild(icon);
  launcher.addEventListener("mouseenter", () => { launcher.style.background = "#ffffff26"; });
  launcher.addEventListener("mouseleave", () => { launcher.style.background = "transparent"; });

  const updateLayout = () => {
    if (!layout || !chatPanel || !chatButton) return;
    layout.className = "sc-layout " + settings.chatSide;
    chatPanel.hidden = !settings.chatExpanded;
    chatButton.setAttribute("aria-expanded", String(settings.chatExpanded));
  };
  const render = () => {
    renderTimer = 0;
    if (!pip || pip.closed || !chat) return;
    const doc = pip.document;
    const data = getRows();
    const atBottom = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 45;
    const keep = new Set(data.map(row => row.source));
    for (const [source, entry] of rows) {
      if (!keep.has(source)) { entry.node.remove(); rows.delete(source); }
    }
    chat.querySelector(".sc-empty")?.remove();
    let previous: ChildNode | null = null;
    for (const row of data) {
      const signature = JSON.stringify([row.author, row.body.innerHTML,
        Array.from(row.body.querySelectorAll("img"), image => [image.src, image.alt]), row.color,
        row.badges, row.roles, row.markers, row.highlight, row.roleHighlight,
        row.timestamp, row.copyText, row.hideEmotes, row.hideEmoji]);
      let entry = rows.get(row.source);
      if (!entry || entry.signature !== signature) {
        const node = entry?.node ?? doc.createElement("div");
        node.className = "sc-row";
        if (row.highlight) node.dataset.highlight = row.highlight;
        else delete node.dataset.highlight;
        if (row.roleHighlight) node.dataset.roleHighlight = row.roleHighlight;
        else delete node.dataset.roleHighlight;
        node.replaceChildren();
        if (row.timestamp) {
          const time = doc.createElement("span");
          time.className = "sc-time"; time.textContent = row.timestamp;
          node.appendChild(time);
        }
        for (const badge of row.badges) {
          const image = doc.createElement("img");
          image.className = "sc-badge";
          image.src = badge.src;
          image.alt = badge.label;
          image.title = badge.label;
          node.appendChild(image);
        }
        for (const role of row.roles) {
          const badge = doc.createElement("span");
          badge.className = "sc-role";
          badge.dataset.role = role.key;
          badge.textContent = role.label;
          node.appendChild(badge);
        }
        const author = doc.createElement("span");
        author.className = "sc-author";
        author.textContent = row.author + ":";
        if (row.color) author.style.color = row.color;
        node.appendChild(author);
        for (const child of row.body.childNodes) copyBody(child, doc, node, row.hideEmotes, row.hideEmoji, row.authorElement);
        for (const marker of row.markers) {
          const badge = doc.createElement("span");
          badge.className = "sc-marker";
          badge.dataset.kind = marker.key;
          badge.textContent = marker.label;
          node.appendChild(badge);
        }
        if (row.copyText) {
          const copy = doc.createElement("button");
          copy.type = "button"; copy.className = "sc-copy"; copy.textContent = "⧉";
          copy.title = getLanguage() === "ru" ? "Скопировать сообщение" : "Copy message";
          copy.setAttribute("aria-label", copy.title);
          copy.addEventListener("click", () => {
            if (pip) void pip.navigator.clipboard.writeText(row.copyText!).catch(() => undefined);
          });
          node.appendChild(copy);
        }
        entry = { node, signature };
        rows.set(row.source, entry);
      }
      const next: ChildNode | null = previous ? previous.nextSibling : chat.firstChild;
      if (next !== entry.node) chat.insertBefore(entry.node, next);
      previous = entry.node;
    }
    if (!data.length) {
      const empty = doc.createElement("div");
      empty.className = "sc-empty";
      empty.textContent = getLanguage() === "ru" ? "Открой чат на странице Twitch" : "Open chat on the Twitch page";
      chat.appendChild(empty);
    }
    if (atBottom) chat.scrollTop = chat.scrollHeight;
  };
  const refresh = () => {
    if (pip && !renderTimer) renderTimer = pip.setTimeout(render, 150);
  };
  const cleanup = () => {
    if (renderTimer) (pip ?? window).clearTimeout(renderTimer);
    renderTimer = 0;
    if (pulseTimer) (pip ?? window).clearInterval(pulseTimer);
    pulseTimer = 0;
    if (video && playbackListener) {
      for (const event of ["playing", "pause", "waiting", "ended"]) video.removeEventListener(event, playbackListener);
    }
    playbackListener = null;
    if (preview) {
      preview.pause();
      preview.srcObject = null;
    }
    captured?.getTracks().forEach(track => track.stop());
    pip = null; video = null; captured = null; preview = null;
    chat = null; chatPanel = null; layout = null; chatButton = null;
    rows.clear();
    onPulse();
    tick();
  };
  const closePip = () => { if (pip && !pip.closed) pip.close(); };
  const findVideo = () => {
    if (!channelFromPath(location.pathname)) return undefined;
    return Array.from(document.querySelectorAll("video")).find(v => {
      const rect = v.getBoundingClientRect();
      return v.readyState >= 2 && rect.width >= 160 && rect.height >= 90;
    });
  };
  const open = async () => {
    if (pip || opening) return;
    if (!api()) {
      notify(getLanguage() === "ru" ? "Document PiP недоступен в этом браузере" : "Document PiP is unavailable in this browser");
      return;
    }
    const candidate = findVideo();
    if (!candidate) {
      notify(getLanguage() === "ru" ? "Видеоплеер ещё не готов" : "The video player is not ready yet");
      return;
    }
    const capture = (candidate as HTMLVideoElement & {
      captureStream?: () => MediaStream;
    }).captureStream;
    if (!capture) {
      notify(getLanguage() === "ru" ? "Плеер не поддерживает захват видео" : "Video capture is unavailable");
      return;
    }
    opening = true;
    try {
      // Keep the original player in place so Twitch and other extensions retain it.
      captured = capture.call(candidate);
      // requestWindow must run directly from the user's click.
      const windowPip = await api()!.requestWindow({ width: 850, height: 440 });
      pip = windowPip;
      video = candidate;
      channelPath = location.pathname;
      const doc = windowPip.document;
      const style = doc.createElement("style");
      style.textContent = PIP_STYLE;
      doc.head.appendChild(style);
      const top = doc.createElement("header");
      top.className = "sc-top";
      const title = doc.createElement("span");
      title.className = "sc-title";
      title.textContent = location.pathname.split("/")[1] || "Twitch";
      top.appendChild(title);
      const ru = getLanguage() === "ru";
      const button = (label: string, path: string, action: () => void) => {
        const el = doc.createElement("button");
        el.type = "button";
        el.title = label;
        el.setAttribute("aria-label", label);
        const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("aria-hidden", "true");
        const shape = doc.createElementNS("http://www.w3.org/2000/svg", "path");
        shape.setAttribute("d", path);
        svg.appendChild(shape);
        el.appendChild(svg);
        el.addEventListener("click", action);
        top.appendChild(el);
        return el;
      };
      chatButton = button(ru ? "Показать или скрыть чат" : "Show or hide chat",
        "M4 5h16v12H9l-5 4V5Z", () => {
        settings = { ...settings, chatExpanded: !settings.chatExpanded };
        updateLayout();
        void chrome.storage.local.set({ [PIP_SETTINGS_KEY]: settings });
        refresh();
      });
      button(ru ? "Перейти на стрим" : "Go to stream", "M14 4h6v6 M20 4l-9 9 M10 6H5v14h14v-5", () => {
        void chrome.runtime.sendMessage({ type: "smart-chat-pip-focus" }).then(result => {
          if (result?.ok) closePip();
        }).catch(() => undefined);
      });
      button(ru ? "Свернуть" : "Minimize", "M5 16h14", closePip);
      button(ru ? "Закрыть стрим" : "Close stream", "M6 6l12 12 M18 6L6 18", () => {
        video?.pause();
        void chrome.runtime.sendMessage({ type: "smart-chat-pip-close" }).then(result => {
          if (!result?.ok) video?.pause();
          closePip();
        }).catch(() => closePip());
      });
      layout = doc.createElement("main");
      const videoArea = doc.createElement("div");
      videoArea.className = "sc-video";
      chatPanel = doc.createElement("aside");
      chatPanel.className = "sc-chat";
      chat = doc.createElement("div");
      chat.className = "sc-chat-lines";
      const form = doc.createElement("form");
      form.className = "sc-compose";
      const input = doc.createElement("input");
      input.type = "text"; input.maxLength = 500;
      input.placeholder = ru ? "Сообщение" : "Message";
      input.setAttribute("aria-label", input.placeholder);
      const submit = doc.createElement("button");
      submit.type = "submit"; submit.textContent = "➤";
      submit.title = ru ? "Отправить" : "Send";
      submit.setAttribute("aria-label", submit.title);
      const status = doc.createElement("div");
      status.className = "sc-compose-status"; status.setAttribute("role", "status");
      form.append(input, submit);
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        const text = input.value.trim();
        if (!text || submit.disabled) return;
        submit.disabled = true;
        void sendMessage(text).then(result => {
          if (result === "sent") { input.value = ""; status.textContent = ""; }
          else if (result === "draft") status.textContent = ru ? "В поле Twitch уже есть черновик." : "Twitch has an existing draft.";
          else if (result === "unavailable") status.textContent = ru ? "Открой чат Twitch и войди в аккаунт." : "Open Twitch chat and sign in.";
          else status.textContent = ru ? "Twitch не подтвердил отправку. Проверь чат." : "Twitch did not confirm sending. Check chat.";
        }).catch(() => {
          status.textContent = ru ? "Не удалось отправить сообщение." : "Could not send message.";
        }).finally(() => { submit.disabled = false; });
      });
      chatPanel.append(chat, form, status);
      doc.body.append(top, layout);
      layout.append(videoArea, chatPanel);
      preview = doc.createElement("video");
      preview.className = "sc-pip-video";
      preview.muted = true;
      preview.autoplay = true;
      preview.playsInline = true;
      preview.srcObject = captured;
      videoArea.appendChild(preview);
      void preview.play().catch(() => undefined);
      windowPip.addEventListener("pagehide", cleanup, { once: true });
      playbackListener = () => onPulse();
      for (const event of ["playing", "pause", "waiting", "ended"]) candidate.addEventListener(event, playbackListener);
      // Timers in the visible PiP window continue when the original tab is backgrounded.
      pulseTimer = windowPip.setInterval(() => { onPulse(); refresh(); }, 1000);
      onPulse();
      updateLayout();
      render();
    } catch {
      notify(getLanguage() === "ru" ? "Не удалось открыть PiP" : "Could not open PiP");
      if (pip) { pip.close(); cleanup(); }
      else {
        captured?.getTracks().forEach(track => track.stop());
        captured = null;
      }
    } finally { opening = false; }
  };
  const notice = document.createElement("div");
  notice.style.cssText = "position:fixed;z-index:2147483647;background:#222;color:#fff;border:1px solid #666;border-radius:7px;padding:8px 10px;font:12px sans-serif;pointer-events:none;display:none";
  let noticeTimer = 0;
  function notify(message: string) {
    const rect = launcher.getBoundingClientRect();
    notice.textContent = message;
    notice.style.left = rect.left + "px";
    notice.style.top = rect.bottom + 5 + "px";
    notice.style.display = "block";
    window.clearTimeout(noticeTimer);
    noticeTimer = window.setTimeout(() => { notice.style.display = "none"; }, 4000);
  }
  launcher.addEventListener("click", (event) => {
    event.stopPropagation();
    void open();
  });
  const tick = () => {
    if (pip && (location.pathname !== channelPath || !video?.isConnected)) {
      closePip();
      return;
    }
    if (pip || !channelFromPath(location.pathname)) {
      launcher.remove();
      notice.remove();
      return;
    }
    const groups = Array.from(document.querySelectorAll<HTMLElement>(".player-controls__right-control-group"));
    const group = groups.find(element => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }) ?? groups[0];
    if (!group) { launcher.remove(); notice.remove(); return; }
    if (launcher.parentElement !== group) group.prepend(launcher);
    if (notice.parentElement !== group) group.appendChild(notice);
  };
  const timer = window.setInterval(tick, 1000);
  document.addEventListener("fullscreenchange", tick);
  const controlObserver = new MutationObserver(() => {
    if (!pip && !launcher.isConnected) tick();
  });
  controlObserver.observe(document.body, { childList: true, subtree: true });
  void chrome.storage.local.get(PIP_SETTINGS_KEY).then(data => {
    settings = normalizePipSettings(data[PIP_SETTINGS_KEY]); updateLayout();
  }).catch(() => undefined);
  const onStorage = (changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
    if (area === "local" && changes[PIP_SETTINGS_KEY]) {
      settings = normalizePipSettings(changes[PIP_SETTINGS_KEY].newValue); updateLayout(); refresh();
    }
  };
  chrome.storage.onChanged.addListener(onStorage);
  window.addEventListener("pagehide", () => {
    closePip(); window.clearInterval(timer); window.clearTimeout(noticeTimer);
    controlObserver.disconnect();
    document.removeEventListener("fullscreenchange", tick);
  }, { once: true });
  tick();
  return { refresh, isPlaying: () => !!pip && !pip.closed && !!video && !video.paused && !video.ended && video.readyState >= 2 };
}
