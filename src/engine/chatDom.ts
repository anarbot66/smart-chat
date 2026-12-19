export const MESSAGE_SELECTOR = [
  '[data-a-target="chat-line-message"]',
  '[data-test-selector="chat-line-message"]',
  '.chat-scrollable-area__message-container .chat-line__message',
  '.seventv-chat-message',
  '.seventv-message',
].join(", ");

const AUTHOR_SELECTORS = [
  '[data-a-target="chat-message-username"]',
  '.seventv-chat-user-username',
  '.seventv-chat-username',
  '.seventv-chat-user',
  '.seventv-username',
  '.chat-author__display-name',
];

const BODY_SELECTORS = [
  '[data-a-target="chat-line-message-body"]',
  '.seventv-chat-message-body',
  '.seventv-message-body',
  '[data-a-target="chat-message-text"]',
];

export const BADGE_SELECTOR = [
  'button[data-a-target="chat-badge"] img',
  '.seventv-chat-badge img',
  'img.seventv-chat-badge',
].join(", ");

function firstMatch(root: HTMLElement, selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    const match = root.querySelector<HTMLElement>(selector);
    if (match) return match;
  }
  return null;
}

export function findChatParts(root: HTMLElement) {
  const author = firstMatch(root, AUTHOR_SELECTORS);
  const body = firstMatch(root, BODY_SELECTORS);
  return author && body ? { author, body } : null;
}

// Some renderers put emotes between text nodes. Read their accessible names in
// document order without changing nodes owned by Twitch or another extension.
export function readChatBody(body: HTMLElement, author: HTMLElement): string {
  const read = (node: Node): string => {
    if (node === author) return "";
    if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
    if (!(node instanceof HTMLElement)) return "";
    if (node.matches('script, style, [aria-hidden="true"], [data-smart-chat-copy], [data-smart-chat-role], [data-smart-chat-repeat], [data-smart-chat-anti-paste]')) return "";
    if (node.matches(BADGE_SELECTOR) || node.matches('button[data-a-target="chat-badge"], .seventv-chat-badge')) return "";
    if (node instanceof HTMLImageElement) return node.alt || node.title;
    return Array.from(node.childNodes, read).join("");
  };
  return read(body).trim();
}

// A renderer may nest its own line inside a Twitch line. Process the outer
// line once, so statistics and filters are not applied twice.
export function isChatLine(element: HTMLElement): boolean {
  return element.matches(MESSAGE_SELECTOR) && !element.parentElement?.closest(MESSAGE_SELECTOR);
}
