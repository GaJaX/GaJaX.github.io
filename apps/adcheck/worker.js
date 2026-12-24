import { loudness, Voice } from './core.js';
let voice;
onmessage = async ({ data }) => {
  if (data.ch) { postMessage({ loud: loudness(data.ch, data.fs) }); return; }
  try {
    voice = voice || new Voice(await (await fetch(new URL('voice.bin', import.meta.url))).arrayBuffer());
    postMessage({ prob: voice.run(data.mono, p => postMessage({ p })) });
  } catch (e) { postMessage({ prob: null, err: String(e) }); }
};
