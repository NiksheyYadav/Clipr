import { outputFileName, planJob, ToolError, type ToolId } from '../lib/tools';
import { Cancelled, cancelJob, runJob } from '../lib/ffmpeg';
import { LIMITS } from '../config';

const root = document.querySelector<HTMLElement>('[data-tool-app]');
if (root) init(root);

function init(root: HTMLElement) {
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(`[${s}]`)!;
  const tool = root.dataset.tool as ToolId;
  const SUFFIX: Record<ToolId, string> = { 'video-to-mp3': '', 'compress-video': '-compressed', 'convert-video': '', 'trim-video': '-trimmed', 'video-to-gif': '', 'resize-video': '-resized', 'audio-converter': '', 'mov-to-mp4': '', 'mkv-to-mp4': '', 'compress-to-size': '-compressed' };
  const drop = q('data-drop'), input = q<HTMLInputElement>('data-file'), controls = q('data-controls'), warn = q('data-warn');
  const runBtn = q<HTMLButtonElement>('data-run'), cancelBtn = q('data-cancel'), box = q('data-progress-box');
  const status = q('data-status'), bar = q<HTMLProgressElement>('data-bar'), error = q('data-error'), result = q('data-result');
  const dl = q<HTMLAnchorElement>('data-download');
  let file: File | null = null;
  let objectUrl: string | null = null;
  let busy = false;

  const fmt = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const show = (el: HTMLElement, on: boolean) => el.classList.toggle('hidden', !on);
  const opt = (id: string) => root.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-opt="${id}"]`);
  const values = () => Object.fromEntries([...root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-opt]')].map((e) => [e.dataset.opt!, e.value]));
  const fail = (m: string) => { error.textContent = m; show(error, true); };
  const clearUrl = () => { if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = null; } };

  function setBusy(on: boolean) {
    busy = on; runBtn.disabled = on; show(cancelBtn, on); show(box, on);
    if (on) bar.removeAttribute('value'); // indeterminate until ffmpeg reports progress
  }

  async function onFile(f: File | undefined) {
    if (!f || busy) return;
    show(error, false); show(result, false); clearUrl();
    const mb = f.size / 1048576;
    if (mb > LIMITS.maxMB) { file = null; show(controls, false); fail(`This file is ${fmt(f.size)}. Files above ${LIMITS.maxMB} MB are too large for in-browser processing.`); return; }
    file = f;
    q('data-drop-title').textContent = f.name;
    q('data-drop-sub').textContent = `${fmt(f.size)} · click to choose another file`;
    warn.textContent = mb > LIMITS.warnMB ? 'Large file: this may be slow or fail on phones and low-memory devices.' : '';
    show(warn, mb > LIMITS.warnMB);
    show(controls, true);
    const duration = await readDuration(f);
    if (duration && (tool === 'trim-video' || tool === 'video-to-gif')) {
      const end = opt('end'); if (end) end.value = String(Math.floor(duration * 10) / 10);
      const secs = opt('seconds'); if (secs) secs.value = String(Math.max(1, Math.min(5, Math.floor(duration))));
      const hint = (end ?? secs)?.parentElement?.querySelector('.hint');
      if (hint) hint.textContent = `Video length: ${Math.round(duration * 10) / 10} s`;
    }
  }

  function readDuration(f: File): Promise<number | null> {
    return new Promise((resolve) => {
      const v = document.createElement('video'); const u = URL.createObjectURL(f);
      const done = (d: number | null) => { URL.revokeObjectURL(u); resolve(d && isFinite(d) ? d : null); };
      v.preload = 'metadata'; v.onloadedmetadata = () => done(v.duration); v.onerror = () => done(null); setTimeout(() => done(null), 4000); v.src = u;
    });
  }

  async function run() {
    if (!file || busy) return;
    show(error, false); show(result, false);
    const vals = values();
    let plan;
    try { plan = planJob(tool, file.name, vals); } catch (e) { fail(e instanceof ToolError ? e.message : 'Invalid settings'); return; }
    setBusy(true); status.textContent = 'Starting…';
    try {
      const { blob, notes } = await runJob(file, plan, {
        onStatus: (m, f) => { status.textContent = m; if (f !== undefined) bar.value = f; },
        onProgress: (f) => { bar.value = f; status.textContent = `Working… ${Math.round(f * 100)}%`; },
      });
      clearUrl(); objectUrl = URL.createObjectURL(blob);
      const ext = extOf(plan);
      dl.href = objectUrl; dl.download = outputFileName(file.name, ext, SUFFIX[tool]);
      dl.textContent = `Download ${ext.toUpperCase()} (${fmt(blob.size)})`;
      const saved = file.size > 0 ? Math.round((1 - blob.size / file.size) * 100) : 0;
      q('data-result-text').textContent = resultText(tool, file.size, blob.size, saved, vals);
      const noteEl = q('data-result-note'); noteEl.textContent = notes.join(' '); show(noteEl, notes.length > 0);
      const preview = q('data-preview'); preview.textContent = '';
      const el = blob.type.startsWith('audio') ? document.createElement('audio') : blob.type === 'image/gif' ? document.createElement('img') : document.createElement('video');
      (el as HTMLMediaElement).src = objectUrl; if (el instanceof HTMLMediaElement) el.controls = true; else (el as HTMLImageElement).alt = 'Preview of your GIF';
      preview.appendChild(el);
      show(result, true);
    } catch (e) {
      if (!(e instanceof Cancelled)) fail(e instanceof Error ? e.message : 'Something went wrong.');
    } finally { setBusy(false); }
  }

  drop.addEventListener('click', () => !busy && input.click());
  drop.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter' || (e as KeyboardEvent).key === ' ') { e.preventDefault(); input.click(); } });
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => onFile((e as DragEvent).dataTransfer?.files?.[0]));
  input.addEventListener('change', () => onFile(input.files?.[0]));
  runBtn.addEventListener('click', run);
  cancelBtn.addEventListener('click', () => { cancelJob(); status.textContent = 'Cancelled.'; });
  q('data-again').addEventListener('click', () => { show(result, false); clearUrl(); file = null; input.value = ''; show(controls, false); q('data-drop-title').textContent = drop.dataset.defaultTitle ?? 'Choose a file or drop it here'; q('data-drop-sub').textContent = 'Files stay on your device'; });
}

/** The output extension of a job or plan. For a probe plan the extension is fixed per tool, so it is read from the tool id. */
function extOf(plan: ReturnType<typeof planJob>): string {
  return 'outputName' in plan ? plan.outputName.split('.').pop()! : 'mp4'; // the three probe tools all write MP4
}

function resultText(tool: ToolId, before: number, after: number, saved: number, vals: Record<string, string>): string {
  const fmt = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  if (tool === 'compress-video')
    return saved > 0 ? `Done! ${fmt(before)} → ${fmt(after)} (${saved}% smaller).` : `Done, but this video was already well compressed (${fmt(before)} → ${fmt(after)}). Try a stronger level or a lower height.`;
  if (tool === 'compress-to-size') {
    const target = Number(vals.targetMB);
    const head = `Done! ${fmt(before)} → ${fmt(after)} (your target was ${target} MB).`;
    if (before <= target * 1_000_000) return `${head} Your original was already under that size, so you may not need this.`;
    if (after > target * 1_000_000) return `${head} It is a little over: choose a smaller target and try again.`;
    if (after < target * 600_000) return `${head} It came out well under the target because this video did not need more detail.`;
    return head;
  }
  return `Done! Your file is ready (${fmt(after)}).`;
}
