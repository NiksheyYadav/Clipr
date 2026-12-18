export interface Guide { slug: string; title: string; description: string; body: string }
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
<p>You can do all of this for free in your browser with our <a href="/compress-video/">video compressor</a> and <a href="/trim-video/">video trimmer</a>. Your files are processed on your device and never uploaded.</p>`,
  },
  {
    slug: 'mp4-vs-mkv-vs-webm', title: 'MP4 vs MKV vs WebM: which video format should you use?',
    description: 'A plain-language comparison of MP4, MKV and WebM: compatibility, quality, file size and when to use each.',
    body: `<p>MP4, MKV and WebM are not different qualities of video. They are <em>containers</em>: boxes that hold a video stream, an audio stream and sometimes subtitles. The quality depends on the codec inside the box.</p>
<h2>MP4: the safe choice</h2><p>MP4 usually holds H.264 video and AAC audio and plays on nearly every phone, TV, game console and browser. If you are unsure, choose MP4.</p>
<h2>MKV: the flexible one</h2><p>MKV can hold almost any codec, many audio tracks and many subtitles. It is popular for archives and downloads. Some TVs and phones do not play it, and it is not supported in every editing program.</p>
<h2>WebM: built for the web</h2><p>WebM holds VP8 or VP9 video with Opus or Vorbis audio and is designed for websites. It is well supported in browsers but less so in video editors and on older devices.</p>
<h2>Changing container vs changing codec</h2><p>Moving the same streams from MKV to MOV, for example, is instant and loses nothing. Changing the codec means re-encoding, which takes longer and can lose a little quality.</p>
<p>Need to switch? Use the free <a href="/convert-video/">video converter</a>: it runs in your browser and never uploads your file.</p>`,
  },
];
