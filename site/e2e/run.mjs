// End-to-end test: builds the site against a LOCAL copy of the ffmpeg core, then drives every tool in headless
// Chromium with real ffmpeg.wasm and verifies the downloaded results with ffprobe.
//   needs: ffmpeg + ffprobe on PATH (to make the test video / inspect outputs), and Chromium
//   env:   CHROMIUM_PATH=/path/to/chromium (optional; otherwise Playwright's own browser)
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync, readFileSync, readdirSync, existsSync, createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'e2e/out');
const dist = join(root, 'dist-e2e');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });

// 1) local ffmpeg core + build (the real build points at a CDN; hashes are verified either way)
const coreSrc = join(root, 'node_modules/@ffmpeg/core/dist/esm');
rmSync(join(root, 'public/ffmpeg-test'), { recursive: true, force: true });
mkdirSync(join(root, 'public/ffmpeg-test'), { recursive: true });
for (const f of ['ffmpeg-core.js', 'ffmpeg-core.wasm']) cpSync(join(coreSrc, f), join(root, 'public/ffmpeg-test', f));
let r = spawnSync('npx', ['astro', 'build', '--outDir', 'dist-e2e'], { cwd: root, stdio: 'inherit', env: { ...process.env, PUBLIC_FFMPEG_BASE: '/ffmpeg-test', PUBLIC_SITE_URL: 'http://127.0.0.1' } });
if (r.status !== 0) process.exit(1);

// 2) test video: 3 s, 640x480, H.264 + AAC, keyframe every second
const input = join(out, 'My test clip (1).mp4');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=duration=3:size=640x480:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=3',
  '-c:v', 'libx264', '-g', '25', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', input]);

const inputAudio = join(out, 'My song (1).mp3');
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=3', '-c:a', 'libmp3lame', '-b:a', '128k', inputAudio]);


