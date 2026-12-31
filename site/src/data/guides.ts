export interface Guide { slug: string; title: string; description: string; body: string; /** Shows the affiliate disclosure above the article. Set it on any guide that contains an affiliate link. */ affiliate?: boolean }
export const GUIDES: Guide[] = [
  {
    slug: 'how-to-reduce-video-size', title: 'How to reduce a video’s file size without ruining it',
    description: 'Practical ways to make a video smaller for WhatsApp, email and upload limits: resolution, compression level, format and trimming.',
    body: `<p>Video files are big because they store thousands of images plus sound. Making one smaller always means throwing some information away, so the goal is to throw away the information people will not miss.</p>
<h2>1. Lower the resolution first</h2><p>A phone records at 1080p or 4K, but most people watch on a small screen. Going from 4K to 1080p, or 1080p to 720p, usually cuts the file by half or more with little visible difference on a phone.</p>
<h2>2. Raise the compression, a bit at a time</h2><p>Video compression is controlled by a quality value (often called CRF). A higher value gives a smaller file and more blur and blockiness. Try a medium setting first, check the result, and only go stronger if you still need to shrink it.</p>
<h2>3. Cut what you do not need</h2><p>Trimming the beginning and end is the only way to shrink a video with no quality loss at all. If a clip has a slow start or a long goodbye, trim it first.</p>
<h2>4. Pick a modern format</h2><p>MP4 with H.264 is understood by almost every device and compresses well. Older formats such as AVI are usually larger for the same quality.</p>
<h2>5. Know the limits</h2><p>Many apps have size caps. Check the limit, compress, and watch the result before sending it. If it still looks too soft, lower the resolution instead of compressing harder.</p>
<p>You can do all of this for free in your browser with our <a href="/compress-video/">video compressor</a>, or the <a href="/compress-video-to-size/">target-size compressor</a> when you need to stay under a specific number of megabytes and <a href="/trim-video/">video trimmer</a>. Your files are processed on your device and never uploaded.</p>`,
  },
  {
    slug: 'mp4-vs-mkv-vs-webm', title: 'MP4 vs MKV vs WebM: which video format should you use?',
    description: 'A plain-language comparison of MP4, MKV and WebM: compatibility, quality, file size and when to use each.',
    body: `<p>MP4, MKV and WebM are not different qualities of video. They are <em>containers</em>: boxes that hold a video stream, an audio stream and sometimes subtitles. The quality depends on the codec inside the box.</p>
<h2>MP4: the safe choice</h2><p>MP4 usually holds H.264 video and AAC audio and plays on nearly every phone, TV, game console and browser. If you are unsure, choose MP4.</p>
<h2>MKV: the flexible one</h2><p>MKV can hold almost any codec, many audio tracks and many subtitles. It is popular for archives and downloads. Some TVs and phones do not play it, and it is not supported in every editing program.</p>
<h2>WebM: built for the web</h2><p>WebM holds VP8 or VP9 video with Opus or Vorbis audio and is designed for websites. It is well supported in browsers but less so in video editors and on older devices.</p>
<h2>Changing container vs changing codec</h2><p>Moving the same streams from MKV to MOV, for example, is instant and loses nothing. Changing the codec means re-encoding, which takes longer and can lose a little quality.</p>
<p>Need to switch? Use the free <a href="/convert-video/">video converter</a>, or the <a href="/mkv-to-mp4/">MKV to MP4 converter</a> if you also want to choose audio tracks and subtitles: it runs in your browser and never uploads your file.</p>`,
  },

  {
    slug: 'how-to-extract-audio-from-a-video', title: 'How to extract the audio from a video (MP3, M4A, WAV or FLAC)',
    description: 'Save just the sound from a video file. Which audio format to pick, what bitrate to use, and how to do it privately in your browser.',
    body: `<p>A video file is two things stuck together: pictures and sound. “Extracting the audio” means keeping the sound and throwing the pictures away. People do it to turn a lecture into a podcast, keep a song from a concert clip, or save a voice recording that was filmed.</p>
<h2>Step 1: decide what you will do with the sound</h2>
<ul><li><strong>Listening on a phone or in a car:</strong> MP3 or M4A. Both are small and play everywhere.</li><li><strong>Editing or mixing later:</strong> WAV or FLAC, which keep every detail.</li><li><strong>Sharing a voice note:</strong> MP3 at a lower bitrate is plenty for speech.</li></ul>
<h2>Step 2: pick a quality</h2>
<p>For MP3 and M4A the quality is the <em>bitrate</em>, measured in kilobits per second. 128 kbps is fine for speech, 192 kbps is a good all-round choice for music, and 256–320 kbps is for people who want the most from a lossy format. WAV and FLAC have no bitrate setting because they are not lossy.</p>
<h2>Step 3: convert</h2>
<p>Open the <a href="/video-to-mp3/">Video to MP3</a> tool, choose your file, pick the format and quality, and press the button. Your video is processed inside your browser, so it is never uploaded.</p>
<h2>Good to know</h2>
<ul><li>You cannot make the sound better than it was in the video. A low-quality recording stays low quality, even as a 320 kbps MP3.</li><li>If the video has several audio tracks (for example two languages), tools usually take the first one.</li><li>Only extract audio from videos you own or have permission to use.</li></ul>`,
  },
  {
    slug: 'mp3-vs-aac-vs-flac-vs-wav', title: 'MP3 vs AAC vs FLAC vs WAV: which audio format should you use?',
    description: 'A plain-language comparison of the four most common audio formats: quality, file size, compatibility and when each makes sense.',
    body: `<p>Audio formats differ in two ways: whether they throw away information to save space (<em>lossy</em>) or keep everything (<em>lossless</em>), and how widely they are supported.</p>
<h2>MP3: the universal one</h2>
<p>MP3 is lossy and plays on practically every device made in the last twenty years. At 192 kbps or higher most people cannot tell it from the original in everyday listening. Choose it when compatibility matters most.</p>
<h2>AAC (M4A): a bit more efficient</h2>
<p>AAC is also lossy but usually sounds slightly better than MP3 at the same bitrate. It is usually stored in an .m4a file and is the standard on Apple devices and common on Android and in streaming apps.</p>
<h2>FLAC: lossless and smaller than WAV</h2>
<p>FLAC compresses audio without losing anything, typically to roughly half the size of the raw recording. It is popular for music collections and archives. Not every simple player supports it.</p>
<h2>WAV: raw and large</h2>
<p>WAV stores uncompressed sound. Files are big, but there is nothing to decode, which is why audio editors like it. It is a good format for working on audio, not for storing a library.</p>
<h2>Which one should you pick?</h2>
<table><thead><tr><th>You want…</th><th>Choose</th></tr></thead><tbody><tr><td>Plays anywhere</td><td>MP3</td></tr><tr><td>Small files, good quality</td><td>M4A (AAC)</td></tr><tr><td>Keep full quality for a collection</td><td>FLAC</td></tr><tr><td>Edit or mix the sound</td><td>WAV</td></tr></tbody></table>
<p>You can switch between them with the <a href="/audio-converter/">audio converter</a>. Remember that going from a lossy format to a lossless one only makes the file bigger: it cannot restore what was removed.</p>`,
  },
  {
    slug: 'how-to-trim-a-video-without-losing-quality', title: 'How to trim a video without losing quality (and why cuts are sometimes off)',
    description: 'Why trimming can be instant and lossless, why a cut may start a moment early, and when to use a precise cut instead.',
    body: `<p>Most video is stored as a series of <em>keyframes</em>, complete pictures, with the frames in between described as small changes from the previous one. This is what makes video files small, and it also explains how trimming works.</p>
<h2>Fast trim: copy, do not re-encode</h2>
<p>If you cut at a keyframe, a program can simply copy the part you want into a new file. Nothing is decoded or re-compressed, so it is very fast and there is no quality loss at all.</p>
<p>The catch: you can only start a copied clip on a keyframe. If you ask for a start time between two keyframes, the clip may begin a fraction of a second early (or the first moments may look wrong in some players).</p>
<h2>Precise trim: re-encode</h2>
<p>For a frame-exact cut, the video has to be decoded and compressed again. That is slower and every re-encode loses a tiny bit of quality, but the cut lands exactly where you asked.</p>
<h2>Which should you use?</h2>
<ul><li><strong>Removing the dead air at the start and end of a recording:</strong> fast trim.</li><li><strong>Cutting a precise moment, such as the exact second of a goal:</strong> precise trim.</li><li><strong>Sending a short clip somewhere with a size limit:</strong> trim first, then <a href="/compress-video/">compress</a>.</li></ul>
<h2>Try it</h2>
<p>The <a href="/trim-video/">video trimmer</a> offers both modes. Enter the start and end times (as seconds, 1:30, or 00:01:30.5), choose Fast or Precise, and download the clip. Your video is not uploaded.</p>`,
  },
  {
    slug: 'how-to-make-a-gif-from-a-video', title: 'How to make a good GIF from a video (and keep it small)',
    description: 'Pick the right moment, length, width and frame rate to make a smooth GIF that does not turn into a huge file.',
    body: `<p>GIF is an old format, and that is exactly why GIFs get big so quickly: each frame is stored almost like a separate picture, with at most 256 colours, and there is no sound. A few choices make a big difference.</p>
<h2>1. Keep it short</h2>
<p>Every second adds frames. Three to six seconds is a sweet spot for reactions and loops. If you need a longer moment, a small MP4 is a much better format.</p>
<h2>2. Choose a sensible width</h2>
<p>File size grows with the number of pixels. 480 pixels wide is plenty for chats and social posts. Use 320 for a tiny file and 640–800 only when detail matters.</p>
<h2>3. Pick the frame rate</h2>
<p>8–12 frames per second looks fine for most clips and keeps the size low. 15–20 is smoother but noticeably heavier.</p>
<h2>4. Choose the moment carefully</h2>
<p>Clips with a steady camera and a simple background compress best. Busy, shaky footage turns into a large, noisy GIF.</p>
<h2>5. Loop it</h2>
<p>A GIF that ends where it began feels seamless. Look for a moment with a natural repeat, like a wave or a bounce.</p>
<h2>Make one now</h2>
<p>Open the <a href="/video-to-gif/">video to GIF maker</a>, choose the file, set the start time and length, then pick width and frame rate. It builds a custom colour palette for the clip, which gives much better colours than a basic conversion, and it all happens in your browser.</p>`,
  },
  {
    slug: 'video-codecs-explained', title: 'Video codecs explained: H.264, H.265 (HEVC), VP9 and AV1',
    description: 'What a video codec is, how the common ones differ in size, quality and compatibility, and which to choose.',
    body: `<p>A <em>codec</em> is the method used to squeeze video into a small file. The file format (MP4, MKV, WebM) is just the box; the codec is how the pictures inside were compressed. Two MP4 files can use different codecs.</p>
<h2>H.264 (AVC): the safe default</h2>
<p>Introduced in the early 2000s and supported almost everywhere: phones, TVs, browsers, game consoles and editors. It is not the most efficient, but it is the one that “just plays”.</p>
<h2>H.265 (HEVC): smaller files, patchier support</h2>
<p>About the same quality as H.264 at a noticeably smaller size, and many recent phones record in it. It is less universal: some browsers and older devices cannot play it without extra support, and it comes with licensing complications.</p>
<h2>VP9: the web’s open codec</h2>
<p>An open codec developed by Google, used a lot in WebM files and by large video sites. Efficiency is similar to H.265. It is slower to encode.</p>
<h2>AV1: the newest</h2>
<p>An open, royalty-free codec that can beat the others on size, but encoding is slow and older hardware may not play it smoothly.</p>
<h2>How to choose</h2>
<ul><li>Sharing with anyone: <strong>H.264 in an MP4</strong>.</li><li>Saving space on your own devices: H.265 if everything you use supports it.</li><li>Publishing on the web: H.264 for compatibility, with WebM (VP9/AV1) as an optional extra.</li></ul>
<p>To change the codec you have to <em>re-encode</em> the video; changing only the container does not. Our <a href="/convert-video/">video converter</a> does both: MKV and MOV can be repackaged instantly when the contents fit, and MP4 conversion re-encodes to H.264.</p>`,
  },
  {
    slug: 'bitrate-resolution-and-frame-rate-explained', title: 'Bitrate, resolution and frame rate explained',
    description: 'Three numbers decide how a video looks and how big it is. Learn what each means and how to trade them off.',
    body: `<p>Whenever you compress or convert a video, three numbers matter. Understanding them lets you shrink a file without wrecking it.</p>
<h2>Resolution: how many pixels</h2>
<p>1920 × 1080 (“1080p”) is Full HD, 1280 × 720 is 720p and 3840 × 2160 is 4K. More pixels mean more detail and a bigger file. On a phone screen the difference between 1080p and 720p is small; on a big TV it is obvious.</p>
<h2>Frame rate: how many pictures per second</h2>
<p>Films use 24 frames per second (fps), much video uses 25 or 30, and 60 fps looks very smooth and is popular for sport and games. Doubling the frame rate roughly doubles the amount of data to store, although good compression softens that.</p>
<h2>Bitrate: how much data per second</h2>
<p>Bitrate is the amount of data used for each second of video, usually in megabits per second (Mbps). It is what actually decides the file size: <em>size ≈ bitrate × duration</em>. At the same resolution, a higher bitrate looks cleaner, a lower one gets blocky and blurry.</p>
<h2>How they interact</h2>
<ul><li>Lowering the resolution lets the same quality fit in a lower bitrate.</li><li>Trying to keep 4K at a tiny bitrate looks worse than a clean 720p at the same size.</li><li>Dropping from 60 to 30 fps is a quick way to save space if smoothness is not crucial.</li></ul>
<h2>In practice</h2>
<p>Our <a href="/compress-video/">compressor</a> uses a quality target (CRF) and lets the bitrate follow the content, and you can <a href="/resize-video/">resize</a> the picture first for the biggest saving.</p>`,
  },
  {
    slug: 'why-are-video-files-so-big', title: 'Why are video files so big, and what can you do about it?',
    description: 'What makes a video large, and the practical ways to reduce it: resolution, length, compression, frame rate and format.',
    body: `<p>A video is a long series of pictures plus sound. Even with clever compression, a few minutes of footage from a modern phone can take hundreds of megabytes.</p>
<h2>What makes a video big</h2>
<ol><li><strong>Length.</strong> Twice as long means about twice the size.</li><li><strong>Resolution.</strong> 4K has four times the pixels of 1080p.</li><li><strong>Frame rate.</strong> 60 fps has twice the pictures of 30 fps.</li><li><strong>Compression settings.</strong> Phones favour speed and quality over small size when recording.</li><li><strong>Detail and motion.</strong> A shaky, busy scene needs more data than a still talking head.</li></ol>
<h2>What you can do</h2>
<ul><li><strong>Trim</strong> the parts you do not need. It costs no quality: <a href="/trim-video/">trim a video</a>.</li><li><strong>Lower the resolution</strong> to what the screen needs: <a href="/resize-video/">resize a video</a>.</li><li><strong>Compress</strong> with a modern codec: <a href="/compress-video/">compress a video</a>.</li><li><strong>Remove the audio track</strong> if you do not need it (it is a small saving but real for long files).</li></ul>
<h2>What does not help</h2>
<p>Zipping a video barely shrinks it, because it is already compressed. Renaming a file to another extension does not change the contents. And converting to a different container (for example MP4 to MKV) usually changes the size by almost nothing.</p>
<h2>A rule of thumb</h2>
<p>Resize first, then compress, then trim: that order gets the biggest saving for the least visible loss.</p>`,
  },
  {
    slug: 'how-to-convert-mov-to-mp4', title: 'How to convert MOV to MP4 (iPhone videos on Windows, Android and the web)',
    description: 'Why iPhone videos are MOV files, why they sometimes will not play elsewhere, and how to convert them to MP4.',
    body: `<p>If you have ever sent a video from an iPhone to a Windows PC or an Android phone and it would not play, or showed only sound, you have met the MOV problem.</p>
<h2>What is MOV?</h2>
<p>MOV is Apple’s container format. It can hold many kinds of video, and iPhones often record in the newer, more efficient HEVC (H.265) codec. MOV itself is fine; the trouble is usually the HEVC video inside, which some computers and browsers cannot play without extra software.</p>
<h2>Two ways to fix it</h2>
<ol><li><strong>Change the phone setting.</strong> In the Camera settings choose the most compatible format. Future videos will use H.264 and play almost anywhere.</li><li><strong>Convert existing files to MP4.</strong> MP4 with H.264 is the format almost every device understands.</li></ol>
<h2>Convert in your browser</h2>
<p>Use the <a href="/mov-to-mp4/">MOV to MP4 converter</a>: choose your MOV file, select <strong>MP4</strong> and convert. Because HEVC has to be turned into H.264, the video is re-encoded, which takes longer than a simple repackage, and files from the phone can be large, so try a short clip first.</p>
<h2>Tips</h2>
<ul><li>Vertical videos keep their orientation.</li><li>If the file is huge, use the <a href="/compress-video/">compressor</a> after converting, or <a href="/resize-video/">resize</a> to 1080p.</li><li>Your videos are processed on your own device, which matters for personal footage.</li></ul>`,
  },
  {
    slug: 'why-wont-my-video-play', title: 'Why won’t my video play? Containers, codecs and how to fix it',
    description: 'The common reasons a video shows black, has no sound, or will not open, and how to fix each by converting it.',
    body: `<p>“This file cannot be played” almost always comes down to one thing: your player does not understand either the <em>container</em> or the <em>codec</em> of the file.</p>
<h2>Container versus codec</h2>
<p>The container (MP4, MKV, MOV, AVI, WebM) is the box. Inside are separate streams: video compressed with one codec, audio compressed with another. A player has to support the box <em>and</em> every codec inside.</p>
<h2>Common symptoms</h2>
<ul><li><strong>Sound but black screen:</strong> the player supports the audio codec but not the video codec (often H.265/HEVC or AV1 on an older device).</li><li><strong>Picture but no sound:</strong> the reverse, often an unusual audio codec such as DTS or Dolby.</li><li><strong>Will not open at all:</strong> an unsupported container, or a damaged file (a download that did not finish, for instance).</li><li><strong>Stutters:</strong> the device can decode it, but too slowly. Lower the resolution or use a more common codec.</li></ul>
<h2>The fix that works most often</h2>
<p>Convert to <strong>MP4 with H.264 video and AAC audio</strong>. The <a href="/convert-video/">video converter</a> produces exactly that when you choose MP4. If the problem is the sound only, the <a href="/video-to-mp3/">audio extractor</a> can save it separately.</p>
<h2>If it still fails</h2>
<p>Try another player first (a good free player handles most formats). If the conversion reports an error, the file may be incomplete or damaged and needs to be downloaded or exported again.</p>`,
  },
  {
    slug: 'is-it-safe-to-convert-videos-online', title: 'Is it safe to convert videos online? Browser-based vs upload converters',
    description: 'What happens to your files on typical online converters, and why a converter that runs in your browser is the more private choice.',
    body: `<p>Most “online converters” work by uploading your file to their server, converting it there, and letting you download the result. That is convenient, but it has consequences for personal videos.</p>
<h2>What can go wrong with upload converters</h2>
<ul><li><strong>Your file leaves your device.</strong> Family videos, screen recordings with passwords visible, or work footage now sit on someone else’s server.</li><li><strong>You depend on their promises.</strong> A policy may say files are deleted after a few hours, but you cannot check.</li><li><strong>Limits and queues.</strong> Servers cost money, so free tiers cap file size and make you wait.</li><li><strong>Risky sites.</strong> Some converter sites are full of misleading buttons or push downloads you did not ask for.</li></ul>
<h2>How a browser-based converter is different</h2>
<p>Here the conversion engine (FFmpeg compiled to WebAssembly) is downloaded to your browser once, and your file is processed inside the tab. The file is never sent anywhere. That is why we can offer it without file-size queues or sign-ups.</p>
<h2>How to check for yourself</h2>
<ol><li>Open your browser’s developer tools (F12) and look at the Network tab while you convert.</li><li>With a browser-based tool you will see the converter being downloaded, but your video will not appear as an upload.</li><li>You can even switch your internet off after the page and converter have loaded and the tool still works.</li></ol>
<h2>Limits to know</h2>
<p>Your own device does the work, so huge files can be slow or run out of memory, especially on phones. For everyday clips, though, it is both private and fast enough. Try the <a href="/compress-video/">video compressor</a> and watch the network tab for yourself.</p>`,
  },
  {
    slug: 'how-to-resize-a-video', title: 'How to resize a video: aspect ratios, sizes and what to pick',
    description: 'Understand aspect ratios (16:9, 9:16, 1:1), how resizing works without stretching, and which size to choose for your purpose.',
    body: `<p>Resizing a video sounds simple but there is one trap: if you change the width and height independently, the picture gets squashed or stretched. The way around it is to keep the <em>aspect ratio</em>.</p>
<h2>Common aspect ratios</h2>
<ul><li><strong>16:9</strong> (landscape): TVs, computers and most online video.</li><li><strong>9:16</strong> (vertical): phone-first short videos and stories.</li><li><strong>1:1</strong> (square): some feeds and profile clips.</li><li><strong>4:5</strong> (portrait): a popular feed shape on some social apps.</li></ul>
<p>Apps update their recommended sizes from time to time, so check the current guidance of the platform you are posting to.</p>
<h2>Scale to fit, do not stretch</h2>
<p>The <a href="/resize-video/">video resizer</a> fits your video inside the size you choose. A 16:9 video resized into a vertical box becomes a smaller 16:9 picture that fits the width, rather than being distorted. To fill a vertical frame, you would need to crop in an editor.</p>
<h2>Picking a size</h2>
<ul><li><strong>1080p:</strong> a good default for sharing.</li><li><strong>720p:</strong> a big saving in size with little loss on phone screens.</li><li><strong>480p or 360p:</strong> for tiny files, slow connections or quick previews.</li></ul>
<h2>Do not enlarge</h2>
<p>Making a small video bigger does not create detail; it just makes it blurry and heavier. That is why the resizer leaves smaller videos alone unless you ask it to enlarge.</p>`,
  },
  {
    slug: 'how-to-convert-audio-files', title: 'How to convert audio files (WAV to MP3, FLAC to MP3 and more)',
    description: 'When and how to convert between audio formats, what you gain and lose, and how to choose the quality setting.',
    body: `<p>You might need to convert audio because a device will not play a format, a file is too large to send, or an editor wants WAV. The rules are simple once you know the difference between lossy and lossless.</p>
<h2>Lossless to lossy: saves space</h2>
<p>WAV or FLAC to MP3 or M4A shrinks the file a lot. Some detail is permanently discarded, but at 192 kbps and above it is hard to notice in normal listening. Keep your original if you might want the full quality later.</p>
<h2>Lossy to lossless: only bigger</h2>
<p>MP3 to WAV or FLAC makes a larger file, but it cannot bring back what the MP3 removed. It is useful only when a program requires WAV or FLAC.</p>
<h2>Lossy to lossy: avoid if you can</h2>
<p>MP3 to M4A or OGG compresses already-compressed audio again, and quality drops a little each time. If you have the original, convert from that instead.</p>
<h2>Quality settings</h2>
<ul><li><strong>128 kbps:</strong> speech, podcasts, small files.</li><li><strong>192 kbps:</strong> a balanced choice for music.</li><li><strong>256–320 kbps:</strong> the highest quality for a lossy format.</li></ul>
<h2>Do it in your browser</h2>
<p>The <a href="/audio-converter/">audio converter</a> handles MP3, M4A, WAV, FLAC and OGG. Choose a file, the format and the quality, then download the result. The file is processed on your device and never uploaded. For the sound of a video, use <a href="/video-to-mp3/">Video to MP3</a>.</p>`,
  },
];
