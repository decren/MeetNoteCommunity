import { test, expect } from "bun:test";
import { resolveLanguage } from "../../src/i18n/text";
import zh from "../../src/i18n/zh.json";
import en from "../../src/i18n/en.json";

test("system locale and explicit overrides", () => {
  for (const locale of ["zh-CN", "zh-Hant", "zh_TW", "zh"])
    expect(resolveLanguage("system", locale)).toBe("zh");
  expect(resolveLanguage(null, "fr-FR")).toBe("en");
  expect(resolveLanguage("en", "zh-CN")).toBe("en");
  expect(resolveLanguage("zh", "en-US")).toBe("zh");
  expect(zh["Start Recording"]).toBe("开始录音");
  expect(en["会议语言"]).toBe("Meeting language");
});
test("dynamic placeholders remain intact", () => {
  const vars = (s: string) => s.match(/\{\d+\}/g)?.sort() || [];
  for (const [key, text] of Object.entries({ ...en, ...zh })) {
    expect(text.trim().length).toBeGreaterThan(0);
    expect(vars(text)).toEqual(vars(key));
  }
});
