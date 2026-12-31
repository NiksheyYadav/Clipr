/**
 * Pure builders that turn a tool + options into ffmpeg arguments.
 * No DOM, no ffmpeg import: everything here is unit-tested.
 */
export type ToolId = 'video-to-mp3' | 'compress-video' | 'convert-video' | 'trim-video' | 'video-to-gif' | 'resize-video' | 'audio-converter'
  | 'mov-to-mp4' | 'mkv-to-mp4' | 'compress-to-size';

/** One ffmpeg command line. `note` is shown to the user when this attempt is the one that produced the result. */
export interface Attempt { args: string[]; note?: string }

export interface Job {
  inputName: string;
  outputName: string;
  mime: string;
  args: string[];
  /** Tried in order when the previous attempt fails (e.g. stream copy into a container that can't hold the codecs). */
  fallbacks?: Attempt[];
  /** Shown with the result whichever attempt wins: what the planner decided (e.g. "image subtitles were left out"). */
  note?: string;
}

/** What is inside the file, read from ffmpeg's own `-i` log. */
export interface Probe {
  durationSeconds: number | null;
  video: { codec: string; width: number | null; height: number | null; fps: number | null; pixFmt: string | null }[];
  audio: { codec: string }[];
  subtitle: { codec: string }[];
}

/** A tool that has to look inside the file before it can pick ffmpeg arguments. Options are validated before the file is read. */
export interface ProbePlan { needsProbe: true; inputName: string; build(probe: Probe | null): Job }
export const isProbePlan = (p: Job | ProbePlan): p is ProbePlan => (p as ProbePlan).needsProbe === true;

export class ToolError extends Error {}

export const MIME: Record<string, string> = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', flac: 'audio/flac', ogg: 'audio/ogg',
  mp4: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', mov: 'video/quicktime', avi: 'video/x-msvideo',
  gif: 'image/gif', m4v: 'video/x-m4v',
};

/** Name inside ffmpeg's virtual file system. Never the user's file name (spaces, unicode, path tricks). */
export function inputNameFor(original: string): string {
  const m = /\.([a-z0-9]{1,5})$/i.exec(original);
  return `input.${m ? m[1].toLowerCase() : 'bin'}`;
}

/** Download name: the original name without extension, made safe, plus a suffix and the new extension. */
export function outputFileName(original: string, ext: string, suffix = ''): string {
  const base = original.replace(/\.[^./\\]{1,5}$/, '').replace(/[^\p{L}\p{N}._ -]+/gu, '_').trim().slice(0, 80) || 'video';
  return `${base}${suffix}.${ext}`;
}

