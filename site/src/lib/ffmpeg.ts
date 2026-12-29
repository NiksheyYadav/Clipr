/** Browser-side runner. Everything happens on the user's device; nothing is uploaded. */
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import { FFMPEG } from '../config';
import type { Job } from './tools';

let ffmpeg: FFmpeg | null = null;
let loading: Promise<FFmpeg> | null = null;

async function sha384(buf: ArrayBuffer): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-384', buf));
  let s = '';
  d.forEach((b) => (s += String.fromCharCode(b)));
  return `sha384-${btoa(s)}`;
}

/** Download a file with progress and refuse it unless its hash matches the pinned one (the core comes from a CDN). */
async function fetchVerified(url: string, integrity: string, type: string, onBytes?: (loaded: number, total: number) => void): Promise<string> {
  const res = await fetch(url, { cache: 'force-cache' });
  if (!res.ok || !res.body) throw new Error(`Could not download the converter (HTTP ${res.status}). Check your connection and try again.`);
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onBytes?.(loaded, total || loaded);
  }
  const buf = new Uint8Array(loaded);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.length; }
  if ((await sha384(buf.buffer)) !== integrity) throw new Error('The converter file failed its integrity check, so it was not used.');
  return URL.createObjectURL(new Blob([buf], { type }));
}

export async function getFfmpeg(onStatus?: (message: string, fraction?: number) => void): Promise<FFmpeg> {
  if (ffmpeg) return ffmpeg;
  if (!loading) {
    loading = (async () => {
      onStatus?.('Downloading the converter (one time, about 32 MB)…', 0);
      const coreURL = await fetchVerified(`${FFMPEG.base}/ffmpeg-core.js`, FFMPEG.sha384.js, 'text/javascript');
      const wasmURL = await fetchVerified(`${FFMPEG.base}/ffmpeg-core.wasm`, FFMPEG.sha384.wasm, 'application/wasm',
        (l, t) => onStatus?.(`Downloading the converter… ${Math.round((l / t) * 100)}%`, l / t));
      const ff = new FFmpeg();
      await ff.load({ coreURL, wasmURL });
      ffmpeg = ff;
      return ff;
    })().catch((e) => { loading = null; throw e; });
  }
  return loading;
}

export class Cancelled extends Error {}

/** Stop the running job. ffmpeg.wasm can only be stopped by killing its worker; the next run reloads it (cached). */
export function cancelJob() {
  ffmpeg?.terminate();
  ffmpeg = null;
  loading = null;
}

export async function runJob(file: File, job: Job, cb: { onStatus?: (m: string, f?: number) => void; onProgress?: (f: number) => void }): Promise<Blob> {
  const ff = await getFfmpeg(cb.onStatus);
  const onProgress = ({ progress }: { progress: number }) => cb.onProgress?.(Math.max(0, Math.min(1, progress)));
  ff.on('progress', onProgress);
  const remove = async (name: string) => { try { await ff.deleteFile(name); } catch { /* not there */ } };
  try {
    cb.onStatus?.('Reading your file…');
    await ff.writeFile(job.inputName, await fetchFile(file));
    cb.onStatus?.('Working… this can take a while for long videos. Keep this tab open.');
    let code = await ff.exec(['-y', ...job.args]);
    for (const fb of job.fallbacks ?? []) {
      if (code === 0) break;
      await remove(job.outputName);
      cb.onStatus?.('Converting with a different method…');
      code = await ff.exec(['-y', ...fb.args]);
    }
    if (code !== 0) throw new Error('This file could not be processed. It may be damaged or use an unsupported format.');
    const data = (await ff.readFile(job.outputName)) as Uint8Array;
    if (!data.length) throw new Error('The result was empty. Try different settings.');
    return new Blob([data.slice().buffer], { type: job.mime });
  } catch (e) {
    if (!ffmpeg) throw new Cancelled('Cancelled'); // terminate() rejects pending calls
    throw e;
  } finally {
    ff.off('progress', onProgress);
    if (ffmpeg) { await remove(job.inputName); await remove(job.outputName); }
  }
}
