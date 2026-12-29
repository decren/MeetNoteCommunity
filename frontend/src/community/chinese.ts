import { invoke } from '@tauri-apps/api/core';

export const chineseConfig = { provider: 'localWhisper', model: 'small', apiKey: null } as const;
export async function smallReady() {
  await invoke('whisper_init');
  const models = await invoke<{name:string; status:unknown}[]>('whisper_get_available_models');
  return models.some(m => m.name === 'small' && m.status === 'Available');
}

let migration: Promise<boolean> | undefined;
export function migrateLegacy(config: {provider?:string; model?:string}) {
  const key = 'community.whisperMigration.v1';
  if (localStorage.getItem(key)) return Promise.resolve(false);
  if (config.provider !== 'parakeet' || config.model !== 'parakeet-tdt-0.6b-v3-int8') {
    localStorage.setItem(key,'done');
    return Promise.resolve(false);
  }
  return migration ??= (async () => {
    if (!await smallReady()) return false;
    await invoke('api_save_transcript_config', {...chineseConfig});
    localStorage.setItem(key,'done');
    return true;
  })().finally(() => { migration = undefined; });
}
