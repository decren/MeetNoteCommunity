import {test, expect, mock} from 'bun:test';
let available = false;
const saved: unknown[] = [];
const storage = new Map();
Object.assign(globalThis, {localStorage:{getItem:(k:string)=>storage.get(k),setItem:(k:string,v:string)=>storage.set(k,v)}});
mock.module('@tauri-apps/api/core',()=>({invoke:async(cmd:string,payload:unknown)=>{
 if(cmd==='whisper_get_available_models')return [{name:'small',status:available?'Available':'Missing'}];
 if(cmd==='api_save_transcript_config')saved.push(payload);
}}));
const {migrateLegacy}=await import('../../src/community/chinese');
test('only migrate previous default with installed multilingual model, once',async()=>{
 const legacy={provider:'parakeet',model:'parakeet-tdt-0.6b-v3-int8'};
 expect(await migrateLegacy(legacy)).toBe(false);
 available=true;
 await Promise.all([migrateLegacy(legacy),migrateLegacy(legacy)]);
 expect(saved).toEqual([{provider:'localWhisper',model:'small',apiKey:null}]);
 expect(await migrateLegacy(legacy)).toBe(false);
 storage.clear();
 expect(await migrateLegacy({provider:'localWhisper',model:'medium'})).toBe(false);
 expect(saved.length).toBe(1);
});