// 2b) fixtures for the probe-based tools: real files with the awkward things phones and downloads contain
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const tv = ['-f', 'lavfi', '-i', 'testsrc2=size=640x480:rate=25'];
const tone = (hz) => ['-f', 'lavfi', '-i', `sine=frequency=${hz}:duration=3`];
const hevcMov = join(out, 'iPhone clip.mov');
ff(...tv, ...tone(440), '-t', '3', '-c:v', 'libx265', '-tag:v', 'hvc1', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', hevcMov);
const pcmMov = join(out, 'screen recording.mov');
ff(...tv, ...tone(440), '-t', '3', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'pcm_s16le', pcmMov);
const tenBitMov = join(out, 'hdr-ish 10bit.mov');
ff(...tv, ...tone(440), '-t', '3', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p10le', '-c:a', 'aac', tenBitMov);
const portrait = join(out, 'portrait phone.mp4'); // 540x960, like a phone held upright
ff('-f', 'lavfi', '-i', 'testsrc2=size=540x960:rate=25', ...tone(440), '-t', '3', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', portrait);
const srt = join(out, 'subs.srt');
writeFileSync(srt, '1\n00:00:00,000 --> 00:00:01,500\nHello subtitle\n\n2\n00:00:01,500 --> 00:00:03,000\nSecond line\n');
const mkvTwo = join(out, 'film two audio.mkv');
ff(...tv, ...tone(440), ...tone(880), '-i', srt, '-t', '3', '-map', '0', '-map', '1', '-map', '2', '-map', '3', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-c:s', 'srt', mkvTwo);
const mkvVorbis = join(out, 'film vorbis.mkv');
ff(...tv, ...tone(440), '-t', '3', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'libvorbis', mkvVorbis);
const mkvVp9 = join(out, 'film vp9.mkv');
ff(...tv, ...tone(440), '-t', '3', '-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-c:a', 'libopus', mkvVp9);
const noisy = join(out, 'noisy.mp4'); // ~3 MB, 8 s, busy picture: needs more bits than a 1 MB target allows
ff('-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=8', '-t', '8', '-vf', 'noise=alls=22:allf=t',
  '-c:v', 'libx264', '-b:v', '3M', '-maxrate', '3M', '-bufsize', '6M', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-c:a', 'aac', noisy);
const longClip = join(out, 'two hours.mp4'); // 2 hours of a tiny black picture: small file, very long
ff('-f', 'lavfi', '-i', 'color=black:size=64x64:rate=1', '-t', '7200', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', longClip);
const md5v = (f) => execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-map', '0:v:0', '-f', 'md5', '-']).toString().trim(); // identical = the picture was copied, not re-encoded
const streams = (p, type) => p.streams.filter((x) => x.codec_type === type);

// 3) static server
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.txt': 'text/plain', '.xml': 'application/xml' };
const server = createServer((req, res) => {
  let p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  let f = join(dist, p);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream' }); createReadStream(f).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise((ok) => server.once('listening', ok));
const base = `http://127.0.0.1:${server.address().port}`;

const probe = (file) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]).toString());
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
let failed = 0, n = 0;
const check = (name, ok, extra = '') => { n++; if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); };

async function newPage(slug) {
  const page = await browser.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  await page.goto(slug ? `${base}/${slug}/` : `${base}/`);
  return page;
}
/** Runs one tool; returns {file, name} of the downloaded result or {error}. */
async function runTool(page, opts, label, src = input) {
  await page.setInputFiles('[data-file]', src);
  await page.waitForSelector('[data-controls]:not(.hidden)');
  for (const [id, v] of Object.entries(opts)) {
    const el = await page.$(`[data-opt="${id}"]`);
    if ((await el.evaluate((e) => e.tagName)) === 'SELECT') await el.selectOption(v); else await el.fill(v);
  }
  await page.click('[data-run]');
  await page.waitForSelector('[data-result]:not(.hidden), [data-error]:not(.hidden)', { timeout: 240000 });
  if (await page.$('[data-error]:not(.hidden)')) return { error: await page.textContent('[data-error]') };
  const href = await page.getAttribute('[data-download]', 'href');
  const name = await page.getAttribute('[data-download]', 'download');
  const b64 = await page.evaluate(async (h) => { const b = new Uint8Array(await (await fetch(h)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); }, href);
  const file = join(out, `${label}-${name}`);
  writeFileSync(file, Buffer.from(b64, 'base64'));
  const text = await page.textContent('[data-result-text]');
  const note = (await page.$('[data-result-note]:not(.hidden)')) ? await page.textContent('[data-result-note]') : '';
  await page.click('[data-again]');
  return { file, name, text, note };
}
const stream = (p, type) => p.streams.find((s) => s.codec_type === type);

try {
  // ---- MOV to MP4 (probe-based: looks inside the file first)
  let page = await newPage('mov-to-mp4');
  let res = await runTool(page, { mode: 'compatible' }, 'mov-compat-hevc', hevcMov);
  if (res.error) check('mov compatible (HEVC)', false, res.error); else { const p = probe(res.file), v = stream(p, 'video');
    check('mov: HEVC becomes H.264 + AAC in an MP4 of the same size', v?.codec_name === 'h264' && v?.pix_fmt === 'yuv420p' && v?.width === 640 && stream(p, 'audio')?.codec_name === 'aac' && p.format.format_name.includes('mp4'), `${v?.codec_name} ${v?.width}x${v?.height}`);
    check('mov: download name keeps the original name', res.name === 'iPhone clip.mp4', res.name); }
  res = await runTool(page, { mode: 'keep' }, 'mov-keep-hevc', hevcMov);
  if (res.error) check('mov keep (HEVC)', false, res.error); else { const v = stream(probe(res.file), 'video');
    check('mov keep: HEVC is copied untouched (identical frames) and tagged hvc1', v?.codec_name === 'hevc' && v?.codec_tag_string === 'hvc1' && md5v(res.file) === md5v(hevcMov), `${v?.codec_name} ${v?.codec_tag_string}`); }
  res = await runTool(page, { mode: 'compatible' }, 'mov-compat-h264', pcmMov);
  if (res.error) check('mov compatible (H.264 + PCM)', false, res.error); else { const p = probe(res.file);
    check('mov: an H.264 video is only repackaged (identical frames) and PCM sound becomes AAC', md5v(res.file) === md5v(pcmMov) && stream(p, 'audio')?.codec_name === 'aac', stream(p, 'audio')?.codec_name); }
  res = await runTool(page, { mode: 'compatible' }, 'mov-10bit', tenBitMov);
  if (res.error) check('mov compatible (10-bit H.264)', false, res.error); else { const v = stream(probe(res.file), 'video');
    check('mov: 10-bit H.264 is converted to plain 8-bit (not copied) and the colour warning is shown', v?.codec_name === 'h264' && v?.pix_fmt === 'yuv420p' && md5v(res.file) !== md5v(tenBitMov) && /10-bit/.test(res.note), `${v?.pix_fmt} | ${res.note}`); }
  check('mov: no page errors', page.errors.length === 0, page.errors.join(' | ')); await page.close();

  // ---- MKV to MP4
  page = await newPage('mkv-to-mp4');
  res = await runTool(page, { mode: 'auto', audio: 'first', subs: 'remove' }, 'mkv-auto', mkvTwo);
  if (res.error) check('mkv auto', false, res.error); else { const p = probe(res.file);
    check('mkv auto: picture copied untouched, first sound only, no subtitles, MP4', md5v(res.file) === md5v(mkvTwo) && streams(p, 'audio').length === 1 && streams(p, 'subtitle').length === 0 && p.format.format_name.includes('mp4'), `${streams(p, 'audio').length} audio, ${streams(p, 'subtitle').length} subs`); }
  res = await runTool(page, { mode: 'auto', audio: 'all', subs: 'keep' }, 'mkv-all-subs', mkvTwo);
  if (res.error) check('mkv all audio + subtitles', false, res.error); else { const p = probe(res.file);
    check('mkv: all audio tracks and the text subtitles are kept (as mov_text)', streams(p, 'audio').length === 2 && streams(p, 'subtitle')[0]?.codec_name === 'mov_text', `${streams(p, 'audio').length} audio, ${streams(p, 'subtitle').map((x) => x.codec_name)}`); }
  res = await runTool(page, { mode: 'reencode', audio: 'first', subs: 'remove' }, 'mkv-reencode', mkvTwo);
  if (res.error) check('mkv re-encode', false, res.error); else { const v = stream(probe(res.file), 'video');
    check('mkv re-encode: really re-encoded to H.264 (different frames)', v?.codec_name === 'h264' && md5v(res.file) !== md5v(mkvTwo)); }
  res = await runTool(page, { mode: 'auto', audio: 'first', subs: 'remove' }, 'mkv-vorbis', mkvVorbis);
  if (res.error) check('mkv Vorbis', false, res.error); else { const p = probe(res.file);
    check('mkv: H.264 + Vorbis keeps the picture and converts only the sound to AAC', md5v(res.file) === md5v(mkvVorbis) && stream(p, 'audio')?.codec_name === 'aac', stream(p, 'audio')?.codec_name); }
  res = await runTool(page, { mode: 'auto', audio: 'first', subs: 'remove' }, 'mkv-vp9', mkvVp9);
  if (res.error) check('mkv VP9', false, res.error); else { const p = probe(res.file);
    check('mkv: VP9 + Opus becomes H.264 + AAC (MP4-friendly)', stream(p, 'video')?.codec_name === 'h264' && stream(p, 'audio')?.codec_name === 'aac'); }
  check('mkv: no page errors', page.errors.length === 0, page.errors.join(' | ')); await page.close();

  // ---- compress to a target size
  page = await newPage('compress-video-to-size');
  res = await runTool(page, { targetMB: '1', height: 'auto' }, 'size-1mb', noisy);
  if (res.error) check('target size 1 MB', false, res.error); else { const p = probe(res.file), bytes = statSync(res.file).size;
    check('target size: a 3 MB video fits under 1 MB without being gutted', bytes <= 1_000_000 && bytes >= 250_000 && stream(p, 'video')?.codec_name === 'h264' && stream(p, 'audio')?.codec_name === 'aac' && Math.abs(+p.format.duration - 8) < 0.6, `${bytes} bytes, ${(+p.format.duration).toFixed(2)} s`);
    check('target size: result text mentions the target and the name ends in -compressed', /1 MB/.test(res.text) && /-compressed\.mp4$/.test(res.name), res.text); }
  res = await runTool(page, { targetMB: '25', height: 'auto' }, 'size-25mb', input);
  if (res.error) check('target size already under', false, res.error); else
    check('target size: a video already under the target is told so', statSync(res.file).size < 25_000_000 && /already/i.test(res.text), res.text);
  res = await runTool(page, { targetMB: '1', height: 'auto' }, 'size-long', longClip);
  check('target size: a target that is too small for a 2-hour video is refused with advice', !!res.error && /too small/i.test(res.error) && /trim/i.test(res.error), res.error || 'no error');
  res = await runTool(page, { targetMB: '25', height: '360' }, 'size-portrait', portrait);
  if (res.error) check('target size portrait', false, res.error); else { const v = stream(probe(res.file), 'video');
    check('target size: "up to 360p" limits the shorter side, so a 540x960 portrait video becomes 360x640', v?.width === 360 && v?.height === 640, `${v?.width}x${v?.height}`); }
  res = await runTool(page, { targetMB: '25', height: '360' }, 'size-landscape', input);
  if (res.error) check('target size landscape', false, res.error); else { const v = stream(probe(res.file), 'video');
    check('target size: a landscape 640x480 video at "up to 360p" becomes 480x360', v?.width === 480 && v?.height === 360, `${v?.width}x${v?.height}`); }
  res = await runTool(page, { targetMB: '0', height: 'auto' }, 'size-zero', input);
  check('target size: 0 MB is refused', !!res.error && /between 1 and 2000/.test(res.error), res.error || 'no error');
  check('target size: no page errors', page.errors.length === 0, page.errors.join(' | ')); await page.close();

  // ---- IndexNow key file and affiliate guard (no browser conversion needed)
  const siteConfig = JSON.parse(readFileSync(join(root, 'site.config.json'), 'utf8'));
  const keyRes = await fetch(`${base}/${siteConfig.indexnowKey}.txt`);
  check('IndexNow: the key file is served at /<key>.txt with exactly the key', keyRes.status === 200 && (await keyRes.text()).trim() === siteConfig.indexnowKey);
  const prodDist = join(root, 'dist-e2e-prod');
  rmSync(prodDist, { recursive: true, force: true });
  const prodEnv = { ...process.env }; delete prodEnv.PUBLIC_SITE_URL; delete prodEnv.PUBLIC_NOINDEX; // as on a real deploy: the default URL comes from site.config.json
  const b2 = spawnSync('npx', ['astro', 'build', '--outDir', 'dist-e2e-prod'], { cwd: root, env: prodEnv, stdio: 'ignore' });
  const dry = spawnSync('node', ['scripts/indexnow.mjs', '--dist', 'dist-e2e-prod'], { cwd: root, env: prodEnv, encoding: 'utf8' });
  const sitemap = existsSync(join(prodDist, 'sitemap-0.xml')) ? readFileSync(join(prodDist, 'sitemap-0.xml'), 'utf8') : '';
  check('IndexNow: a dry run succeeds, says so, and sends nothing', b2.status === 0 && dry.status === 0 && /Dry run/.test(dry.stdout) && /Found \d+ URLs/.test(dry.stdout), (dry.stdout + dry.stderr).split('\n')[0]);
  check('sitemap: defaults to the address in site.config.json, never example.com', sitemap.includes(siteConfig.url) && !sitemap.includes('example.com'));
  check('IndexNow: the sitemap includes the three new tool pages', ['/mov-to-mp4/', '/mkv-to-mp4/', '/compress-video-to-size/'].every((u) => sitemap.includes(`${siteConfig.url}${u}`)));
  const noidx = spawnSync('node', ['scripts/indexnow.mjs', '--dist', 'dist-e2e-prod'], { cwd: root, env: { ...prodEnv, PUBLIC_NOINDEX: '1' }, encoding: 'utf8' });
  check('IndexNow: refuses a PUBLIC_NOINDEX=1 test build', noidx.status !== 0 && /noindex/i.test(noidx.stdout + noidx.stderr));
  const typo = spawnSync('node', ['scripts/indexnow.mjs', '--sumbit'], { cwd: root, env: prodEnv, encoding: 'utf8' });
  check('IndexNow: a mistyped option is an error, not a silent dry run', typo.status !== 0 && /unknown option/i.test(typo.stdout + typo.stderr));
  rmSync(prodDist, { recursive: true, force: true });
  const htmlFiles = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? htmlFiles(join(d, e.name)) : e.name.endsWith('.html') ? [join(d, e.name)] : []));
  const sponsored = htmlFiles(dist).filter((f) => /rel="[^"]*sponsored/.test(readFileSync(f, 'utf8')));
  check('affiliate: every page that has a sponsored link also labels it as an affiliate link', sponsored.every((f) => /affiliate/i.test(readFileSync(f, 'utf8'))), `${sponsored.length} pages have sponsored links`);
  for (const [slug, tool] of [['compress-video-to-size', 'Compress'], ['mov-to-mp4', 'MOV'], ['mkv-to-mp4', 'MKV']]) {
    const h = await (await fetch(`${base}/${slug}/`)).text();
    check(`${slug}: page has its own title, a canonical link and a FAQ`, new RegExp(tool).test((/<title>([^<]*)/.exec(h) ?? [])[1] ?? '') && h.includes(`rel="canonical" href="http://127.0.0.1/${slug}/"`) && /<details>/.test(h));
  }

  // ---- video to audio
  page = await newPage('video-to-mp3');
  for (const [fmt, codec] of [['mp3', 'mp3'], ['m4a', 'aac'], ['wav', 'pcm_s16le'], ['flac', 'flac'], ['ogg', 'vorbis']]) {
    const res = await runTool(page, { format: fmt, kbps: '192' }, `audio-${fmt}`);
    if (res.error) { check(`audio ${fmt}`, false, res.error); continue; }
    const p = probe(res.file);
    check(`audio ${fmt}: codec ${codec}, no video, ~3 s`, stream(p, 'audio')?.codec_name === codec && !stream(p, 'video') && Math.abs(+p.format.duration - 3) < 0.4, `${stream(p, 'audio')?.codec_name} ${(+p.format.duration).toFixed(2)}s`);
    check(`audio ${fmt}: safe download name`, res.name === `My test clip _1_.${fmt}`, res.name);
  }
  check('video-to-mp3: no page errors', page.errors.length === 0, page.errors.join(' | ')); await page.close();

  // ---- compress
  page = await newPage('compress-video');
  res = await runTool(page, { level: 'strong', maxHeight: '360' }, 'compress');
  if (res.error) check('compress', false, res.error); else { const p = probe(res.file);
    check('compress: H.264 + AAC, scaled down to 360p', stream(p, 'video')?.codec_name === 'h264' && stream(p, 'video')?.height === 360 && stream(p, 'audio')?.codec_name === 'aac', `${stream(p, 'video')?.width}x${stream(p, 'video')?.height}`);
    check('compress: download name has -compressed', /-compressed\.mp4$/.test(res.name), res.name); }
  res = await runTool(page, { level: 'light', maxHeight: '1080' }, 'compress-nodown');
  if (res.error) check('compress no-upscale', false, res.error); else check('compress: never upscales (480p stays 480p)', stream(probe(res.file), 'video')?.height === 480);
  check('compress: no page errors', page.errors.length === 0, page.errors.join(' | ')); await page.close();

  // ---- convert
  page = await newPage('convert-video');
  for (const [fmt, vcodec, fmtName] of [['mp4', 'h264', 'mp4'], ['webm', 'vp8', 'matroska,webm'], ['mkv', 'h264', 'matroska,webm'], ['mov', 'h264', 'mov,mp4'], ['avi', 'mpeg4', 'avi']]) {
    res = await runTool(page, { format: fmt }, `convert-${fmt}`);
    if (res.error) { check(`convert ${fmt}`, false, res.error); continue; }
    const p = probe(res.file);
    check(`convert ${fmt}: ${vcodec} in ${fmtName}`, stream(p, 'video')?.codec_name === vcodec && p.format.format_name.includes(fmtName.split(',')[0]), `${stream(p, 'video')?.codec_name} / ${p.format.format_name}`);
  }
  check('convert: no page errors', page.errors.length === 0, page.errors.join(' | ')); await page.close();

  // ---- trim
  page = await newPage('trim-video');
  res = await runTool(page, { start: '0', end: '2', precise: 'fast' }, 'trim-fast');
  if (res.error) check('trim fast', false, res.error); else { const p = probe(res.file); check('trim fast: ~2 s, stream copy keeps H.264', Math.abs(+p.format.duration - 2) < 0.7 && stream(p, 'video')?.codec_name === 'h264', `${(+p.format.duration).toFixed(2)}s`); }
  res = await runTool(page, { start: '0:01', end: '2.5', precise: 'precise' }, 'trim-precise');
  if (res.error) check('trim precise', false, res.error); else { const p = probe(res.file); check('trim precise: ~1.5 s', Math.abs(+p.format.duration - 1.5) < 0.25, `${(+p.format.duration).toFixed(2)}s`); }
  await page.setInputFiles('[data-file]', input); await page.waitForSelector('[data-controls]:not(.hidden)');
  check('trim: end time pre-filled from the video length', (await (await page.$('[data-opt="end"]')).inputValue()) === '3', await (await page.$('[data-opt="end"]')).inputValue());
  await (await page.$('[data-opt="end"]')).fill('0'); await page.click('[data-run]');
  await page.waitForSelector('[data-error]:not(.hidden)');
  check('trim: invalid range shows a friendly error', /after the start/.test(await page.textContent('[data-error]')));
  check('trim: no page errors', page.errors.length === 0, page.errors.join(' | ')); await page.close();

  // ---- gif
  page = await newPage('video-to-gif');
  res = await runTool(page, { start: '0', seconds: '2', width: '320', fps: '8' }, 'gif');
  if (res.error) check('gif', false, res.error); else { const p = probe(res.file); check('gif: GIF, 320 wide, ~2 s', stream(p, 'video')?.codec_name === 'gif' && stream(p, 'video')?.width === 320 && Math.abs(+p.format.duration - 2) < 0.4, `${stream(p, 'video')?.width}px ${(+p.format.duration).toFixed(2)}s`); }
  check('gif: no page errors', page.errors.length === 0, page.errors.join(' | ')); await page.close();


  // ---- resize
  page = await newPage('resize-video');
  res = await runTool(page, { size: '360', upscale: 'no' }, 'resize-360');
  if (res.error) check('resize 360', false, res.error); else { const v = stream(probe(res.file), 'video');
    check('resize: fits inside 640x360 keeping the shape (480x360)', v?.width === 480 && v?.height === 360, `${v?.width}x${v?.height}`);
    check('resize: download name has -resized', /-resized\.mp4$/.test(res.name), res.name); }
  res = await runTool(page, { size: 'vertical-1080', upscale: 'no' }, 'resize-vertical');
  if (res.error) check('resize vertical', false, res.error); else { const v = stream(probe(res.file), 'video');
    check('resize: a small video is not enlarged into a vertical box (stays 640x480)', v?.width === 640 && v?.height === 480, `${v?.width}x${v?.height}`); }
  res = await runTool(page, { size: '720', upscale: 'yes' }, 'resize-up');
  if (res.error) check('resize upscale', false, res.error); else { const v = stream(probe(res.file), 'video');
    check('resize: enlarging on request fits 1280x720 (960x720)', v?.width === 960 && v?.height === 720, `${v?.width}x${v?.height}`); }
  check('resize: no page errors', page.errors.length === 0, page.errors.join(' | ')); await page.close();

  // ---- audio converter (audio file in)
  page = await newPage('audio-converter');
  check('audio converter: drop box asks for an audio file', /audio file/.test(await page.textContent('[data-drop-title]')));
  for (const [fmt, codec] of [['wav', 'pcm_s16le'], ['flac', 'flac'], ['ogg', 'vorbis'], ['m4a', 'aac'], ['mp3', 'mp3']]) {
    res = await runTool(page, { format: fmt, kbps: '192' }, `audioconv-${fmt}`, inputAudio);
    if (res.error) { check(`audio converter ${fmt}`, false, res.error); continue; }
    const p = probe(res.file);
    check(`audio converter -> ${fmt}: ${codec}, ~3 s, safe name`, stream(p, 'audio')?.codec_name === codec && Math.abs(+p.format.duration - 3) < 0.4 && res.name === `My song _1_.${fmt}`, `${stream(p, 'audio')?.codec_name} ${(+p.format.duration).toFixed(2)}s ${res.name}`);
  }
  // privacy claim made in our guide: once the converter is loaded the tool needs no network
  await page.context().setOffline(true);
  res = await runTool(page, { format: 'flac', kbps: '192' }, 'offline', inputAudio);
  await page.context().setOffline(false);
  check('privacy claim: works with the network switched off after the converter has loaded', !res.error && !!res.file, res.error || '');
  check('audio converter: no page errors', page.errors.length === 0, page.errors.join(' | ')); await page.close();

  // ---- brand, contact and defaults in the built pages
  page = await newPage('');
  const home = await page.content();
  check('home: brand is Clipune, no analytics script, indexable', /Clipune/.test(await page.title()) && !/cloudflareinsights/.test(home) && !/name="robots" content="noindex"/.test(home) && !/FreeVideoKit/.test(home));
  await page.goto(`${base}/contact/`);
  check('contact page shows hello@nikshey.xyz', /hello@nikshey\.xyz/.test(await page.content()));
  await page.goto(`${base}/privacy/`);
  check('privacy page: no analytics section while analytics is off', !/Cloudflare Web Analytics/.test(await page.content()));
  await page.goto(`${base}/robots.txt`);
  check('robots.txt allows crawling and lists the sitemap', /Allow: \//.test(await page.textContent('body')) && /sitemap-index\.xml/.test(await page.textContent('body')));
  await page.close();

  // ---- cancel + integrity
  page = await newPage('compress-video');
  await page.setInputFiles('[data-file]', input); await page.waitForSelector('[data-controls]:not(.hidden)');
  await page.selectOption('[data-opt="level"]', 'strong'); await page.click('[data-run]');
  await page.waitForSelector('[data-cancel]:not(.hidden)'); await page.click('[data-cancel]');
  await page.waitForFunction(() => !document.querySelector('[data-run]').disabled, null, { timeout: 30000 });
  check('cancel: page is usable again and shows no error', (await page.$('[data-error]:not(.hidden)')) === null);
  res = await runTool(page, { level: 'medium', maxHeight: '' }, 'after-cancel');
  check('cancel: a new job works after cancelling', !res.error, res.error || '');
  await page.close();
} finally { await browser.close(); server.close(); rmSync(join(root, 'public/ffmpeg-test'), { recursive: true, force: true }); }
console.log(`\n${n - failed}/${n} passed`);
process.exit(failed ? 1 : 0);
