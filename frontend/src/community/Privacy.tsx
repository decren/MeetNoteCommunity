"use client";
import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useRecordingState } from "@/contexts/RecordingStateContext";
import { language } from "@/i18n/text";

export const privacyTitle = language === "zh" ? "数据与隐私" : "Data & Privacy";
export function Privacy() {
  const zh = language === "zh";
  const { isRecording, isStopping, isProcessing } = useRecordingState();
  const blocked = isRecording || isStopping || isProcessing;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [include, setInclude] = useState(false);
  async function clean(action: string) {
    setError("");
    setBusy(true);
    try {
      await invoke("clean_local", {
        action,
        recordings: action !== "cache" && include,
        zh,
      });
    } catch (e) {
      setError(
        String(e) === "location"
          ? zh
            ? "请从「应用程序」启动安装后的 MeetNote Community 再卸载。"
            : "Start MeetNote Community from Applications before uninstalling."
          : zh
            ? "清理未完成，请确认录音已结束，并检查钥匙串权限。"
            : "Could not finish. Stop recording and check Keychain access.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset
      disabled={busy || blocked}
      className="space-y-5 text-sm text-gray-600"
    >
      <section className="rounded-xl border bg-white p-6 space-y-3">
        <h3 className="font-semibold text-lg text-gray-900">
          {zh ? "本机存储" : "Local storage"}
        </h3>
        <p>
          {zh
            ? "清理缓存会退出应用，保留会议、模型、偏好和登录信息。"
            : "Clear temporary files and quit. Your meetings, models, preferences and sign-in are kept."}
        </p>
        <button
          className="rounded-lg border px-4 py-2 hover:bg-gray-50 disabled:opacity-50"
          onClick={() => clean("cache")}
        >
          {zh ? "清理缓存并退出" : "Clear cache and quit"}
        </button>
      </section>
      <section className="rounded-xl border bg-white p-6 space-y-4">
        <h3 className="font-semibold text-lg text-gray-900">
          {zh ? "重置与卸载" : "Reset and uninstall"}
        </h3>
        <p>
          {zh
            ? "确认后退出应用，删除本机钥匙串中的飞书令牌和应用密钥，将会议历史、模型、日志、设置及缓存移到废纸篓。卸载还将移走应用本身。"
            : "Quit, remove local Feishu tokens and credentials, and move history, models, logs, settings and cache to Trash. Uninstall also removes this app."}
        </p>
        <label className="flex gap-2 items-start rounded-lg bg-gray-50 p-4">
          <input
            type="checkbox"
            checked={include}
            onChange={(e) => setInclude(e.target.checked)}
            className="mt-1"
          />
          <span>
            {zh
              ? "同时将默认录音目录及其中全部文件移到废纸篓"
              : "Also move the default recordings folder and all its contents to Trash"}
            <code className="block text-xs mt-1 break-all">
              ~/Movies/meetnote-community-recordings
            </code>
          </span>
        </label>
        <p>
          {zh
            ? "自定义录音目录和飞书云端内容保留。请先结束所有任务并备份重要文件。直接拖走应用不会触发清理。"
            : "Custom recording folders and Feishu cloud content are kept. Finish tasks and back up files first. Dragging the app to Trash skips cleanup."}
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => clean("reset")}
            className="rounded-lg border px-4 py-2 text-red-700 disabled:opacity-50"
          >
            {zh ? "重置本机数据" : "Reset local data"}
          </button>
          <button
            onClick={() => clean("uninstall")}
            className="rounded-lg bg-red-600 text-white px-4 py-2 disabled:opacity-50"
          >
            {zh ? "卸载并清理" : "Uninstall and clean up"}
          </button>
        </div>
      </section>
      {blocked && (
        <p>
          {zh
            ? "请等待录音和转写结束。"
            : "Wait for recording and transcription to finish."}
        </p>
      )}
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </fieldset>
  );
}
