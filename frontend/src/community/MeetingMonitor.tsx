"use client";
import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { toast } from "sonner";
import { mode, Meeting } from "./bridge";
import { uiText } from "@/i18n/text";

export function MeetingMonitor() {
  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const id = "fs-monitor";
    const clear = () => {
      clearInterval(timer);
      toast.dismiss(id);
    };
    const listeners = [
      listen<Meeting[]>("fs-detected", ({ payload }) => {
        if (payload.length && mode() === "oauth")
          toast.info(uiText("检测到飞书会议，请在首页确认后开始录音"), {
            id: "fs-found",
            duration: 12000,
          });
      }),
      listen("recording-stopped", clear),
      listen<{ generation: number; state: string }>(
        "fs-watch",
        ({ payload }) => {
          clear();
          const { state, generation } = payload;
          if (state === "countdown") {
            const until = Date.now() + 30000;
            const tick = () => {
              const seconds = Math.max(
                0,
                Math.ceil((until - Date.now()) / 1000),
              );
              toast.warning(
                seconds
                  ? uiText("已离会或会议结束，{0} 秒后复核并停止录音", seconds)
                  : uiText("正在复核会议状态…"),
                {
                  id,
                  duration: Infinity,
                  dismissible: false,
                  action: {
                    label: uiText("继续录音"),
                    onClick: () => {
                      clear();
                      void invoke("fs_keep_recording", { generation });
                    },
                  },
                },
              );
              if (!seconds) clearInterval(timer);
            };
            tick();
            timer = setInterval(tick, 1000);
          } else {
            const messages: Record<string, string> = {
              linked: "已确认飞书会议，正在检测离会状态",
              unlinked: "未能关联会议，请手动停止录音",
              unknown: "会议状态暂时不可用，继续录音并重试",
              resumed: "会议仍在进行，继续录音",
              cancelled: "本场已取消自动停止，请手动结束录音",
              stopping: "已确认离会，正在停止并保存录音",
            };
            if (messages[state])
              toast.info(uiText(messages[state]), { id, duration: 7000 });
          }
        },
      ),
    ];
    void Promise.all(listeners).then(() => {
      if (!disposed) return invoke("fs_scan", { enabled: mode() === "oauth" });
    });
    return () => {
      disposed = true;
      clear();
      listeners.forEach((p) => void p.then((off) => off()));
    };
  }, []);
  return null;
}
