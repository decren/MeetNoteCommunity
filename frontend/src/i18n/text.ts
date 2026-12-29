import zh from "./zh.json";
import en from "./en.json";

export const preferenceKey = "community.interfaceLanguage";
export type Preference = "system" | "zh" | "en";
export function resolveLanguage(preference: string | null, system: string) {
  if (preference === "zh" || preference === "en") return preference;
  return /^zh(?:[-_]|$)/i.test(system) ? "zh" : "en";
}
function preference(): Preference {
  try {
    const value = window.localStorage.getItem(preferenceKey);
    if (value === "en" || value === "zh") return value;
  } catch {
    /* Server rendering or restricted storage */
  }
  return "system";
}
export const selected = preference();
export const language = resolveLanguage(
  selected,
  typeof window === "undefined" ? "en" : window.navigator.language,
);
const dictionary: Record<string, string> = language === "zh" ? zh : en;
export function uiText(key: string, ...args: unknown[]): string {
  const template = Object.prototype.hasOwnProperty.call(dictionary, key)
    ? dictionary[key]
    : key;
  return template.replace(/\{(\d+)\}/g, (original, n) =>
    n < args.length ? String(args[n]) : original,
  );
}

const names =
  typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames([language === "zh" ? "zh-CN" : "en"], {
        type: "language",
        fallback: "none",
      })
    : null;
export function languageLabel(code: string, fallback: string) {
  if (code.startsWith("auto")) return uiText(fallback);
  if (code === "zh-tw")
    return language === "zh" ? "繁体中文" : "Traditional Chinese";
  if (code === "zh") return language === "zh" ? "简体中文" : "Chinese";
  if (language === "en") return fallback;
  try {
    return names?.of(code) || fallback;
  } catch {
    return fallback;
  }
}
