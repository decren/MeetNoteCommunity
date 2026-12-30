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
const preference = "meetnote.summary.provider";
let requestNumber = 0;
let savedNumber = 0;
function remember(value: Provider | "local", order: number) {
  if (order < savedNumber) return;
  savedNumber = order;
  try {
    localStorage.setItem(preference, value);
  } catch { /* Storage may be disabled. */ }
}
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
  model,
  settings,
  start,
  loading,
}: {
  id: string;
  model: string;
  settings: () => void;
  start: () => void;
  loading: boolean;
  children: (choose: () => void) => ReactNode;
}) {
  const zh = language === "zh";
  const [tab, setTab] = useState<Provider | "local">(
    () => selection.get(id) ?? "local",
  );
  const [choosing, setChoosing] = useState(false);
  const [choice, setChoice] = useState(tab);
  const choose = () => {
    let next = tab;
    try {
      const saved = localStorage.getItem(preference);
      if (saved === "local" || saved === "codex" || saved === "claude")
        next = saved;
    } catch { /* Use the current tab. */ }
    setChoice(next);
    setChoosing(true);
  };
  function view(p: typeof tab) {
    selection.set(id, p);
    setTab(p);
    setEdit(false);
    setChoosing(false);
  }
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
    if (busy || loading) return;
    const order = ++requestNumber;
    const provider = choice;
    if (provider === "local") {
      view(provider);
      remember(provider, order);
      start();
      return;
    }
    view(provider);
    void runJob(id + ":" + provider, () =>
      invoke<string | null>("cli_notes", { meetingId: id, provider, zh }),
    ).then((ok) => {
      if (ok) remember(provider, order);
      if (ok)
        toast.success(names[provider] + (zh ? " 纪要已生成" : " notes ready"));
    });
  }
  const button =
    "px-3 py-1.5 rounded-md hover:bg-slate-100 disabled:opacity-50";
  return (
    <>
      {choosing && (
        <section
          className="shrink-0 max-h-[65%] overflow-auto p-4 border-b bg-slate-50 text-sm space-y-3"
          aria-label={zh ? "选择生成方式" : "Choose generator"}
        >
          <div className="font-medium">
            {zh ? "选择模型或 Agent" : "Choose model or agent"}
          </div>
          {(["local", "codex", "claude"] as const).map((p) => (
            <div key={p} className="flex items-center gap-2">
              <label className="flex flex-1 items-center gap-2 min-w-0 cursor-pointer">
                <input
                  type="radio"
                  name="generator"
                  checked={choice === p}
                  onChange={() => setChoice(p)}
                />
                <span className="truncate">
                  {p === "local"
                    ? model || (zh ? "配置摘要模型" : "Configure model")
                    : names[p]}
                </span>
              </label>
              {p === "local" && (
                <button
                  className="text-blue-700"
                  onClick={() => {
                    setChoice("local");
                    settings();
                  }}
                >
                  {zh ? "更换模型" : "Change model"}
                </button>
              )}
            </div>
          ))}
          <p className="text-xs text-slate-600">
            {choice === "local"
              ? zh
                ? "使用当前摘要模型、语言和模板。"
                : "Uses your configured model, language and template."
              : zh
                ? "请确认有权分享。逐字稿可能发至外部服务并消耗额度。新结果将替换该 Agent 的草稿。"
                : "Confirm permission to share. External processing may incur charges. Success replaces this agent’s draft."}
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {(choice === "local" || jobs[choice]) && (
              <button className={button} onClick={() => view(choice)}>
                {zh ? "仅查看" : "View only"}
              </button>
            )}
            <button
              className={button + " ml-auto"}
              onClick={() => setChoosing(false)}
            >
              {zh ? "取消" : "Cancel"}
            </button>
            <button
              className="rounded-md bg-blue-600 text-white px-3 py-2 disabled:opacity-50"
              disabled={busy || loading || (choice === "local" && !model)}
              onClick={generate}
            >
              {zh ? "确认生成" : "Generate now"}
            </button>
          </div>
        </section>
      )}
      <div
        className={tab === "local" ? "flex flex-col flex-1 min-h-0" : "hidden"}
      >
        {children(choose)}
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
                <button className="underline" onClick={choose}>
                  {names[tab]}
                </button>{" "}
                · {zh ? "后台生成中" : "Generating"}{" "}
                <Elapsed start={job.started} />
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1">
                <strong>{names[tab]}</strong>
                <button
                  className="bg-blue-600 rounded-md px-3 py-1.5 text-white disabled:opacity-50"
                  disabled={edit}
                  onClick={choose}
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
                  ? "请确认有权分享。逐字稿可能发往云端并消耗额度。草稿仅在本次运行中保留，退出前请另存。"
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