/** "83", "83.5", "1:23", "01:02:03.5" -> seconds, or null when it isn't a valid time. */
export function parseTime(text: string): number | null {
  const t = text.trim();
  if (!/^\d+(\.\d+)?$/.test(t) && !/^\d{1,2}(:\d{1,2}){1,2}(\.\d+)?$/.test(t)) return null;
  const parts = t.split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

const sec = (n: number) => String(Math.round(n * 1000) / 1000);

export type AudioFormat = 'mp3' | 'm4a' | 'wav' | 'flac' | 'ogg';
export function audioJob(file: string, o: { format: AudioFormat; kbps: number }): Job {
  const inputName = inputNameFor(file);
  const outputName = `output.${o.format}`;
  const k = `${o.kbps}k`;
  const codec: Record<AudioFormat, string[]> = {
    mp3: ['-c:a', 'libmp3lame', '-b:a', k],
    m4a: ['-c:a', 'aac', '-b:a', k],
    wav: ['-c:a', 'pcm_s16le'],
    flac: ['-c:a', 'flac'],
    ogg: ['-c:a', 'libvorbis', '-q:a', o.kbps >= 256 ? '7' : o.kbps >= 192 ? '5' : '4'],
  };
  if (!codec[o.format]) throw new ToolError('Unsupported audio format');
  return { inputName, outputName, mime: MIME[o.format], args: ['-i', inputName, '-vn', ...codec[o.format], outputName] };
}

export type Level = 'light' | 'medium' | 'strong';
const CRF: Record<Level, string> = { light: '26', medium: '28', strong: '32' };
export function compressJob(file: string, o: { level: Level; maxHeight?: number }): Job {
  const inputName = inputNameFor(file);
  const crf = CRF[o.level];
  if (!crf) throw new ToolError('Unknown compression level');
  const vf = o.maxHeight ? ['-vf', `scale=-2:'min(ih,${Math.round(o.maxHeight)})'`] : [];
  return {
    inputName, outputName: 'output.mp4', mime: MIME.mp4,
    args: ['-i', inputName, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', crf, '-pix_fmt', 'yuv420p', ...vf,
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', 'output.mp4'],
  };
}

export type VideoFormat = 'mp4' | 'webm' | 'mkv' | 'mov' | 'avi';
export function convertJob(file: string, o: { format: VideoFormat }): Job {
  const inputName = inputNameFor(file);
  const outputName = `output.${o.format}`;
  const x264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k'];
  const base = { inputName, outputName, mime: MIME[o.format] };
  switch (o.format) {
    case 'mp4':
      return { ...base, args: ['-i', inputName, ...x264, '-movflags', '+faststart', outputName] };
    case 'mkv':
    case 'mov':
      // Copying streams is instant and lossless; re-encode only when the container can't hold them.
      return { ...base, args: ['-i', inputName, '-c', 'copy', outputName], fallbacks: [{ args: ['-i', inputName, ...x264, outputName] }] };
    case 'webm':
      return { ...base, args: ['-i', inputName, '-c:v', 'libvpx', '-b:v', '1M', '-crf', '10', '-deadline', 'realtime', '-cpu-used', '8',
        '-c:a', 'libvorbis', '-q:a', '4', outputName] };
    case 'avi':
      return { ...base, args: ['-i', inputName, '-c:v', 'mpeg4', '-q:v', '5', '-c:a', 'libmp3lame', '-b:a', '192k', outputName] };
    default:
      throw new ToolError('Unsupported video format');
  }
}

export function trimJob(file: string, o: { start: string; end: string; precise: boolean }): Job {
  const inputName = inputNameFor(file);
  const s = parseTime(o.start);
  const e = parseTime(o.end);
  if (s === null || e === null) throw new ToolError('Enter times like 12, 1:30 or 00:01:30.5');
  if (e <= s) throw new ToolError('The end time must be after the start time');
  const ext = /\.([a-z0-9]{1,5})$/.exec(inputName)?.[1] ?? 'mp4';
  const dur = sec(e - s);
  if (o.precise) {
    return { inputName, outputName: 'output.mp4', mime: MIME.mp4,
      args: ['-ss', sec(s), '-i', inputName, '-t', dur, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', 'output.mp4'] };
  }
  const outputName = `output.${MIME[ext] ? ext : 'mp4'}`;
  return { inputName, outputName, mime: MIME[ext] ?? MIME.mp4,
    args: ['-ss', sec(s), '-i', inputName, '-t', dur, '-c', 'copy', '-avoid_negative_ts', 'make_zero', outputName] };
}

export function gifJob(file: string, o: { start: string; seconds: number; width: number; fps: number }): Job {
  const inputName = inputNameFor(file);
  const s = parseTime(o.start);
  if (s === null) throw new ToolError('Enter the start time like 12, 1:30 or 00:01:30.5');
  if (!(o.seconds > 0 && o.seconds <= 30)) throw new ToolError('GIF length must be between 1 and 30 seconds');
  const vf = `fps=${Math.round(o.fps)},scale=${Math.round(o.width)}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`;
  return { inputName, outputName: 'output.gif', mime: MIME.gif,
    args: ['-ss', sec(s), '-t', sec(o.seconds), '-i', inputName, '-vf', vf, '-loop', '0', 'output.gif'] };
}

/** Fit-inside boxes (aspect ratio is kept). Vertical/square are the common social-media shapes. */
export const RESIZE_PRESETS: Record<string, { w: number; h: number }> = {
  '2160': { w: 3840, h: 2160 }, '1080': { w: 1920, h: 1080 }, '720': { w: 1280, h: 720 }, '480': { w: 854, h: 480 }, '360': { w: 640, h: 360 },
  'vertical-1080': { w: 1080, h: 1920 }, 'square-1080': { w: 1080, h: 1080 },
};

export function resizeJob(file: string, o: { size: string; upscale: boolean }): Job {
  const inputName = inputNameFor(file);
  const box = RESIZE_PRESETS[o.size];
  if (!box) throw new ToolError('Unknown size');
  // `decrease` fits the video inside the box without cropping or stretching; force_divisible_by keeps H.264-friendly even sizes.
  // Without upscaling, the box is first capped to the source size so small videos are left alone.
  const vf = o.upscale
    ? `scale=${box.w}:${box.h}:force_original_aspect_ratio=decrease:force_divisible_by=2`
    : `scale='min(${box.w},iw)':'min(${box.h},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2`;
  return { inputName, outputName: 'output.mp4', mime: MIME.mp4,
    args: ['-i', inputName, '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', 'output.mp4'] };
}

// ───────────────────────── looking inside a file ─────────────────────────

/** Reads the stream list of `ffmpeg -i file`'s log. Anything it cannot read stays null/empty: callers must have a safe path for that. */
export function parseProbe(log: string): Probe {
  const probe: Probe = { durationSeconds: null, video: [], audio: [], subtitle: [] };
  for (const raw of log.split(/\r?\n/)) {
    const line = raw.trim();
    const d = /^Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(line);
    if (d && probe.durationSeconds === null) { probe.durationSeconds = Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]); continue; }
    // "Stream #0:1[0x2](eng): Audio: aac (LC) ..." (mov), "Stream #0:1(eng): ..." (older) and "Stream #0:1: ..." (mkv)
    const m = /^Stream #\d+:\d+(?:\[[^\]]*\])?(?:\([^)]*\))?:\s*(Video|Audio|Subtitle):\s*([A-Za-z0-9_]+)(.*)$/.exec(line);
    if (!m) continue;
    const codec = m[2].toLowerCase();
    if (m[1] === 'Audio') probe.audio.push({ codec });
    else if (m[1] === 'Subtitle') probe.subtitle.push({ codec });
    else if (!/\(attached pic\)/.test(m[3])) {
      const size = /\b(\d{2,5})x(\d{2,5})\b/.exec(m[3]);
      const fps = /(\d+(?:\.\d+)?)\s+fps/.exec(m[3]);
      const pix = /(?:^|\))\s*,\s*([a-z][a-z0-9_]*)/.exec(m[3]); // "(High 10) (avc1 / 0x..), yuv420p10le(...)" or ", yuv420p, 320x240"
      probe.video.push({ codec, width: size ? Number(size[1]) : null, height: size ? Number(size[2]) : null, fps: fps ? Number(fps[1]) : null, pixFmt: pix ? pix[1] : null });
    }
  }
  return probe;
}

type VideoInfo = Probe['video'][number] | undefined;
/** Plain 8-bit 4:2:0 is what every device decodes. Unknown counts as fine: a failed copy still falls back to a re-encode. */
const plain8bit = (v: VideoInfo) => !v?.pixFmt || v.pixFmt === 'yuv420p' || v.pixFmt === 'yuvj420p';
const deepColour = (v: VideoInfo) => /(10|12|14|16)(le|be)$/.test(v?.pixFmt ?? '');
const COLOUR_NOTE = 'This video uses 10-bit colour (often HDR). It was converted to standard 8-bit video, so colours can look flatter than in the original.';

const X264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p'];
const MP4_COPY_AUDIO = new Set(['aac', 'mp3']); // codecs every MP4 player handles; anything else becomes AAC
/** Text subtitle codecs ffmpeg can convert to MP4's mov_text. Image-based ones (PGS, DVD, DVB) cannot be stored in MP4. */
const TEXT_SUBS = new Set(['subrip', 'srt', 'ass', 'ssa', 'webvtt', 'mov_text', 'text', 'subviewer', 'subviewer1', 'microdvd', 'mpl2', 'realtext', 'sami', 'stl', 'vplayer', 'jacosub']);

// ───────────────────────── MOV to MP4 ─────────────────────────

export type MovMode = 'compatible' | 'keep';
/**
 * `compatible`: H.264 video that plays everywhere (a plain repackage when the video already is H.264).
 * `keep`: never re-encode the picture (HEVC stays HEVC, tagged hvc1 so Apple players accept it).
 * Only the main picture and the first sound are mapped: phone MOV files carry extra data tracks that MP4 cannot hold and that make a plain copy fail.
 */
export function movToMp4Job(file: string, o: { mode: MovMode }, probe: Probe | null): Job {
  if (o.mode !== 'compatible' && o.mode !== 'keep') throw new ToolError('Unknown conversion mode');
  const inputName = inputNameFor(file);
  const maps = ['-map', '0:v:0', '-map', '0:a:0?'];
  const audio = probe?.audio[0] && MP4_COPY_AUDIO.has(probe.audio[0].codec) ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '160k'];
  const tail = ['-movflags', '+faststart', 'output.mp4'];
  const reencode = ['-i', inputName, ...maps, ...X264, ...audio, ...tail];
  const source = probe?.video[0];
  const codec = source?.codec;
  const job: Job = { inputName, outputName: 'output.mp4', mime: MIME.mp4, args: reencode };
  if (o.mode === 'keep' || (codec === 'h264' && plain8bit(source))) {
    const tag = codec === 'hevc' ? ['-tag:v', 'hvc1'] : [];
    job.args = ['-i', inputName, ...maps, '-c:v', 'copy', ...tag, ...audio, ...tail];
    job.fallbacks = [{ args: reencode, note: 'The video could not be copied as it is, so it was converted to H.264 instead (slower, a very small quality change).' }];
  } else if (deepColour(source)) job.note = COLOUR_NOTE;
  return job;
}

