import { describe, expect, it } from 'vitest';
import { audioJob, buildJob, compressJob, resizeJob, convertJob, gifJob, inputNameFor, outputFileName, parseTime, ToolError, trimJob } from '../src/lib/tools';

describe('names', () => {
  it('uses a safe virtual input name', () => {
    expect(inputNameFor('My Holiday (1).MP4')).toBe('input.mp4');
    expect(inputNameFor('../../etc/passwd')).toBe('input.bin');
    expect(inputNameFor('noext')).toBe('input.bin');
  });
  it('makes a safe download name', () => {
    expect(outputFileName('My Holiday (1).mp4', 'mp3')).toBe('My Holiday _1_.mp3');
    expect(outputFileName('../../x/..\\evil.mov', 'mp4', '-small')).not.toMatch(/[\\/]/);
    expect(outputFileName('', 'gif')).toBe('video.gif');
    expect(outputFileName('à é 日本.mp4', 'mp3')).toBe('à é 日本.mp3');
  });
});

describe('parseTime', () => {
  it.each([['12', 12], ['83.5', 83.5], ['1:30', 90], ['01:02:03.5', 3723.5], [' 0:05 ', 5]])('%s', (t, s) => expect(parseTime(t as string)).toBe(s));
  it.each(['', 'abc', '-1', '1:2:3:4', '1:', ':30', '1e3'])('rejects %j', (t) => expect(parseTime(t)).toBeNull());
});

describe('audio', () => {
  it('mp3 uses libmp3lame at the chosen bitrate and drops video', () => {
    const j = audioJob('a.mp4', { format: 'mp3', kbps: 192 });
    expect(j.args).toEqual(['-i', 'input.mp4', '-vn', '-c:a', 'libmp3lame', '-b:a', '192k', 'output.mp3']);
    expect(j.mime).toBe('audio/mpeg');
  });
  it.each([['m4a', 'aac'], ['wav', 'pcm_s16le'], ['flac', 'flac'], ['ogg', 'libvorbis']] as const)('%s -> %s', (f, c) =>
    expect(audioJob('a.mov', { format: f, kbps: 128 }).args).toContain(c));
  it('rejects unknown formats', () => expect(() => audioJob('a.mp4', { format: 'exe' as never, kbps: 1 })).toThrow(ToolError));
});

describe('compress', () => {
  it('higher level = higher crf, yuv420p and faststart for wide compatibility', () => {
    const crf = (l: 'light' | 'medium' | 'strong') => compressJob('a.mp4', { level: l }).args[compressJob('a.mp4', { level: l }).args.indexOf('-crf') + 1];
    expect([crf('light'), crf('medium'), crf('strong')]).toEqual(['26', '28', '32']);
    const a = compressJob('a.mp4', { level: 'medium' }).args;
    expect(a).toContain('yuv420p'); expect(a).toContain('+faststart');
  });
  it('only scales down, never up', () => {
    expect(compressJob('a.mp4', { level: 'medium', maxHeight: 720 }).args).toContain("scale=-2:'min(ih,720)'");
    expect(compressJob('a.mp4', { level: 'medium' }).args).not.toContain('-vf');
  });
  it('rejects an unknown level', () => expect(() => compressJob('a.mp4', { level: 'x' as never })).toThrow(ToolError));
});

describe('convert', () => {
  it('mkv/mov copy streams first and fall back to a re-encode', () => {
    for (const f of ['mkv', 'mov'] as const) {
      const j = convertJob('a.avi', { format: f });
      expect(j.args).toContain('copy'); expect(j.fallbacks?.[0].args).toContain('libx264');
    }
  });
  it('mp4 re-encodes, webm uses VP8+Vorbis, avi uses mpeg4+mp3', () => {
    expect(convertJob('a.mkv', { format: 'mp4' }).args).toContain('libx264');
    expect(convertJob('a.mp4', { format: 'webm' }).args).toEqual(expect.arrayContaining(['libvpx', 'libvorbis']));
    expect(convertJob('a.mp4', { format: 'avi' }).args).toEqual(expect.arrayContaining(['mpeg4', 'libmp3lame']));
  });
  it('rejects unknown formats', () => expect(() => convertJob('a.mp4', { format: 'exe' as never })).toThrow(ToolError));
});

