/** Browser-side runner. Everything happens on the user's device; nothing is uploaded. */
import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';
import { FFMPEG } from '../config';
import { runAttempts } from './attempts';
import { isProbePlan, parseProbe, type Job, type Probe, type ProbePlan } from './tools';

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

/** Reads what is inside a file already written to ffmpeg's file system, from the log of `ffmpeg -i`. null if nothing could be read. */
export async function probeInput(ff: FFmpeg, inputName: string): Promise<Probe | null> {
  const lines: string[] = [];
  const onLog = ({ message }: { message: string }) => lines.push(message);
  ff.on('log', onLog);
  try { await ff.exec(['-hide_banner', '-i', inputName]); } catch { /* it exits non-zero because there is no output file; the log is what we want */ }
  finally { ff.off('log', onLog); }
  const probe = parseProbe(lines.join('\n'));
  return probe.video.length || probe.audio.length ? probe : null;
}

/** Runs a job (or a plan that needs the probe first). Resolves with the file and the notes the user should read. */
export async function runJob(file: File, planned: Job | ProbePlan, cb: { onStatus?: (m: string, f?: number) => void; onProgress?: (f: number) => void }): Promise<{ blob: Blob; notes: string[] }> {
  const ff = await getFfmpeg(cb.onStatus);
  const onProgress = ({ progress }: { progress: number }) => cb.onProgress?.(Math.max(0, Math.min(1, progress)));
  ff.on('progress', onProgress);
  const remove = async (name: string) => { try { await ff.deleteFile(name); } catch { /* not there */ } };
  let outputName = 'output.mp4';
  try {
    cb.onStatus?.('Reading your file…');
    await ff.writeFile(planned.inputName, await fetchFile(file));
    let job: Job;
    if (isProbePlan(planned)) {
      cb.onStatus?.('Looking inside your video…');
      job = planned.build(await probeInput(ff, planned.inputName));
    } else job = planned;
    outputName = job.outputName;
    cb.onStatus?.('Working… this can take a while for long videos. Keep this tab open.');
    const { code, notes } = await runAttempts(job, (args) => ff.exec(args), {
      beforeFallback: async () => { await remove(job.outputName); cb.onStatus?.('Converting with a different method…'); },
    });
    if (code !== 0) throw new Error('This file could not be processed. It may be damaged or use an unsupported format.');
    const data = (await ff.readFile(job.outputName)) as Uint8Array;
    if (!data.length) throw new Error('The result was empty. Try different settings.');
    return { blob: new Blob([data.slice().buffer], { type: job.mime }), notes };
  } catch (e) {
    if (!ffmpeg) throw new Cancelled('Cancelled'); // terminate() rejects pending calls
    throw e;
  } finally {
    ff.off('progress', onProgress);
    if (ffmpeg) { await remove(planned.inputName); await remove(outputName); }
  }
}