// ───────────────────────── MKV to MP4 ─────────────────────────

export type MkvMode = 'auto' | 'reencode';
export function mkvToMp4Job(file: string, o: { mode: MkvMode; audio: 'first' | 'all'; subs: 'remove' | 'keep' }, probe: Probe | null): Job {
  if (o.mode !== 'auto' && o.mode !== 'reencode') throw new ToolError('Unknown conversion mode');
  if (o.audio !== 'first' && o.audio !== 'all') throw new ToolError('Unknown audio choice');
  if (o.subs !== 'remove' && o.subs !== 'keep') throw new ToolError('Unknown subtitle choice');
  const inputName = inputNameFor(file);
  const audioIn = probe ? probe.audio : [];
  const mapped = o.audio === 'all' ? audioIn : audioIn.slice(0, 1);

  // Subtitles: only text-based ones can live in an MP4. With no probe we try the first one and fall back without it.
  let subMaps: string[] = [];
  let note: string | undefined;
  if (o.subs === 'keep') {
    if (probe) {
      const text = probe.subtitle.map((s, i) => ({ i, ok: TEXT_SUBS.has(s.codec) })).filter((s) => s.ok);
      const left = probe.subtitle.length - text.length;
      subMaps = text.flatMap((s) => ['-map', `0:s:${s.i}`]);
      if (!probe.subtitle.length) note = 'This file has no subtitles to keep.';
      else if (!text.length) note = 'Its subtitles are image-based (for example from a Blu-ray), which MP4 cannot store, so they were left out.';
      else if (left) note = `${left} image-based subtitle track${left > 1 ? 's were' : ' was'} left out: MP4 can only store text subtitles.`;
    } else subMaps = ['-map', '0:s:0?'];
  }
  const withSubs = subMaps.length > 0;

  const audioMaps = o.audio === 'all' ? ['-map', '0:a?'] : ['-map', '0:a:0?'];
  const audioCodecs = (reencodeAll: boolean) => {
    if (!probe || reencodeAll || !mapped.length) return ['-c:a', 'aac', '-b:a', '160k'];
    return mapped.flatMap((a, j) => (MP4_COPY_AUDIO.has(a.codec) ? [`-c:a:${j}`, 'copy'] : [`-c:a:${j}`, 'aac', `-b:a:${j}`, '160k']));
  };
  const make = (copyVideo: boolean, subs: boolean, reencodeAudio: boolean): string[] => [
    '-i', inputName, '-map', '0:v:0', ...audioMaps, ...(subs ? subMaps : []),
    ...(copyVideo ? ['-c:v', 'copy', '-avoid_negative_ts', 'make_zero'] : X264),
    ...audioCodecs(reencodeAudio), ...(subs ? ['-c:s', 'mov_text'] : []), '-movflags', '+faststart', 'output.mp4',
  ];

  const source = probe?.video[0];
  const copyVideo = o.mode === 'auto' && source?.codec === 'h264' && plain8bit(source);
  const reencodeNote = 'A fast copy was not possible for this file, so it was converted to H.264 + AAC instead (slower).';
  const noSubsNote = 'The subtitles could not be stored in an MP4, so they were left out.';
  const fallbacks: Attempt[] = [];
  if (copyVideo) fallbacks.push({ args: make(false, withSubs, true), note: reencodeNote });
  if (withSubs) fallbacks.push({ args: make(false, false, true), note: copyVideo ? `${reencodeNote} ${noSubsNote}` : noSubsNote });
  const job: Job = { inputName, outputName: 'output.mp4', mime: MIME.mp4, args: make(copyVideo, withSubs, o.mode === 'reencode') };
  if (fallbacks.length) job.fallbacks = fallbacks;
  const notes = [note, !copyVideo && deepColour(source) ? COLOUR_NOTE : undefined].filter(Boolean);
  if (notes.length) job.note = notes.join(' ');
  return job;
}

