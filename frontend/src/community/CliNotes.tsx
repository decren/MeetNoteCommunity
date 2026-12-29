"use client";
import { useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { language } from "@/i18n/text";
import { toast } from "sonner";

export function CliNotes({ id }: { id: string }) {
  const zh = language === "zh";
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  async function generate(provider: string) {
    setBusy(true);
    setError("");
    try {
      const text = await invoke<string | null>("cli_notes", {
        meetingId: id,
        provider,
        zh,
      });
      if (text) setDraft(text);
    } catch (e) {
      const messages: Record<string, string> = {
        missing: zh
          ? "未找到客户端，请先安装并登录。"
          : "Install the CLI and sign in first.",
        empty: zh ? "没有可用逐字稿。" : "No transcript.",
        long: zh
          ? "逐字稿超过 5 万字，请使用内置纪要。"
          : "Over 50,000 characters. Use built-in summaries.",
        timeout: zh
          ? "请求超过 3 分钟，请检查网络。"
          : "Request timed out after three minutes.",
        "403": zh
          ? "服务拒绝请求（403），请检查账号与网络权限。"
          : "Service denied the request (403). Check your access.",
      };
      setError(
        messages[String(e)] ??
          (zh
            ? "生成失败，请检查 CLI 登录、网络或使用原有本地纪要。"
            : "Check CLI login and network, or use local summaries."),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex justify-end px-4 py-1 border-b text-xs">
      <button
        className="text-blue-700 hover:underline"
        onClick={() => dialog.current?.showModal()}
      >
        {busy ? (zh ? "正在生成…" : "Generating…") : "Codex CLI / Claude Code"}
      </button>
      <dialog
        ref={dialog}
        className="m-auto w-[580px] max-w-[94vw] p-6 rounded-xl shadow-xl backdrop:bg-black/30 text-sm"
      >
        <h3 className="font-semibold text-lg">
          {zh ? "用本机 CLI 生成纪要" : "Generate minutes via CLI"}
        </h3>
        <p className="my-3">
          {zh
            ? "使用本机登录的账号。逐字稿可能发送至云端并消耗额度。结果仅供预览，请另存后再离开本场会议。"
            : "Uses your CLI login. Transcript may be processed online and use account credits. Save your draft before leaving this meeting."}
        </p>
        <div className="flex gap-3">
          {["codex", "claude"].map((p) => (
            <button
              key={p}
              disabled={busy}
              className="border px-3 py-2 rounded-lg disabled:opacity-50"
              onClick={() => generate(p)}
            >
              {p === "codex" ? "Codex CLI" : "Claude Code"}
            </button>
          ))}
        </div>
        {busy && (
          <p role="status" className="mt-3">
            {zh ? "等待响应，最多 3 分钟…" : "Waiting up to three minutes…"}
          </p>
        )}
        {error && (
          <p role="alert" className="text-red-700 mt-3">
            {error}
          </p>
        )}
        {draft && (
          <textarea
            aria-label="Markdown"
            className="mt-4 w-full border rounded p-3 h-[40vh]"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
        )}
        <div className="flex justify-end gap-4 mt-4">
          <button onClick={() => dialog.current?.close()}>
            {zh ? "关闭" : "Close"}
          </button>
          {draft && (
            <button
              className="bg-blue-600 px-4 py-2 text-white rounded"
              onClick={async () => {
                try {
                  if (await invoke("save_cli_notes", { text: draft }))
                    toast.success(zh ? "已保存" : "Saved");
                } catch {
                  toast.error(zh ? "保存失败" : "Save failed");
                }
              }}
            >
              {zh ? "另存 Markdown" : "Save Markdown as"}
            </button>
          )}
        </div>
      </dialog>
    </div>
  );
}
