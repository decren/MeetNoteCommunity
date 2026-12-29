"use client";
import { listen } from "@tauri-apps/api/event";
import { uiText } from "@/i18n/text";
import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useTranscripts } from "@/contexts/TranscriptContext";
import { useRecordingState } from "@/contexts/RecordingStateContext";
import { digest, pickMeeting, render } from "./digest";
import { Meeting, mode, select } from "./bridge";

export function MeetingPanel() {
  const { transcriptsRef } = useTranscripts();
  const { isRecording } = useRecordingState();
  const [source, setSource] = useState("off"),
    [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [choices, setChoices] = useState<Meeting[]>([]),
    [active, setActive] = useState<Meeting>();
  const [notes, setNotes] = useState(() => digest([]));
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  function lock(v: boolean) {
    pending.current = v;
    setBusy(v);
  }
  const recording = useRef(isRecording);
  recording.current = isRecording;
  function bind(m?: Meeting) {
    select(m);
    setActive(m);
  }
  async function choose(m: Meeting) {
    bind(m);
    setStatus(uiText("读取实际参会人…"));
    try {
      const people = await invoke<string[]>("fs_people", { id: m.id });
      if (!recording.current) bind({ ...m, people });
      setStatus(uiText("已关联，名单仅用于参会记录"));
    } catch {
      setStatus(uiText("已关联标题，参会人不可见"));
    }
  }
  async function refresh() {
    if (
      source !== mode() ||
      mode() === "off" ||
      pending.current ||
      recording.current
    )
      return;
    lock(true);

    try {
      const list = await invoke<Meeting[]>("fs_active");
      if (recording.current) return;
      setChoices(list);
      const single = pickMeeting(list);
      if (single) {
        setOpen(true);
        await choose(single);
      } else {
        bind();
        setStatus(
          list.length ? uiText("请选择一场会议") : uiText("暂无进行中的会议"),
        );
      }
    } catch {
      bind();
      setChoices([]);
      setStatus(uiText("查询失败，请检查登录及权限。本地录音仍可用。"));
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    setSource(mode());
    if (!isRecording) {
      bind();
      setStatus("");
      setChoices([]);
      void refresh();
      const listening = listen<Meeting[]>("fs-detected", ({ payload }) => {
        if (mode() !== "oauth" || pending.current || recording.current) return;
        setChoices(payload);
        bind();
        const single = pickMeeting(payload);
        if (payload.length) setOpen(true);
        if (single) {
          lock(true);
          void choose(single).finally(() => lock(false));
        } else
          setStatus(
            payload.length
              ? uiText("请选择一场会议")
              : uiText("暂无进行中的会议"),
          );
      });
      return () => {
        void listening.then((off) => off());
      };
    }
    setOpen(true);
    setNotes(digest([]));
    let tick = 0;
    const timer = setInterval(() => {
      const next = digest(transcriptsRef.current.map((t) => t.text));
      tick++;
      setNotes((prev) =>
        tick % 4 === 0
          ? next
          : { ...prev, points: next.points, keywords: next.keywords },
      );
    }, 30000);
    return () => clearInterval(timer);
  }, [isRecording, source, transcriptsRef]);
  useEffect(() => {
    function changed() {
      setSource(mode());
      bind();
      setChoices([]);
      setStatus("");
      if (mode() === "oauth") void refresh();
    }
    window.addEventListener("feishu-changed", changed);
    return () => window.removeEventListener("feishu-changed", changed);
  }, [source, isRecording]);
  return (
    <aside
      className="shrink-0 border-l bg-white text-gray-800 overflow-y-auto p-3 pb-32"
      style={{ width: open ? 310 : 76 }}
    >
      <button
        className="font-semibold text-blue-700"
        onClick={() => setOpen(!open)}
      >
        {open ? uiText("飞书与实时纪要 ‹") : uiText("飞书 ›")}
      </button>
      {open && (
        <div className="space-y-3 mt-4 text-sm">
          {!isRecording && (
            <fieldset disabled={busy} className="space-y-3">
              {source !== "off" && (
                <>
                  <button
                    className="block text-blue-700"
                    onClick={() => void refresh()}
                  >
                    {uiText("刷新当前会议")}
                  </button>
                  {choices.length > 1 &&
                    choices.map((m) => (
                      <button
                        className="block"
                        key={m.id}
                        onClick={() => {
                          lock(true);
                          void choose(m).finally(() => lock(false));
                        }}
                      >
                        {m.title}
                      </button>
                    ))}
                </>
              )}
            </fieldset>
          )}
          <p className="text-gray-500">{status}</p>
          {active && (
            <div className="bg-blue-50 rounded-lg p-3">
              <b>{active.title}</b>
              <p>{active.people?.join("、")}</p>
            </div>
          )}
          <div className="border-t pt-3 whitespace-pre-wrap leading-6">
            {isRecording
              ? render(notes, uiText)
              : uiText("开始录音后每 30 秒摘录重点，每 2 分钟更新议题与待办。")}
          </div>
        </div>
      )}
    </aside>
  );
}