// ───────────────────────── compress to a target size ─────────────────────────

export const TARGET_MIN_MB = 1;
export const TARGET_MAX_MB = 2000;
/** Share of the target the video may use: room for the MP4 container, rate-control drift and MB-versus-MiB differences. */
export const SIZE_SAFETY = 0.94;
const HEIGHT_CHOICES = ['auto', 'original', '1080', '720', '480', '360'] as const;

/**
 * Bit budget for a target size. The encoder is constrained (VBV) to `videoBps`, so the file cannot exceed
 * videoBps * (duration + 1 s of buffer) + audio, which is what the formula reserves.
 */
export function sizeBudget(targetMB: number, durationSeconds: number, hasAudio: boolean): { videoBps: number; audioBps: number } {
  const totalBits = targetMB * 1_000_000 * 8 * SIZE_SAFETY;
  const audioBps = !hasAudio ? 0 : totalBits / durationSeconds < 500_000 ? 64_000 : 96_000;
  const videoBps = Math.floor((totalBits - audioBps * durationSeconds) / (durationSeconds + 1));
  return { videoBps, audioBps };
}

/** Lower the picture size when there are too few bits per pixel for a sharp result. null = leave the size alone. */
export function autoHeight(videoBps: number): number | null {
  return videoBps < 250_000 ? 360 : videoBps < 600_000 ? 480 : videoBps < 1_500_000 ? 720 : null;
}

