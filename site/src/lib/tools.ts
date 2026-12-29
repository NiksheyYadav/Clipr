/**
 * Pure builders that turn a tool + options into ffmpeg arguments.
 * No DOM, no ffmpeg import: everything here is unit-tested.
 */
export type ToolId = 'video-to-mp3' | 'compress-video' | 'convert-video' | 'trim-video' | 'video-to-gif' | 'resize-video' | 'audio-converter';

export interface Job {
  inputName: string;
  outputName: string;
  mime: string;
  args: string[];
  /** Tried when `args` fails (e.g. stream copy into a container that can't hold the codecs). */
  fallbackArgs?: string[];
}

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
      return { ...base, args: ['-i', inputName, '-c', 'copy', outputName], fallbackArgs: ['-i', inputName, ...x264, outputName] };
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
