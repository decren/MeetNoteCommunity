import { Converter } from 'opencc-js';

let convert: ReturnType<typeof Converter> | undefined;
export function simplified(text: string, language: string): string {
  if (language !== 'zh' || !text) return text;
  convert ??= Converter({ from: 't', to: 'cn' });
  return convert(text);
}