/** "Up to 720p" limits the SHORTER side (never enlarges), so a portrait phone video is not squeezed harder than a landscape one. */
const shortSideScale = (h: number) => `scale='if(gt(iw,ih),-2,min(iw,${h}))':'if(gt(iw,ih),min(ih,${h}),-2)'`;

const checkTarget = (mb: number) => {
  if (!Number.isFinite(mb) || mb < TARGET_MIN_MB || mb > TARGET_MAX_MB) throw new ToolError(`Enter a target size between ${TARGET_MIN_MB} and ${TARGET_MAX_MB} MB`);
};

export function targetSizeJob(file: string, o: { targetMB: number; height: string }, probe: Probe | null): Job {
  const inputName = inputNameFor(file);
  checkTarget(o.targetMB);
  if (!(HEIGHT_CHOICES as readonly string[]).includes(o.height)) throw new ToolError('Unknown size choice');
  const duration = probe?.durationSeconds ?? 0;
  if (!(duration > 0)) throw new ToolError('The length of this video could not be read, so a bit rate for the target size cannot be worked out. The regular “Compress video” tool does not need it.');
  const hasAudio = (probe?.audio.length ?? 0) > 0;
  const { videoBps, audioBps } = sizeBudget(o.targetMB, duration, hasAudio);
  if (videoBps < 100_000)
    throw new ToolError(`${o.targetMB} MB is too small for a video this long: it would leave only ${Math.max(0, Math.round(videoBps / 1000))} kb/s for the picture. Choose a bigger size or trim the video first.`);
  const height = o.height === 'auto' ? autoHeight(videoBps) : o.height === 'original' ? null : Number(o.height);
  const k = `${Math.floor(videoBps / 1000)}k`;
  const vf = height ? ['-vf', shortSideScale(height)] : [];
  return { inputName, outputName: 'output.mp4', mime: MIME.mp4,
    args: ['-i', inputName, '-map', '0:v:0', ...(hasAudio ? ['-map', '0:a:0'] : []),
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-maxrate', k, '-bufsize', k, '-pix_fmt', 'yuv420p', ...vf,
      ...(hasAudio ? ['-c:a', 'aac', '-b:a', `${audioBps / 1000}k`] : ['-an']), '-movflags', '+faststart', 'output.mp4'] };
}

