import { language } from '@/i18n/text';
export function readLabels(id: string): Record<string,number> {
  try { return JSON.parse(localStorage.getItem('speakers:'+id) || '{}'); }
  catch { return {}; }
}
export function attributed(labels: Record<string,number>, time: number | undefined, text: string) {
  const n = time == null ? undefined : labels[Math.round(time*1000)];
  return n ? (language === 'zh' ? '说话人 ' : 'Speaker ') + n + ' · ' + text : text;
}
