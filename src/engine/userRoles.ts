
export type UserRole =
  | "broadcaster"
  | "moderator"
  | "vip"
  | "staff"
  | "bot";

export type UserRoleInfo = {
  roles: UserRole[];
  isBroadcaster: boolean;
  isModerator: boolean;
  isVip: boolean;
  isStaff: boolean;
  isBot: boolean;
};

const ROLE_PATTERNS: Record<UserRole, RegExp[]> = {
  broadcaster: [
    /broadcaster/i,
    /стример/i,
    /ведущий(?!\s+модератор)/i,
  ],
  moderator: [
    /moderator/i,
    /модератор/i,
    /ведущий модератор/i,
    /lead moderator/i,
  ],
  vip: [/\bvip\b/i],
  staff: [/\bstaff\b/i, /сотрудник twitch/i],
  bot: [/\bbot\b/i, /бот/i],
};

const ROLE_PRIORITY: UserRole[] = [
  "broadcaster",
  "moderator",
  "vip",
  "staff",
  "bot",
];

export function detectUserRoles(
  badges: readonly string[]
): UserRoleInfo {
  const roles = new Set<UserRole>();

  for (const badge of badges) {
    for (const role of ROLE_PRIORITY) {
      const patterns = ROLE_PATTERNS[role];

      if (patterns.some((pattern) => pattern.test(badge))) {
        roles.add(role);
      }
    }
  }

  const result = [...roles];

  return {
    roles: result,
    isBroadcaster: roles.has("broadcaster"),
    isModerator: roles.has("moderator"),
    isVip: roles.has("vip"),
    isStaff: roles.has("staff"),
    isBot: roles.has("bot"),
  };
}