// ───────────────────────── dispatch ─────────────────────────

const PROBE_TOOLS = new Set<ToolId>(['mov-to-mp4', 'mkv-to-mp4', 'compress-to-size']);
const oneOf = <T extends string>(v: string | undefined, allowed: readonly T[], what: string): T => {
  if (!allowed.includes(v as T)) throw new ToolError(`Unknown ${what}`);
  return v as T;
};

/** Validates the options now; the arguments for tools that must look inside the file are built after the probe. */
export function planJob(tool: ToolId, fileName: string, v: Record<string, string>): Job | ProbePlan {
  if (!PROBE_TOOLS.has(tool)) return buildJob(tool, fileName, v);
  const inputName = inputNameFor(fileName);
  switch (tool) {
    case 'mov-to-mp4': {
      const mode = oneOf(v.mode, ['compatible', 'keep'] as const, 'conversion mode');
      return { needsProbe: true, inputName, build: (p) => movToMp4Job(fileName, { mode }, p) };
    }
    case 'mkv-to-mp4': {
      const o = { mode: oneOf(v.mode, ['auto', 'reencode'] as const, 'conversion mode'), audio: oneOf(v.audio, ['first', 'all'] as const, 'audio choice'), subs: oneOf(v.subs, ['remove', 'keep'] as const, 'subtitle choice') };
      return { needsProbe: true, inputName, build: (p) => mkvToMp4Job(fileName, o, p) };
    }
    default: { // compress-to-size
      const targetMB = Number(v.targetMB);
      checkTarget(targetMB);
      const height = oneOf(v.height, HEIGHT_CHOICES, 'size choice');
      return { needsProbe: true, inputName, build: (p) => targetSizeJob(fileName, { targetMB, height }, p) };
    }
  }
}

export function buildJob(tool: ToolId, fileName: string, v: Record<string, string>): Job {
  switch (tool) {
    case 'video-to-mp3': return audioJob(fileName, { format: v.format as AudioFormat, kbps: Number(v.kbps) });
    case 'compress-video': return compressJob(fileName, { level: v.level as Level, maxHeight: v.maxHeight ? Number(v.maxHeight) : undefined });
    case 'convert-video': return convertJob(fileName, { format: v.format as VideoFormat });
    case 'trim-video': return trimJob(fileName, { start: v.start, end: v.end, precise: v.precise === 'precise' });
    case 'video-to-gif': return gifJob(fileName, { start: v.start, seconds: Number(v.seconds), width: Number(v.width), fps: Number(v.fps) });
    case 'resize-video': return resizeJob(fileName, { size: v.size, upscale: v.upscale === 'yes' });
    case 'audio-converter': return audioJob(fileName, { format: v.format as AudioFormat, kbps: Number(v.kbps) });
    default: throw new ToolError('Unknown tool');
  }
}
