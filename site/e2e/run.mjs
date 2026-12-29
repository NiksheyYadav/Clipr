// End-to-end test: builds the site against a LOCAL copy of the ffmpeg core, then drives every tool in headless
// Chromium with real ffmpeg.wasm and verifies the downloaded results with ffprobe.
//   needs: ffmpeg + ffprobe on PATH (to make the test video / inspect outputs), and Chromium
//   env:   CHROMIUM_PATH=/path/to/chromium (optional; otherwise Playwright's own browser)
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, rmSync, writeFileSync, existsSync, createReadStream, statSync } from 'node:fs';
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
  await page.click('[data-again]');
  return { file, name };
}
const stream = (p, type) => p.streams.find((s) => s.codec_type === type);

try {
  // ---- video to audio
  let page = await newPage('video-to-mp3');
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
  let res = await runTool(page, { level: 'strong', maxHeight: '360' }, 'compress');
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
