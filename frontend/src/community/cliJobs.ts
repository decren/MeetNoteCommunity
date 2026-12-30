export type Provider = "codex" | "claude";
export type Job = { started?: number; text?: string; error?: string };
const jobs = new Map<string, Job>();
const listeners = new Set<() => void>();
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export const readJob = (key: string) => jobs.get(key);
export function updateJob(key: string, value: Job) {
  jobs.set(key, value);
  listeners.forEach((fn) => fn());
}
export async function runJob(key: string, task: () => Promise<string | null>) {
  const before = readJob(key) ?? {};
  if (before.started) return;
  updateJob(key, { started: Date.now(), text: before.text });
  try {
    const text = await task();
    updateJob(key, text ? { text } : before);
    return !!text;
  } catch (err) {
    updateJob(key, { text: before.text, error: String(err) });
    return false;
  }
}
