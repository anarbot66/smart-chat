import { findChatParts, isChatLine, MESSAGE_SELECTOR } from "./chatDom";

const EMOJI_PATTERN = /(?:\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?)*)|(?:\p{Regional_Indicator}{2})|(?:[0-9#*]\uFE0F?\u20E3)/gu;
const HIGHLIGHT_NAME = "smart-chat-hidden-emoji";
let frame = 0;

export function removeEmoji(text: string): string {
  return text.replace(EMOJI_PATTERN, "");
}

// Highlight ranges leave Twitch and extension-owned text nodes intact.
export function scheduleEmojiVisibility(hidden: boolean): void {
  if (!("highlights" in CSS) || typeof Highlight === "undefined") return;
  if (!hidden) {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    CSS.highlights.delete(HIGHLIGHT_NAME);
    return;
  }
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    const highlight = new Highlight();
    for (const line of document.querySelectorAll<HTMLElement>(MESSAGE_SELECTOR)) {
      if (!isChatLine(line)) continue;
      const parts = findChatParts(line);
      if (!parts) continue;
      const walker = document.createTreeWalker(parts.body, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        if (node.parentElement?.closest('a, button, [aria-hidden="true"], [data-smart-chat-copy]')) continue;
        for (const match of (node.textContent ?? "").matchAll(EMOJI_PATTERN)) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          highlight.add(range);
        }
      }
    }
    CSS.highlights.set(HIGHLIGHT_NAME, highlight);
  });
}
