import { uiText } from "@/i18n/text";
import { invoke } from "@tauri-apps/api/core";
import { digest, render } from "./digest";
import { toast } from "sonner";

export type Meeting = { id: string; title: string; people?: string[] };
export const mode = () =>
  localStorage.getItem("community.feishu") === "oauth" ? "oauth" : "off";
export const syncEnabled = () =>
  localStorage.getItem("community.documents") === "yes" &&
  localStorage.getItem("community.sync." + mode()) === "yes";
let selection: Meeting | undefined;
let current: { meeting: Meeting; mode: string; sync: boolean } | undefined;
export function select(m?: Meeting) {
  selection = m;
}
export function startLinked() {
  current =
    selection && mode() !== "off"
      ? { meeting: selection, mode: mode(), sync: syncEnabled() }
      : undefined;
  return current?.meeting.title
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, "-")
    .slice(0, 100);
}
export async function finishLinked(id: string, lines: string[]) {
  const snapshot = current;
  current = undefined;
  selection = undefined;
  if (!lines.some((l) => l.trim())) return;
  const {
    meeting,
    mode: source,
    sync,
  } = snapshot || { meeting: undefined, mode: "off", sync: false };
  const key = "community.meeting." + id;
  try {
    const text = render(digest(lines));
    const record = { meeting, text };
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify(record));
    window.dispatchEvent(new Event("community-notes"));
    if (!meeting || !sync || source !== mode() || !syncEnabled()) return;
    const documentId = await invoke<string>("fs_publish", {
      title: meeting.title + " · 会议纪要",
      text,
    });
    localStorage.setItem(key, JSON.stringify({ ...record, documentId }));
    window.dispatchEvent(new Event("community-notes"));
    toast.success(uiText("会议重点已写入个人飞书云空间"));
  } catch {
    toast.error(uiText("纪要同步未确认，录音仍保存在本机，请先检查云空间。"));
  }
}

export function watchCurrentMeeting() {
  if (
    mode() === "oauth" &&
    localStorage.getItem("community.autoStop") !== "off"
  ) {
    void invoke("fs_watch", { id: current?.meeting.id ?? null }).catch(() =>
      toast.error(uiText("离会检测不可用，请手动停止录音")),
    );
  }
}
