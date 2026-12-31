import { describe, expect, it } from 'vitest';
import { autoHeight, buildJob, isProbePlan, mkvToMp4Job, movToMp4Job, parseProbe, planJob, sizeBudget, targetSizeJob, ToolError, type Probe } from '../src/lib/tools';
import { h264PcmMov, h264VorbisMkv, hdrHevcMov, hevcMov, tenBitH264Mov, twoAudioSrtMkv, vp9OpusMkv } from './fixtures/probe-logs';

const P = (o: Partial<Probe>): Probe => ({ durationSeconds: 60, video: [{ codec: 'h264', width: 1920, height: 1080, fps: 30, pixFmt: 'yuv420p' }], audio: [{ codec: 'aac' }], subtitle: [], ...o });
/** "Up to 720p" caps the SHORTER side, so a portrait phone video is not squeezed harder than a landscape one. */
const shortSide = (h: number) => `scale='if(gt(iw,ih),-2,min(iw,${h}))':'if(gt(iw,ih),min(ih,${h}),-2)'`;
const has = (args: string[], ...seq: string[]) => args.some((_, i) => seq.every((s, j) => args[i + j] === s));

describe('parseProbe (real ffmpeg logs)', () => {
  it('reads an iPhone-style HEVC MOV', () => {
    expect(parseProbe(hevcMov)).toEqual({ durationSeconds: 3, video: [{ codec: 'hevc', width: 640, height: 480, fps: 25, pixFmt: 'yuv420p' }], audio: [{ codec: 'aac' }], subtitle: [] });
  });
  it('reads H.264 video with PCM audio', () => {
    const p = parseProbe(h264PcmMov);
    expect(p.video[0].codec).toBe('h264'); expect(p.audio).toEqual([{ codec: 'pcm_s16le' }]);
  });
  it('reads an MKV with two audio tracks and a text subtitle', () => {
    const p = parseProbe(twoAudioSrtMkv);
    expect(p.audio).toEqual([{ codec: 'aac' }, { codec: 'aac' }]); expect(p.subtitle).toEqual([{ codec: 'subrip' }]);
    expect(p.durationSeconds).toBeCloseTo(3.02, 2);
  });
  it('reads Vorbis audio and VP9 + Opus (size sits before "SAR")', () => {
    expect(parseProbe(h264VorbisMkv).audio).toEqual([{ codec: 'vorbis' }]);
    const p = parseProbe(vp9OpusMkv);
    expect(p.video[0]).toEqual({ codec: 'vp9', width: 640, height: 480, fps: 25, pixFmt: 'yuv420p' }); expect(p.audio).toEqual([{ codec: 'opus' }]);
  });
  it('reads the pixel format, which tells 8-bit from 10-bit (and HDR) video', () => {
    expect(parseProbe(tenBitH264Mov).video[0]).toMatchObject({ codec: 'h264', pixFmt: 'yuv420p10le' });
    expect(parseProbe(hdrHevcMov).video[0]).toMatchObject({ codec: 'hevc', pixFmt: 'yuv420p10le', width: 640 });
    expect(parseProbe('  Stream #0:0: Video: mpeg4, yuv420p, 320x240, 25 fps').video[0].pixFmt).toBe('yuv420p');
    expect(parseProbe('  Stream #0:0: Video: mpeg4').video[0].pixFmt).toBeNull();
  });
  it('returns an empty probe for text it cannot read, and ignores "Duration: N/A"', () => {
    expect(parseProbe('nothing useful here')).toEqual({ durationSeconds: null, video: [], audio: [], subtitle: [] });
    expect(parseProbe('  Duration: N/A, bitrate: N/A').durationSeconds).toBeNull();
  });
  it('does not count cover art as a video stream and accepts the older "(eng)" stream label', () => {
    const p = parseProbe('  Stream #0:0(eng): Audio: mp3, 44100 Hz, stereo, fltp, 128 kb/s\n  Stream #0:1: Video: mjpeg (Baseline), yuvj420p(pc), 500x500 [SAR 72:72 DAR 1:1], 90k tbr, 90k tbn (attached pic)');
    expect(p.audio).toEqual([{ codec: 'mp3' }]); expect(p.video).toEqual([]);
  });
});