describe('trim', () => {
  it('fast mode copies streams and uses a duration (-t), not -to', () => {
    const j = trimJob('clip.mp4', { start: '0:10', end: '0:25', precise: false });
    expect(j.args).toEqual(['-ss', '10', '-i', 'input.mp4', '-t', '15', '-c', 'copy', '-avoid_negative_ts', 'make_zero', 'output.mp4']);
    expect(j.args).not.toContain('-to');
  });
  it('keeps the original container in fast mode', () => expect(trimJob('a.webm', { start: '0', end: '3', precise: false }).outputName).toBe('output.webm'));
  it('precise mode re-encodes', () => expect(trimJob('a.mkv', { start: '1', end: '3', precise: true }).args).toContain('libx264'));
  it('validates times', () => {
    expect(() => trimJob('a.mp4', { start: 'x', end: '3', precise: false })).toThrow(ToolError);
    expect(() => trimJob('a.mp4', { start: '5', end: '5', precise: false })).toThrow(/after/);
    expect(() => trimJob('a.mp4', { start: '9', end: '2', precise: false })).toThrow(/after/);
  });
});

describe('gif', () => {
  it('uses a palette for good colours and loops forever', () => {
    const j = gifJob('a.mp4', { start: '2', seconds: 5, width: 480, fps: 12 });
    expect(j.args.join(' ')).toContain('palettegen'); expect(j.args.join(' ')).toContain('paletteuse');
    expect(j.args).toEqual(expect.arrayContaining(['-loop', '0', 'output.gif']));
  });
  it('limits length', () => {
    expect(() => gifJob('a.mp4', { start: '0', seconds: 0, width: 480, fps: 12 })).toThrow(ToolError);
    expect(() => gifJob('a.mp4', { start: '0', seconds: 31, width: 480, fps: 12 })).toThrow(ToolError);
  });
});

describe('resize', () => {
  it('fits inside the box, keeps even sizes, and never enlarges by default', () => {
    const a = resizeJob('a.mp4', { size: '720', upscale: false }).args;
    expect(a).toContain("scale='min(1280,iw)':'min(720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2");
    expect(a).toEqual(expect.arrayContaining(['libx264', 'yuv420p', '+faststart']));
  });
  it('can enlarge when asked', () => expect(resizeJob('a.mp4', { size: '1080', upscale: true }).args).toContain('scale=1920:1080:force_original_aspect_ratio=decrease:force_divisible_by=2'));
  it('has vertical and square presets for social video', () => {
    expect(resizeJob('a.mp4', { size: 'vertical-1080', upscale: false }).args.join(' ')).toContain('min(1080,iw)');
    expect(resizeJob('a.mp4', { size: 'square-1080', upscale: false }).args.join(' ')).toContain('min(1080,ih)');
  });
  it('rejects unknown sizes', () => expect(() => resizeJob('a.mp4', { size: '99', upscale: false })).toThrow(ToolError));
});

describe('buildJob dispatch', () => {
  it('routes each tool', () => {
    expect(buildJob('video-to-mp3', 'a.mp4', { format: 'mp3', kbps: '128' }).outputName).toBe('output.mp3');
    expect(buildJob('compress-video', 'a.mp4', { level: 'light', maxHeight: '' }).outputName).toBe('output.mp4');
    expect(buildJob('convert-video', 'a.mp4', { format: 'mkv' }).outputName).toBe('output.mkv');
    expect(buildJob('trim-video', 'a.mp4', { start: '0', end: '2', precise: 'fast' }).outputName).toBe('output.mp4');
    expect(buildJob('video-to-gif', 'a.mp4', { start: '0', seconds: '3', width: '320', fps: '10' }).outputName).toBe('output.gif');
    expect(buildJob('resize-video', 'a.mp4', { size: '480', upscale: 'no' }).outputName).toBe('output.mp4');
    expect(buildJob('audio-converter', 'song.wav', { format: 'flac', kbps: '192' }).args).toEqual(['-i', 'input.wav', '-vn', '-c:a', 'flac', 'output.flac']);
    expect(() => buildJob('nope' as never, 'a.mp4', {})).toThrow(ToolError);
  });
});
