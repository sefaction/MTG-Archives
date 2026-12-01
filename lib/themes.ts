export const DEFAULT_APP_THEME = "izzet";

export const APP_THEMES = [
  { id: "izzet", label: "Dark", description: "Izzet Workshop", mode: "dark" },
  { id: "azorius", label: "Light", description: "Azorius Ledger", mode: "light" },
] as const;

export type AppThemeId = (typeof APP_THEMES)[number]["id"];

export function normalizeAppTheme(value: unknown): AppThemeId {
  // Older installations and restored backups can contain retired theme IDs.
  return value === "azorius" || value === "selesnya" || value === "lotus"
    ? "azorius"
    : DEFAULT_APP_THEME;
}