describe('MOV to MP4', () => {
  it('compatible + H.264 source: repackages the picture, maps only picture and first sound, falls back to a re-encode with a note', () => {
    const j = movToMp4Job('clip.mov', { mode: 'compatible' }, P({}));
    expect(has(j.args, '-map', '0:v:0', '-map', '0:a:0?')).toBe(true);
    expect(has(j.args, '-c:v', 'copy')).toBe(true); expect(has(j.args, '-c:a', 'copy')).toBe(true);
    expect(j.outputName).toBe('output.mp4'); expect(j.args).toContain('+faststart');
    expect(j.fallbacks?.[0].args).toContain('libx264'); expect(j.fallbacks?.[0].note).toMatch(/H\.264/);
  });
  it('compatible + HEVC source: converts to H.264, nothing to fall back to', () => {
    const j = movToMp4Job('clip.mov', { mode: 'compatible' }, P({ video: [{ codec: 'hevc', width: 1920, height: 1080, fps: 30 }] }));
    expect(j.args).toContain('libx264'); expect(has(j.args, '-c:v', 'copy')).toBe(false); expect(j.fallbacks).toBeUndefined();
  });
  it('audio is copied only when it is AAC or MP3, otherwise converted to AAC', () => {
    expect(has(movToMp4Job('c.mov', { mode: 'compatible' }, P({ audio: [{ codec: 'pcm_s16le' }] })).args, '-c:a', 'aac')).toBe(true);
    expect(has(movToMp4Job('c.mov', { mode: 'compatible' }, P({ audio: [{ codec: 'mp3' }] })).args, '-c:a', 'copy')).toBe(true);
  });
  it('keep + HEVC: copies the picture and tags it hvc1 so Apple players accept it', () => {
    const j = movToMp4Job('c.mov', { mode: 'keep' }, P({ video: [{ codec: 'hevc', width: 1, height: 1, fps: 30 }] }));
    expect(has(j.args, '-c:v', 'copy')).toBe(true); expect(has(j.args, '-tag:v', 'hvc1')).toBe(true);
  });
  it('keep + H.264 does not add the hvc1 tag', () => expect(movToMp4Job('c.mov', { mode: 'keep' }, P({})).args).not.toContain('hvc1'));
  it('without a probe: compatible re-encodes with AAC audio, keep still copies', () => {
    const c = movToMp4Job('c.mov', { mode: 'compatible' }, null);
    expect(c.args).toContain('libx264'); expect(has(c.args, '-c:a', 'aac')).toBe(true);
    expect(has(movToMp4Job('c.mov', { mode: 'keep' }, null).args, '-c:v', 'copy')).toBe(true);
  });
  it('compatible + 10-bit H.264: not copied (it would not play on the devices this mode is for), converted to 8-bit', () => {
    const j = movToMp4Job('c.mov', { mode: 'compatible' }, parseProbe(tenBitH264Mov));
    expect(j.args).toContain('libx264'); expect(has(j.args, '-c:v', 'copy')).toBe(false); expect(j.note).toMatch(/10-bit/);
  });
  it('compatible + H.264 with an unknown pixel format is still copied (the fallback covers failures)', () => {
    expect(has(movToMp4Job('c.mov', { mode: 'compatible' }, P({ video: [{ codec: 'h264', width: 1, height: 1, fps: 25, pixFmt: null }] })).args, '-c:v', 'copy')).toBe(true);
  });
  it('compatible + HDR HEVC: converted to standard 8-bit and the user is warned that colours can look flatter', () => {
    const j = movToMp4Job('c.mov', { mode: 'compatible' }, parseProbe(hdrHevcMov));
    expect(j.args).toContain('libx264'); expect(j.note).toMatch(/10-bit/); expect(j.note).toMatch(/flatter/);
  });
  it('an ordinary 8-bit conversion has no colour warning, and keep mode (nothing is converted) has none either', () => {
    expect(movToMp4Job('c.mov', { mode: 'compatible' }, parseProbe(hevcMov)).note).toBeUndefined();
    expect(movToMp4Job('c.mov', { mode: 'keep' }, parseProbe(hdrHevcMov)).note).toBeUndefined();
  });
  it('rejects an unknown mode', () => expect(() => movToMp4Job('c.mov', { mode: 'x' as never }, null)).toThrow(ToolError));
});

