"use client";

import { uiText } from '@/i18n/text';
import { Transcript, TranscriptSegmentData } from '@/types';
import { TranscriptView } from '@/components/TranscriptView';
import { VirtualizedTranscriptView } from '@/components/VirtualizedTranscriptView';
import { TranscriptButtonGroup } from './TranscriptButtonGroup';
import { readLabels, attributed } from '@/community/speakers';
import { language } from '@/i18n/text';
import { toast } from 'sonner';
import { useMemo, useState } from 'react';

interface TranscriptPanelProps {
  transcripts: Transcript[];
  customPrompt: string;
  onPromptChange: (value: string) => void;
  onCopyTranscript: () => void;
  onOpenMeetingFolder: () => Promise<void>;
  isRecording: boolean;
  disableAutoScroll?: boolean;

  // Optional pagination props (when using virtualization)
  usePagination?: boolean;
  segments?: TranscriptSegmentData[];
  hasMore?: boolean;
  isLoadingMore?: boolean;
  totalCount?: number;
  loadedCount?: number;
  onLoadMore?: () => void;

  // Retranscription props
  meetingId?: string;
  meetingFolderPath?: string | null;
  onRefetchTranscripts?: () => Promise<void>;
}

export function TranscriptPanel({
  transcripts,
  customPrompt,
  onPromptChange,
  onCopyTranscript,
  onOpenMeetingFolder,
  isRecording,
  disableAutoScroll = false,
  usePagination = false,
  segments,
  hasMore,
  isLoadingMore,
  totalCount,
  loadedCount,
  onLoadMore,
  meetingId,
  meetingFolderPath,
  onRefetchTranscripts,
}: TranscriptPanelProps) {
  // Convert transcripts to segments if pagination is not used but we want virtualization
  const convertedSegments = useMemo(() => {
    if (usePagination && segments) {
      return segments;
    }
    // Convert transcripts to segments for virtualization
    return transcripts.map(t => ({
      id: t.id,
      timestamp: t.audio_start_time ?? 0,
      endTime: t.audio_end_time,
      text: t.text,
      confidence: t.confidence,
    }));
  }, [transcripts, usePagination, segments]);

  const [revision, refresh] = useState(0);
  const labels = useMemo(() => meetingId ? readLabels(meetingId) : {}, [meetingId, revision]);
  const tagged = useMemo(() => convertedSegments.map(s => ({
    ...s, text: attributed(labels, s.timestamp, s.text)
  })), [convertedSegments, labels]);
  const zh = language === 'zh';
  return (
    <div className="flex h-full min-w-0 w-full bg-white flex-col relative @container">
      {/* Title area */}
      <div className="p-4 border-b border-gray-200">
        <TranscriptButtonGroup
          transcriptCount={usePagination ? (totalCount ?? convertedSegments.length) : (transcripts?.length || 0)}
          onCopyTranscript={onCopyTranscript}
          onOpenMeetingFolder={onOpenMeetingFolder}
          meetingId={meetingId}
          meetingFolderPath={meetingFolderPath}
          onRefetchTranscripts={onRefetchTranscripts}
        />
      </div>

      {meetingId && !isRecording && <div className="flex gap-4 px-4 py-1 text-xs text-blue-600">
        <label className="cursor-pointer">
          {zh ? '导入说话人标签 · speakers.json' : 'Import speaker labels · speakers.json'}
          <input type="file" accept=".json" className="sr-only" onChange={async e => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try {
              const data = JSON.parse(await file.text());
              if (!data || Array.isArray(data) || !Object.entries(data).every(([k,v]) =>
                /^\d+$/.test(k) && typeof v === 'number' && Number.isSafeInteger(v) && v > 0
              ) || !convertedSegments.some(s => data[Math.round(s.timestamp*1000)])) throw Error();
              localStorage.setItem('speakers:'+meetingId, JSON.stringify(data));
              refresh(v => v+1);
            } catch { toast.error(zh ? '标签无效或与当前逐字稿不匹配' : 'Invalid or mismatched labels'); }
          }} />
        </label>
        {!!Object.keys(labels).length && <button onClick={() => {
          localStorage.removeItem('speakers:'+meetingId); refresh(v => v+1);
        }}>{zh ? '清除标签' : 'Clear labels'}</button>}
      </div>}
      {/* Transcript content - use virtualized view for better performance */}
      <div className="flex-1 overflow-hidden pb-4">
        <VirtualizedTranscriptView
          segments={tagged}
          isRecording={isRecording}
          isPaused={false}
          isProcessing={false}
          isStopping={false}
          enableStreaming={false}
          showConfidence={true}
          disableAutoScroll={disableAutoScroll}
          hasMore={hasMore}
          isLoadingMore={isLoadingMore}
          totalCount={totalCount}
          loadedCount={loadedCount}
          onLoadMore={onLoadMore}
        />
      </div>

      {/* Custom prompt input at bottom of transcript section */}
      {!isRecording && convertedSegments.length > 0 && (
        <div className="p-1 border-t border-gray-200">
          <textarea
            placeholder={uiText("Add context for AI summary. For example people involved, meeting overview, objective etc...")}
            className="w-full px-3 py-2 border border-gray-200 rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 bg-white shadow-sm min-h-[80px] resize-y"
            value={customPrompt}
            onChange={(e) => onPromptChange(e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
