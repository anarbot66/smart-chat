import type { UserRole } from "./userRoles";

export type ChatLanguage = "ru" | "en";

const ROLE_LABELS: Record<ChatLanguage, Record<UserRole, string>> = {
  en: {
    broadcaster: "STREAMER",
    moderator: "MOD",
    vip: "VIP",
    staff: "STAFF",
    bot: "BOT",
  },
  ru: {
    broadcaster: "СТРИМЕР",
    moderator: "МОД",
    vip: "VIP",
    staff: "STAFF",
    bot: "БОТ",
  },
};

export function getRoleLabel(role: UserRole, language: ChatLanguage): string {
  return ROLE_LABELS[language][role];
}

export function getRoleTitle(roleLabel: string, language: ChatLanguage): string {
  return language === "ru"
    ? `Роль Twitch: ${roleLabel}`
    : `Twitch role: ${roleLabel}`;
}