describe('MKV to MP4', () => {
  const o = { mode: 'auto', audio: 'first', subs: 'remove' } as const;
  it('auto + H.264 + AAC: copies picture and first sound, no subtitles, falls back to a full re-encode', () => {
    const j = mkvToMp4Job('m.mkv', o, P({}));
    expect(has(j.args, '-map', '0:v:0', '-map', '0:a:0?')).toBe(true);
    expect(has(j.args, '-c:v', 'copy')).toBe(true); expect(has(j.args, '-c:a:0', 'copy')).toBe(true);
    expect(j.args.join(' ')).not.toMatch(/0:s|mov_text/);
    expect(j.fallbacks).toHaveLength(1); expect(j.fallbacks![0].args).toContain('libx264'); expect(j.fallbacks![0].note).toBeTruthy();
  });
  it('auto + H.264 + Vorbis: keeps the picture, converts only the sound to AAC', () => {
    const j = mkvToMp4Job('m.mkv', o, P({ audio: [{ codec: 'vorbis' }] }));
    expect(has(j.args, '-c:v', 'copy')).toBe(true); expect(has(j.args, '-c:a:0', 'aac')).toBe(true);
  });
  it('auto + VP9 (or any non-H.264 picture): re-encodes to H.264', () => {
    const j = mkvToMp4Job('m.mkv', o, P({ video: [{ codec: 'vp9', width: 1, height: 1, fps: 25 }], audio: [{ codec: 'opus' }] }));
    expect(j.args).toContain('libx264'); expect(has(j.args, '-c:v', 'copy')).toBe(false); expect(j.fallbacks).toBeUndefined();
  });
  it('all audio tracks: maps every track and chooses copy or AAC per track', () => {
    const j = mkvToMp4Job('m.mkv', { ...o, audio: 'all' }, P({ audio: [{ codec: 'aac' }, { codec: 'dts' }] }));
    expect(has(j.args, '-map', '0:a?')).toBe(true); expect(has(j.args, '-c:a:0', 'copy')).toBe(true); expect(has(j.args, '-c:a:1', 'aac')).toBe(true);
  });
  it('keep subtitles: maps text subtitles as mov_text; the last fallback drops them and says so', () => {
    const j = mkvToMp4Job('m.mkv', { ...o, subs: 'keep' }, P({ subtitle: [{ codec: 'subrip' }] }));
    expect(has(j.args, '-map', '0:s:0')).toBe(true); expect(has(j.args, '-c:s', 'mov_text')).toBe(true);
    const last = j.fallbacks![j.fallbacks!.length - 1];
    expect(last.args).not.toContain('mov_text'); expect(last.note).toMatch(/subtitles/i);
  });
  it('keep subtitles, picks only the text ones when a file has both kinds', () => {
    const j = mkvToMp4Job('m.mkv', { ...o, subs: 'keep' }, P({ subtitle: [{ codec: 'hdmv_pgs_subtitle' }, { codec: 'ass' }] }));
    expect(has(j.args, '-map', '0:s:1')).toBe(true); expect(has(j.args, '-map', '0:s:0')).toBe(false); expect(j.note).toMatch(/image-based/);
  });
  it('keep subtitles with only image-based ones: none are mapped and the user is told', () => {
    const j = mkvToMp4Job('m.mkv', { ...o, subs: 'keep' }, P({ subtitle: [{ codec: 'hdmv_pgs_subtitle' }] }));
    expect(j.args).not.toContain('mov_text'); expect(j.note).toMatch(/image-based/);
  });
  it('re-encode mode always uses H.264 + AAC', () => {
    const j = mkvToMp4Job('m.mkv', { ...o, mode: 'reencode' }, P({}));
    expect(j.args).toContain('libx264'); expect(has(j.args, '-c:v', 'copy')).toBe(false); expect(has(j.args, '-c:a', 'aac')).toBe(true);
  });
  it('auto + 10-bit H.264 is re-encoded to 8-bit instead of copied, with a colour note', () => {
    const j = mkvToMp4Job('m.mkv', o, parseProbe(tenBitH264Mov));
    expect(j.args).toContain('libx264'); expect(has(j.args, '-c:v', 'copy')).toBe(false); expect(j.note).toMatch(/10-bit/);
  });
  it('without a probe, auto picks the safe full re-encode', () => expect(mkvToMp4Job('m.mkv', o, null).args).toContain('libx264'));
  it('rejects unknown options', () => {
    expect(() => mkvToMp4Job('m.mkv', { ...o, mode: 'x' as never }, null)).toThrow(ToolError);
    expect(() => mkvToMp4Job('m.mkv', { ...o, audio: 'x' as never }, null)).toThrow(ToolError);
    expect(() => mkvToMp4Job('m.mkv', { ...o, subs: 'x' as never }, null)).toThrow(ToolError);
  });
});

