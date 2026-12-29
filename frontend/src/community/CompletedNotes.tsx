"use client";
import { uiText } from '@/i18n/text';
import { useEffect, useState } from "react";
import type { Meeting } from "./bridge";
export function CompletedNotes({ id }: { id: string }) {
  const [row, setRow] = useState<{
    meeting?: Meeting;
    text: string;
    documentId?: string;
  }>();
  useEffect(() => {
    function load() {
      try {
        setRow(
          JSON.parse(localStorage.getItem("community.meeting." + id) || "null"),
        );
      } catch {
        setRow(undefined);
      }
    }
    load();
    window.addEventListener("community-notes", load);
    return () => window.removeEventListener("community-notes", load);
  }, [id]);
  if (!row) return null;
  return (
    <details className="bg-white border-b p-3 max-h-72 overflow-auto text-sm">
      <summary className="cursor-pointer text-blue-700">
        {uiText("会中摘录 ·")} {row.meeting?.title || uiText("本地会议")}
        {row.documentId ? uiText("· 已同步飞书") : ""}
      </summary>
      {row.meeting && (
        <p>
          {uiText("会议 ID")} {row.meeting.id} ·{" "}
          {row.meeting.people?.join("、") || uiText("未获取参会人")}
        </p>
      )}
      {row.documentId && (
        <a
          className="text-blue-700 underline"
          href={
            "https://www.feishu.cn/docx/" + encodeURIComponent(row.documentId)
          }
          target="_blank"
          rel="noreferrer"
        >
          {uiText("打开飞书文档")}
        </a>
      )}
      <div className="whitespace-pre-wrap mt-2">{row.text}</div>
    </details>
  );
}
