"use client";
import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { toast } from "sonner";
import { Link2, X } from "lucide-react";
import { language } from "@/i18n/text";
import { useRecordingState } from "@/contexts/RecordingStateContext";
import { mode, select, syncEnabled } from "./bridge";

const tr = (cn: string, en: string) => (language === "zh" ? cn : en);
export function FeishuLogin() {
  const ref = useRef<HTMLDialogElement>(null);
  const { isRecording } = useRecordingState();
  const [id, setId] = useState(""),
    [saved, setSaved] = useState(""),
    [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false),
    [logged, setLogged] = useState(false),
    [advanced, setAdvanced] = useState(false);
  const [docs, setDocs] = useState(false),
    [sync, setSync] = useState(false),
    [stop, setStop] = useState(true);
  const [msg, setMsg] = useState("");
  const title = tr("飞书账号", "Feishu account");
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    let active = true;
    if (mode() !== "oauth") {
      setChecking(false);
      return;
    }
    invoke<string>("fs_app_id")
      .then((app) => {
        if (active) {
          setSaved(app);
          setLogged(!!app);
          setStop(localStorage.getItem("community.autoStop") !== "off");
          setSync(syncEnabled());
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function open() {
    setBusy(true);
    setMsg("");
    setSecret("");
    ref.current?.showModal();
    const app = await invoke<string>("fs_app_id").catch(() => "");
    setId(app);
    setSaved(app);
    setAdvanced(!app);
    setLogged(!!app && mode() === "oauth");
    setDocs(localStorage.getItem("community.documents") === "yes");
    setSync(syncEnabled());
    setStop(localStorage.getItem("community.autoStop") !== "off");
    setBusy(false);
  }
  async function connect(login: boolean) {
    if (login && (!id.trim() || (id.trim() !== saved && !secret.trim()))) {
      setAdvanced(true);
      setMsg(
        tr(
          "首次登录请在高级设置填写应用凭证。",
          "Enter app credentials in Advanced settings first.",
        ),
      );
      return;
    }
    setBusy(true);
    setMsg(
      login ? tr("请在浏览器中完成授权", "Authorize in your browser") : "",
    );
    try {
      if (login) {
        await invoke("fs_login", {
          appId: id.trim(),
          secret: secret.trim(),
          documents: docs,
        });
        setSaved(id.trim());
        setId(id.trim());
        setAdvanced(false);
        localStorage.setItem("community.documents", docs ? "yes" : "no");
      } else {
        await invoke("fs_logout");
        setId(saved);
        setDocs(false);
        localStorage.removeItem("community.documents");
      }
      setSync(false);
      localStorage.removeItem("community.sync.oauth");
      localStorage.setItem("community.feishu", login ? "oauth" : "off");
      setLogged(login);
      select();
      setMsg("");
      window.dispatchEvent(new Event("feishu-changed"));
      if (login) {
        ref.current?.close();
        toast.success(tr("飞书授权成功", "Feishu connected"));
      }
      void invoke("fs_scan", { enabled: login }).catch(() =>
        toast.error(
          tr("会议检测状态更新失败", "Could not update meeting detection"),
        ),
      );
    } catch {
      setMsg(
        login
          ? tr(
              "授权失败，请检查凭证、权限和回调地址。",
              "Authorization failed. Check credentials, scopes and redirect URL.",
            )
          : tr("退出失败，请检查钥匙串", "Sign out failed. Check Keychain."),
      );
    } finally {
      setBusy(false);
      setSecret("");
    }
  }
  return (
    <>
      <button
        type="button"
        title={title}
        aria-label={title}
        disabled={checking}
        onClick={open}
        className="flex items-center gap-4 text-left w-full rounded-lg border border-gray-200 bg-white p-6 shadow-sm hover:border-blue-300"
      >
        <Link2 className="text-blue-600 shrink-0" size={22} />
        <span className="flex-1">
          <span className="flex items-center gap-3">
            <strong className="text-lg font-semibold text-gray-900">
              {title}
            </strong>
            <span
              className={
                logged
                  ? "rounded-full bg-green-50 text-green-700 text-xs px-2 py-1"
                  : "rounded-full bg-gray-100 text-gray-600 text-xs px-2 py-1"
              }
            >
              {checking
                ? tr("检查中", "Checking")
                : logged
                  ? tr("已绑定", "Linked")
                  : tr("未绑定", "Not linked")}
            </span>
          </span>
          <span className="text-sm text-gray-600">
            {logged
              ? [
                  stop
                    ? tr("离会自动停录已开", "Auto-stop on")
                    : tr("离会自动停录已关", "Auto-stop off"),
                  sync
                    ? tr("云文档同步已开", "Sync on")
                    : tr("云文档同步已关", "Sync off"),
                ].join(" · ")
              : tr(
                  "管理登录、离会自动停录和云文档同步",
                  "Manage sign-in, automatic stop and document sync",
                )}
          </span>
        </span>
        <span className="text-blue-700 text-sm">{tr("管理", "Manage")} ›</span>
      </button>
      <dialog
        ref={ref}
        className="m-auto w-[420px] max-w-[94vw] rounded-2xl bg-white p-6 text-sm text-gray-800 shadow-xl backdrop:bg-black/30"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => setSecret("")}
      >
        <div className="flex items-center justify-between mb-4">
          <strong className="text-lg">{title}</strong>
          <button
            disabled={busy}
            aria-label={tr("关闭", "Close")}
            onClick={() => ref.current?.close()}
          >
            <X size={18} />
          </button>
        </div>
        {isRecording && (
          <p>
            {tr(
              "录音结束后可修改账号设置",
              "Account settings are available after recording.",
            )}
          </p>
        )}
        <fieldset
          className="space-y-4 disabled:opacity-60"
          disabled={busy || isRecording}
        >
          {logged && (
            <div className="text-green-700">
              {tr("已绑定", "Linked")} · {saved}
            </div>
          )}
          <label className="block">
            <input
              type="checkbox"
              checked={stop}
              onChange={(e) => {
                setStop(e.target.checked);
                localStorage.setItem(
                  "community.autoStop",
                  e.target.checked ? "on" : "off",
                );
              }}
            />{" "}
            {tr(
              "会议结束或离会后自动停止录音",
              "Stop recording when the meeting ends or you leave",
            )}
          </label>
          <label className="block">
            <input
              type="checkbox"
              checked={docs}
              onChange={(e) => {
                setDocs(e.target.checked);
                if (!e.target.checked) {
                  setSync(false);
                  localStorage.removeItem("community.sync.oauth");
                }
              }}
            />{" "}
            {tr(
              "下次授权时申请云文档权限（可选）",
              "Include document access on next authorization (optional)",
            )}
          </label>
          {logged &&
            docs &&
            localStorage.getItem("community.documents") === "yes" && (
              <label className="block">
                <input
                  type="checkbox"
                  checked={sync}
                  onChange={(e) => {
                    setSync(e.target.checked);
                    localStorage.setItem(
                      "community.sync.oauth",
                      e.target.checked ? "yes" : "no",
                    );
                  }}
                />{" "}
                {tr(
                  "会后同步重点和待办到个人飞书云空间",
                  "Sync highlights and tasks to personal Feishu Docs",
                )}
              </label>
            )}
          <details
            open={advanced}
            onToggle={(e) => setAdvanced(e.currentTarget.open)}
            className="border-t pt-3"
          >
            <summary className="cursor-pointer">
              {tr("高级设置 · 自定义应用", "Advanced settings · Custom app")}
            </summary>
            <input
              className="w-full border rounded p-2 mt-3"
              placeholder="App ID"
              value={id}
              onChange={(e) => setId(e.target.value)}
            />
            <input
              className="w-full border rounded p-2 mt-2"
              type="password"
              autoComplete="off"
              placeholder={
                saved && id === saved
                  ? tr("已保存，留空复用", "Saved · leave blank to reuse")
                  : "App Secret"
              }
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
            />
            <p className="text-xs text-gray-500 mt-2">
              {tr(
                "飞书绑定可选。仅配置自己的应用，请勿共享密钥。登录后凭证保存在本机钥匙串。退出保留应用配置。回调地址",
                "Optional. Use your own app. Never share secrets. Credentials saved in Keychain. Signing out keeps app settings. Redirect URL",
              )}
              <br />
              http://127.0.0.1:48764/callback
            </p>
            {!logged && saved && (
              <button
                className="mt-3 text-red-600"
                onClick={async () => {
                  try {
                    await invoke("fs_forget_app");
                    setSaved("");
                    setId("");
                    setSecret("");
                  } catch {
                    setMsg(tr("请检查钥匙串", "Check Keychain"));
                  }
                }}
              >
                {tr("忘记应用配置", "Forget app settings")}
              </button>
            )}
          </details>
          {msg && <p role="status">{msg}</p>}
          <button
            className="w-full bg-blue-600 text-white py-2.5 rounded-lg"
            onClick={() => connect(true)}
          >
            {logged
              ? tr("重新授权", "Reauthorize")
              : tr("一键飞书登录", "Sign in with Feishu")}
          </button>
          {logged && (
            <button className="text-red-600" onClick={() => connect(false)}>
              {tr("退出登录", "Sign out")}
            </button>
          )}
        </fieldset>
      </dialog>
    </>
  );
}