describe('target size', () => {
  const maxrateK = (args: string[]) => Number(args[args.indexOf('-maxrate') + 1].replace('k', ''));
  it('the bit budget can never exceed the target (video incl. 1 s of encoder buffer, plus audio)', () => {
    for (const [mb, s] of [[25, 60], [8, 30], [100, 1200], [10, 7]] as const) {
      const { videoBps, audioBps } = sizeBudget(mb, s, true);
      expect((videoBps * (s + 1) + audioBps * s) / 8).toBeLessThanOrEqual(mb * 1_000_000 * 0.94 + 1);
    }
  });
  it('gives a sensible budget: 25 MB for one minute leaves about 3 Mbit/s for the picture', () => {
    const { videoBps, audioBps } = sizeBudget(25, 60, true);
    expect(videoBps).toBeGreaterThan(2_900_000); expect(videoBps).toBeLessThan(3_100_000); expect(audioBps).toBe(96_000);
  });
  it('uses thinner audio when the budget is tight, and none when there is no audio', () => {
    expect(sizeBudget(25, 600, true).audioBps).toBe(64_000);
    expect(sizeBudget(25, 60, false).audioBps).toBe(0);
  });
  it.each([[200_000, 360], [249_999, 360], [250_000, 480], [599_999, 480], [600_000, 720], [1_499_999, 720], [1_500_000, null], [8_000_000, null]])('autoHeight(%i) = %s', (bps, h) => expect(autoHeight(bps)).toBe(h));
  it('builds a constrained-quality H.264 job whose rate cap keeps the file under the target', () => {
    const j = targetSizeJob('v.mp4', { targetMB: 25, height: 'auto' }, P({}));
    expect(has(j.args, '-crf', '23')).toBe(true); expect(j.args[j.args.indexOf('-bufsize') + 1]).toBe(j.args[j.args.indexOf('-maxrate') + 1]);
    expect(has(j.args, '-c:a', 'aac', '-b:a', '96k')).toBe(true); expect(j.args).toContain('+faststart');
    expect((maxrateK(j.args) * 1000 * 61 + 96_000 * 60) / 8).toBeLessThanOrEqual(25_000_000);
    expect(j.args).not.toContain('-vf'); // 3 Mbit/s is enough for the original size
  });
  it('lowers the picture size automatically when bits are scarce, and honours an explicit choice', () => {
    expect(targetSizeJob('v.mp4', { targetMB: 20, height: 'auto' }, P({ durationSeconds: 600 })).args).toContain(shortSide(360));
    expect(targetSizeJob('v.mp4', { targetMB: 25, height: '720' }, P({})).args).toContain(shortSide(720));
    expect(targetSizeJob('v.mp4', { targetMB: 20, height: 'original' }, P({ durationSeconds: 600 })).args).not.toContain('-vf');
  });
  it('drops audio mapping when the video has no sound', () => {
    const j = targetSizeJob('v.mp4', { targetMB: 25, height: 'auto' }, P({ audio: [] }));
    expect(j.args).toContain('-an'); expect(j.args).not.toContain('0:a:0');
  });
  it('refuses a target that is too small for the length, and says what to do', () => {
    expect(() => targetSizeJob('v.mp4', { targetMB: 1, height: 'auto' }, P({ durationSeconds: 7200 }))).toThrow(/too small.*trim/i);
  });
  it('refuses when the length is unknown', () => {
    expect(() => targetSizeJob('v.mp4', { targetMB: 25, height: 'auto' }, null)).toThrow(/length/);
    expect(() => targetSizeJob('v.mp4', { targetMB: 25, height: 'auto' }, P({ durationSeconds: null }))).toThrow(/length/);
  });
  it('rejects silly sizes and unknown size choices', () => {
    for (const mb of [0, 0.5, 2001, NaN]) expect(() => targetSizeJob('v.mp4', { targetMB: mb, height: 'auto' }, P({}))).toThrow(ToolError);
    expect(() => targetSizeJob('v.mp4', { targetMB: 25, height: '999' }, P({}))).toThrow(ToolError);
  });
});

describe('planJob', () => {
  it('returns a ready job for tools that need no probe', () => {
    const j = planJob('trim-video', 'a.mp4', { start: '0', end: '5', precise: 'fast' });
    expect(isProbePlan(j)).toBe(false);
  });
  it('returns a probe plan for the three probe tools, and builds the job from the probe later', () => {
    const plan = planJob('mkv-to-mp4', 'My Film.mkv', { mode: 'auto', audio: 'first', subs: 'remove' });
    expect(isProbePlan(plan)).toBe(true);
    if (isProbePlan(plan)) { expect(plan.inputName).toBe('input.mkv'); expect(plan.build(P({})).outputName).toBe('output.mp4'); }
  });
  it('validates options immediately, before any file is read', () => {
    expect(() => planJob('mov-to-mp4', 'a.mov', { mode: 'x' })).toThrow(ToolError);
    expect(() => planJob('mkv-to-mp4', 'a.mkv', { mode: 'auto', audio: 'first', subs: 'x' })).toThrow(ToolError);
    expect(() => planJob('compress-to-size', 'a.mp4', { targetMB: 'abc', height: 'auto' })).toThrow(ToolError);
    expect(() => planJob('compress-to-size', 'a.mp4', { targetMB: '25', height: 'huge' })).toThrow(ToolError);
  });
  it('buildJob refuses probe tools: they must go through planJob', () => expect(() => buildJob('mov-to-mp4', 'a.mov', { mode: 'compatible' })).toThrow(ToolError));
});
