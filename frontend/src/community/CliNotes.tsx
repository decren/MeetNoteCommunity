"use client";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { invoke } from "@tauri-apps/api/core";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { language } from "@/i18n/text";
import { toast } from "sonner";
import {
  readJob,
  runJob,
  subscribe,
  updateJob,
  type Provider,
} from "./cliJobs";

const names = { codex: "Codex CLI", claude: "Claude Code" };
const selection = new Map<string, Provider | "local">();
function Elapsed({ start }: { start: number }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span>{Math.max(0, Math.floor((now - start) / 1000))} s</span>;
}

export function CliNotes({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const zh = language === "zh";
  const [tab, setTab] = useState<Provider | "local">(
    () => selection.get(id) ?? "local",
  );
  const [edit, setEdit] = useState(false);
  const codex = useSyncExternalStore(
    subscribe,
    () => readJob(id + ":codex"),
    () => undefined,
  );
  const claude = useSyncExternalStore(
    subscribe,
    () => readJob(id + ":claude"),
    () => undefined,
  );
  const jobs = { codex, claude };
  const key = id + ":" + tab;
  const job = tab === "local" ? undefined : jobs[tab];
  const text = job?.text ?? "";
  const busy = !!(codex?.started || claude?.started);
  const messages: Record<string, string> = {
    missing: zh
      ? "未找到客户端，请安装并登录。"
      : "Install the CLI and sign in.",
    empty: zh ? "没有可用逐字稿。" : "No transcript.",
    long: zh
      ? "逐字稿超过 5 万字，请使用内置纪要。"
      : "Transcript exceeds 50,000 characters.",
    timeout: zh
      ? "请求超时，请检查网络后重试。"
      : "Timed out. Check your connection.",
    "403": zh ? "服务拒绝请求，请检查账号权限。" : "Access denied (403).",
  };
  function generate() {
    if (tab === "local" || busy) return;
    if (
      text &&
      !window.confirm(
        zh
          ? "新结果将替换当前草稿，继续吗？"
          : "Replace this draft on success?",
      )
    )
      return;
    setEdit(false);
    void runJob(key, () =>
      invoke<string | null>("cli_notes", { meetingId: id, provider: tab, zh }),
    ).then((ok) => {
      if (ok) toast.success(names[tab] + (zh ? " 纪要已生成" : " notes ready"));
    });
  }
  const button =
    "px-3 py-1.5 rounded-md hover:bg-slate-100 disabled:opacity-50";
  return (
    <>
      <div className="flex flex-wrap gap-1 border-b p-2 text-xs">
        {(["local", "codex", "claude"] as const).map((p) => (
          <button
            key={p}
            aria-pressed={tab === p}
            className={button + (tab === p ? " bg-blue-50 text-blue-700" : "")}
            onClick={() => {
              selection.set(id, p);
              setTab(p);
              setEdit(false);
            }}
          >
            {p === "local" ? (zh ? "内置纪要" : "Summary") : names[p]}
            {p !== "local" &&
              (jobs[p]?.started
                ? " …"
                : jobs[p]?.error
                  ? " !"
                  : jobs[p]?.text
                    ? " ✓"
                    : "")}
          </button>
        ))}
      </div>
      <div
        className={tab === "local" ? "flex flex-col flex-1 min-h-0" : "hidden"}
      >
        {children}
      </div>
      {tab !== "local" && (
        <div className="flex flex-col flex-1 min-h-0">
          <div className="border-b p-3 text-xs space-y-2">
            {job?.started ? (
              <div
                role="status"
                className="flex items-center gap-2 text-blue-700"
              >
                <span className="animate-spin rounded-full border-2 border-blue-500 border-t-transparent w-4 h-4" />
                {names[tab]} · {zh ? "后台生成中" : "Generating"}{" "}
                <Elapsed start={job.started} />
              </div>
            ) : (
              <div className="flex flex-wrap gap-1">
                <button
                  className="bg-blue-600 rounded-md px-3 py-1.5 text-white disabled:opacity-50"
                  disabled={busy || edit}
                  onClick={generate}
                >
                  {zh
                    ? text
                      ? "重新生成"
                      : "生成纪要"
                    : text
                      ? "Regenerate"
                      : "Generate"}
                </button>
                {(text || edit) && (
                  <>
                    <button className={button} onClick={() => setEdit(!edit)}>
                      {zh
                        ? edit
                          ? "预览"
                          : "编辑"
                        : edit
                          ? "Preview"
                          : "Edit"}
                    </button>
                    <button
                      disabled={!text.trim()}
                      className={button}
                      onClick={async () => {
                        try {
                          if (await invoke("save_cli_notes", { text }))
                            toast.success(zh ? "已保存" : "Saved");
                        } catch {
                          toast.error(zh ? "保存失败" : "Save failed");
                        }
                      }}
                    >
                      {zh ? "另存 Markdown" : "Save Markdown"}
                    </button>
                  </>
                )}
              </div>
            )}
            <p className="text-gray-500">
              {busy
                ? zh
                  ? "可切换会议，请保持应用运行。"
                  : "Switch meetings freely. Keep the app running."
                : zh
                  ? "逐字稿可能发往云端并消耗额度。草稿仅在本次运行中保留，退出前请另存。"
                  : "Cloud processing and charges may apply. Save drafts before quitting."}
            </p>
            {job?.error && (
              <p role="alert" className="text-red-700">
                {messages[job.error] ||
                  (zh
                    ? "生成失败，请检查 CLI 登录和网络。"
                    : "Check CLI login and connection.")}
              </p>
            )}
          </div>
          {edit ? (
            <textarea
              aria-label="Markdown"
              className="flex-1 min-h-0 p-4 text-sm"
              value={text}
              onChange={(e) => updateJob(key, { text: e.target.value })}
            />
          ) : (
            <div className="flex-1 overflow-auto p-5 prose prose-sm max-w-none break-words">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                skipHtml
                components={{
                  img: () => null,
                  a: ({ children }) => <span>{children}</span>,
                }}
              >
                {text}
              </ReactMarkdown>
            </div>
          )}
        </div>
      )}
    </>
  );
}
