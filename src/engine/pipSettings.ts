export const PIP_SETTINGS_KEY = "smart-chat-pip-settings";
export type PipSettings = { chatSide: "left" | "right"; chatExpanded: boolean };
export const DEFAULT_PIP_SETTINGS: PipSettings = { chatSide: "right", chatExpanded: true };

export function normalizePipSettings(value: unknown): PipSettings {
  const data = value && typeof value === "object" ? value as Partial<PipSettings> : {};
  return {
    chatSide: data.chatSide === "left" ? "left" : "right",
    chatExpanded: typeof data.chatExpanded === "boolean" ? data.chatExpanded : true,
  };
}
