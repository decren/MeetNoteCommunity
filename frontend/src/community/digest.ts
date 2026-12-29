export function pickMeeting<T>(rows: T[]): T | undefined {
  return rows.length === 1 ? rows[0] : undefined;
}

export function digest(lines: string[]) {
  const sentences = Array.from(
    new Set(
      lines
        .flatMap((s) => s.split(/(?<=[。！？!?])/u))
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
  const counts = new Map<string, number>();
  const segmenter = new Intl.Segmenter("zh", { granularity: "word" });
  const words = sentences.map((s) => {
    const tokens = new Set<string>();
    for (const part of Array.from(segmenter.segment(s))) {
      const word = part.segment.toLowerCase();
      if (
        part.isWordLike &&
        word.length > 1 &&
        !/^(这个|我们|然后|就是|那个|一个|可以|已经|今天|所以|大家|现在|觉得|the|and|that)$/.test(
          word,
        )
      )
        tokens.add(word);
    }
    for (const w of Array.from(tokens)) counts.set(w, (counts.get(w) || 0) + 1);
    return Array.from(tokens);
  });
  const keywords = Array.from(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([w]) => w);
  const points = words
    .map((w, i) => ({
      i,
      score:
        w.reduce((n, k) => n + (counts.get(k) || 0), 0) /
        Math.sqrt(w.length + 1),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .sort((a, b) => a.i - b.i)
    .map(({ i }) => sentences[i]);
  const candidates = sentences.filter(
    (s) => !/是否|取消|未决定|没决定|不需要|未确认|无需|[？?]/.test(s),
  );
  return {
    keywords,
    points,
    topics: sentences.filter((s) => /讨论|议题|关于|下一项/.test(s)).slice(-6),
    decisions: candidates.filter((s) =>
      /决定|确定采用|达成一致|敲定|结论是|同意采用/.test(s),
    ),
    actions: candidates.filter((s) =>
      /负责|待办|跟进|请.{0,18}完成|需要.{0,18}提交|截止/.test(s),
    ),
  };
}

export function render(d: ReturnType<typeof digest>, label: (key:string)=>string = key => key) {
  return [
    ["关键词", d.keywords.join(" · ")],
    ["重点摘录", ...d.points],
    ["议题", ...d.topics],
    ["决策候选", ...d.decisions],
    ["待办候选", ...d.actions],
  ]
    .map(
      ([heading, ...items]) =>
        label(heading) + "\n" + (items.filter(Boolean).join("\n") || label("暂无")),
    )
    .join("\n\n");
}
