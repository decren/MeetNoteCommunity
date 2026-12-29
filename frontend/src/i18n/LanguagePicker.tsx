"use client";
import { useState } from "react";
import { language, preferenceKey, selected } from "./text";
import { useRecordingState } from "@/contexts/RecordingStateContext";

export function LanguagePicker() {
  const {
    isRecording,
    isProcessing,
    isSaving,
    isStartingRecording,
    isStopping,
  } = useRecordingState();
  const busy =
    isRecording ||
    isProcessing ||
    isSaving ||
    isStartingRecording ||
    isStopping;
  const zh = language === "zh";
  const [next, setNext] = useState<string>(selected);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="inline-flex items-center gap-3 text-sm text-gray-700">
        {zh ? "界面语言" : "Interface language"}
        <select
          className="rounded-lg border bg-white px-3 py-2"
          value={next}
          disabled={busy}
          onChange={(event) => setNext(event.currentTarget.value)}
        >
          <option value="system">{zh ? "跟随系统" : "System default"}</option>
          <option value="zh">简体中文</option>
          <option value="en">English</option>
        </select>
      </label>
      {next !== selected && (
        <>
          <span className="text-xs text-gray-600">
            {zh ? "请先保存编辑内容" : "Save your edits first"}
          </span>
          <button
            type="button"
            disabled={busy}
            className="rounded bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-50"
            onClick={() => {
              if (busy) return;
              localStorage.setItem(preferenceKey, next);
              window.location.reload();
            }}
          >
            {zh ? "应用并重新加载" : "Apply and reload"}
          </button>
        </>
      )}
    </div>
  );
}
