import type { ToolId } from '../lib/tools';

export interface Option {
  id: string; label: string; type: 'select' | 'text' | 'number'; default: string;
  choices?: { value: string; label: string }[]; hint?: string;
}
export interface Tool {
  id: ToolId; slug: string; name: string; short: string; title: string; description: string; h1: string; intro: string;
  fileKind: 'video' | 'audio'; accept: string; options: Option[]; cta: string; steps: string[]; tips: string[]; faq: { q: string; a: string }[]; related: ToolId[];
}

const bitrates = [{ value: '128', label: '128 kbps (small)' }, { value: '192', label: '192 kbps (good)' }, { value: '256', label: '256 kbps (high)' }, { value: '320', label: '320 kbps (best)' }];
const times = 'Use seconds (90) or minutes:seconds (1:30)';

export const TOOLS: Tool[] = [
  {
    id: 'video-to-mp3', slug: 'video-to-mp3', name: 'Video to MP3', short: 'Pull the audio out of any video as MP3, M4A, WAV, FLAC or OGG.',
    title: 'Video to MP3 Converter: Extract Audio Online, Free & Private',
    description: 'Convert any video to MP3, M4A, WAV, FLAC or OGG in your browser. Free, no upload, no sign-up: your file never leaves your device.',
    h1: 'Video to MP3 converter', intro: 'Extract the audio track from a video and save it as an MP3 or another audio format. The conversion runs inside your browser, so your video is never uploaded to a server.',
    fileKind: 'video', accept: 'video/*,audio/*,.mkv,.avi,.mov,.flv,.wmv,.m4v,.3gp,.ts', cta: 'Extract audio',
    options: [
      { id: 'format', label: 'Audio format', type: 'select', default: 'mp3', choices: [{ value: 'mp3', label: 'MP3 (works everywhere)' }, { value: 'm4a', label: 'M4A / AAC' }, { value: 'wav', label: 'WAV (uncompressed)' }, { value: 'flac', label: 'FLAC (lossless)' }, { value: 'ogg', label: 'OGG Vorbis' }] },
      { id: 'kbps', label: 'Quality', type: 'select', default: '192', choices: bitrates, hint: 'Ignored for WAV and FLAC, which are lossless.' },
    ],
    steps: ['Choose a video file or drop it on the box above.', 'Pick the audio format and quality.', 'Press “Extract audio” and wait for the progress bar to finish.', 'Download your audio file.'],
    tips: ['MP3 at 192 kbps is a good balance of size and quality for music and speech.', 'Choose FLAC or WAV if you plan to edit the audio later: they keep every detail.', 'A lecture or podcast recorded as video can be much smaller as 128 kbps MP3.'],
    faq: [
      { q: 'Is my video uploaded anywhere?', a: 'No. The conversion runs on your own device using WebAssembly. The video stays in your browser’s memory and is gone when you close the tab.' },
      { q: 'Which video formats are supported?', a: 'MP4, MOV, MKV, AVI, WebM, FLV, WMV, 3GP and most others that FFmpeg can read.' },
      { q: 'Why is the first conversion slower?', a: 'The first time, your browser downloads the converter (about 32 MB). It is cached afterwards, so later conversions start immediately.' },
      { q: 'Can I convert very large files?', a: 'Files up to about 500 MB work on most computers. Phones have less memory, so very large files may fail there.' },
    ],
    related: ['audio-converter', 'convert-video', 'trim-video'],
  },
  {
    id: 'compress-video', slug: 'compress-video', name: 'Compress video', short: 'Make a video file much smaller for WhatsApp, email or uploads.',
    title: 'Compress Video Online: Reduce File Size Free, No Upload',
    description: 'Shrink video file size in your browser with H.264 compression. Free, private, no upload: ideal for WhatsApp, email and upload limits.',
    h1: 'Compress video', intro: 'Reduce the size of a video so it fits a messaging app, an email or an upload limit. Compression happens in your browser, so the original never leaves your device.',
    fileKind: 'video', accept: 'video/*,.mkv,.avi,.mov,.flv,.wmv,.m4v,.3gp,.ts', cta: 'Compress video',
    options: [
      { id: 'level', label: 'Compression', type: 'select', default: 'medium', choices: [{ value: 'light', label: 'Light: best quality, bigger file' }, { value: 'medium', label: 'Medium: balanced (recommended)' }, { value: 'strong', label: 'Strong: smallest file' }] },
      { id: 'maxHeight', label: 'Maximum height', type: 'select', default: '', choices: [{ value: '', label: 'Keep original size' }, { value: '1080', label: '1080p' }, { value: '720', label: '720p (good for phones)' }, { value: '480', label: '480p (small)' }, { value: '360', label: '360p (tiny)' }], hint: 'Lowering the height shrinks the file the most. Videos are never enlarged.' },
    ],
    steps: ['Choose your video.', 'Pick a compression level and, if you like, a maximum height.', 'Press “Compress video”. Longer videos take longer.', 'Compare the sizes and download the smaller file.'],
    tips: ['Going from 1080p to 720p usually saves more space than any other setting.', 'Screen recordings and talking-head videos compress very well; busy action footage compresses less.', 'Compression is lossy: keep your original if it matters.'],
    faq: [
      { q: 'How much smaller will my video get?', a: 'It depends on the video. Phone footage often shrinks by 50–80% at the medium setting; videos that are already compressed shrink less.' },
      { q: 'Will quality drop?', a: 'A little, by design. Light keeps quality high, Strong trades some detail for a much smaller file.' },
      { q: 'Why is it slow?', a: 'Your own computer does all the work inside the browser, without a server. Compressing a few minutes of video can take several minutes on a slow device.' },
      { q: 'Is it private?', a: 'Yes. Nothing is uploaded; the video stays on your device.' },
    ],
    related: ['compress-to-size', 'resize-video', 'convert-video'],
  },
  {
    id: 'convert-video', slug: 'convert-video', name: 'Convert video', short: 'Convert between MP4, WebM, MKV, MOV and AVI.',
    title: 'Video Converter: MP4, WebM, MKV, MOV, AVI Online (Free, Private)',
    description: 'Convert video between MP4, WebM, MKV, MOV and AVI in your browser. Free, no upload and no watermark.',
    h1: 'Video converter', intro: 'Change a video to MP4, WebM, MKV, MOV or AVI. When the streams already fit the new container the conversion is instant and lossless; otherwise it is re-encoded. Everything runs in your browser.',
    fileKind: 'video', accept: 'video/*,.mkv,.avi,.mov,.flv,.wmv,.m4v,.3gp,.ts', cta: 'Convert video',
    options: [
      { id: 'format', label: 'Convert to', type: 'select', default: 'mp4', choices: [{ value: 'mp4', label: 'MP4 (H.264): plays everywhere' }, { value: 'webm', label: 'WebM (VP8): for the web' }, { value: 'mkv', label: 'MKV: flexible container' }, { value: 'mov', label: 'MOV: Apple / editing' }, { value: 'avi', label: 'AVI: legacy players' }] },
    ],
    steps: ['Choose your video.', 'Select the format you need.', 'Press “Convert video”.', 'Download the converted file.'],
    tips: ['MP4 with H.264 plays on virtually every phone, TV and browser.', 'MKV and MOV usually finish in seconds because the video is only repackaged, not re-encoded.', 'Converting never improves quality: start from the best original you have.'],
    faq: [
      { q: 'What is the difference between MP4, MKV and WebM?', a: 'They are containers that hold video and audio. MP4 is the most compatible, MKV is flexible and holds almost anything, and WebM is designed for the web.' },
      { q: 'Does converting reduce quality?', a: 'Repackaging into MKV or MOV does not. Converting to MP4, WebM or AVI re-encodes the video, which can lose a little detail.' },
      { q: 'Is there a watermark or a time limit?', a: 'No watermark. The only limit is your device’s memory, which handles files up to about 500 MB on most computers.' },
      { q: 'Is my file uploaded?', a: 'No. It is processed locally in your browser.' },
    ],
    related: ['mov-to-mp4', 'mkv-to-mp4', 'compress-video'],
  },
  {
    id: 'trim-video', slug: 'trim-video', name: 'Trim video', short: 'Cut a video to the part you want, fast and without re-encoding.',
    title: 'Trim & Cut Video Online: Free, Fast, No Upload',
    description: 'Cut a video to a start and end time in your browser. Fast mode needs no re-encoding. Free and private: your file never leaves your device.',
    h1: 'Trim video', intro: 'Keep only the part of a video you need. Fast mode copies the video without re-encoding, so it finishes in seconds. Precise mode re-encodes for frame-accurate cuts.',
    fileKind: 'video', accept: 'video/*,.mkv,.avi,.mov,.flv,.wmv,.m4v,.3gp,.ts', cta: 'Trim video',
    options: [
      { id: 'start', label: 'Start time', type: 'text', default: '0', hint: times },
      { id: 'end', label: 'End time', type: 'text', default: '10', hint: times + '. Filled in with the video length when you pick a file.' },
      { id: 'precise', label: 'Cut mode', type: 'select', default: 'fast', choices: [{ value: 'fast', label: 'Fast: no re-encoding (may start a moment early)' }, { value: 'precise', label: 'Precise: exact cut (slower)' }] },
    ],
    steps: ['Choose your video.', 'Enter the start and end time of the part to keep.', 'Choose Fast or Precise mode.', 'Press “Trim video” and download the clip.'],
    tips: ['Fast mode can only cut at keyframes, so the clip may begin a fraction of a second early. Use Precise if that matters.', 'To remove the middle of a video, trim the two parts you want to keep separately.', 'Times can be written as 90, 1:30 or 00:01:30.5.'],
    faq: [
      { q: 'Why does the fast cut start slightly early?', a: 'Without re-encoding, a video can only be cut where a full frame (keyframe) exists. Precise mode re-encodes and cuts exactly.' },
      { q: 'Does trimming reduce quality?', a: 'Fast mode does not change quality at all. Precise mode re-encodes with high-quality settings.' },
      { q: 'Is the video uploaded?', a: 'No. Everything runs on your device.' },
      { q: 'What time formats can I use?', a: 'Seconds (90), minutes:seconds (1:30) or hours:minutes:seconds (00:01:30.5).' },
    ],
    related: ['video-to-gif', 'compress-video', 'convert-video'],
  },
  {
    id: 'video-to-gif', slug: 'video-to-gif', name: 'Video to GIF', short: 'Turn a moment of a video into a looping GIF.',
    title: 'Video to GIF Maker: Create GIFs Online, Free & Private',
    description: 'Make a GIF from any video in your browser. Choose the start, length, size and frame rate. Free, no watermark, no upload.',
    h1: 'Video to GIF maker', intro: 'Turn a short moment of a video into a looping GIF. Choose where it starts, how long it lasts and how big it is. Nothing is uploaded: the GIF is made on your device.',
    fileKind: 'video', accept: 'video/*,.mkv,.avi,.mov,.flv,.wmv,.m4v,.3gp,.ts', cta: 'Make GIF',
    options: [
      { id: 'start', label: 'Start time', type: 'text', default: '0', hint: times },
      { id: 'seconds', label: 'Length (seconds)', type: 'number', default: '5', hint: 'Between 1 and 30 seconds. Shorter GIFs are smaller.' },
      { id: 'width', label: 'Width', type: 'select', default: '480', choices: [{ value: '320', label: '320 px (small)' }, { value: '480', label: '480 px (balanced)' }, { value: '640', label: '640 px' }, { value: '800', label: '800 px (large)' }] },
      { id: 'fps', label: 'Frame rate', type: 'select', default: '12', choices: [{ value: '8', label: '8 fps (smallest)' }, { value: '12', label: '12 fps (balanced)' }, { value: '15', label: '15 fps' }, { value: '20', label: '20 fps (smoothest)' }] },
    ],
    steps: ['Choose your video.', 'Set where the GIF starts and how long it is.', 'Pick the size and frame rate.', 'Press “Make GIF” and download it.'],
    tips: ['GIFs get large quickly: keep them short, narrow and at 10–12 fps unless you need smooth motion.', 'Pick a moment with little camera shake for a cleaner, smaller GIF.', 'For long clips, an MP4 is far smaller than a GIF.'],
    faq: [
      { q: 'Why is my GIF so big?', a: 'GIF is an old format with poor compression. Reduce the length, width or frame rate to make it smaller.' },
      { q: 'Does the GIF have a watermark?', a: 'No watermark.' },
      { q: 'Is my video uploaded?', a: 'No. The GIF is created locally in your browser.' },
      { q: 'How long can a GIF be?', a: 'This tool allows up to 30 seconds. Short loops of 3–6 seconds work best.' },
    ],
    related: ['trim-video', 'compress-video', 'convert-video'],
  },
  {
    id: 'resize-video', slug: 'resize-video', name: 'Resize video', short: 'Change a video to 1080p, 720p, 480p, vertical or square without cropping.',
    title: 'Resize Video Online: 1080p, 720p, 480p, Vertical 9:16 & Square (Free, Private)',
    description: 'Resize a video to 1080p, 720p, 480p, 360p, vertical 9:16 or square in your browser. Keeps the aspect ratio. Free, no upload, no watermark.',
    h1: 'Resize video', intro: 'Make a video smaller (or larger) by fitting it inside a size you choose: 1080p, 720p, 480p, 360p, or a vertical or square frame for social apps. The picture is scaled, never stretched or cropped, and everything runs in your browser.',
    fileKind: 'video', accept: 'video/*,.mkv,.avi,.mov,.flv,.wmv,.m4v,.3gp,.ts', cta: 'Resize video',
    options: [
      { id: 'size', label: 'Fit inside', type: 'select', default: '720', choices: [
        { value: '2160', label: '4K: up to 3840 × 2160' }, { value: '1080', label: '1080p: up to 1920 × 1080' }, { value: '720', label: '720p: up to 1280 × 720' },
        { value: '480', label: '480p: up to 854 × 480' }, { value: '360', label: '360p: up to 640 × 360' },
        { value: 'vertical-1080', label: 'Vertical 9:16: up to 1080 × 1920' }, { value: 'square-1080', label: 'Square 1:1: up to 1080 × 1080' }],
        hint: 'The video is scaled to fit inside this size. Nothing is cropped or stretched.' },
      { id: 'upscale', label: 'Smaller videos', type: 'select', default: 'no', choices: [{ value: 'no', label: 'Leave as they are (never enlarge)' }, { value: 'yes', label: 'Enlarge to the chosen size' }], hint: 'Enlarging does not add detail; it only makes the picture bigger.' },
    ],
    steps: ['Choose your video.', 'Pick the size to fit inside.', 'Decide whether smaller videos should be enlarged (usually not).', 'Press “Resize video” and download the result.'],
    tips: ['Resizing to a smaller height is one of the most effective ways to cut file size.', 'A vertical or square size does not crop a landscape video: it shrinks it to fit. Use a video editor if you want to crop to fill the frame.', 'The result is an MP4 (H.264 + AAC), which plays almost everywhere.'],
    faq: [
      { q: 'Will the video be cropped or stretched?', a: 'No. It is scaled to fit inside the size you choose and keeps its original proportions, so one side may be smaller than the box.' },
      { q: 'Why not exactly 1920 × 1080?', a: 'Because the proportions are kept. A video that is not 16:9 ends up slightly narrower or shorter than the box. Sizes are also rounded to even numbers, which video formats require.' },
      { q: 'Does resizing reduce quality?', a: 'Making a video smaller loses detail you could not see at the smaller size anyway. The result is re-encoded with high-quality settings.' },
      { q: 'Is my video uploaded?', a: 'No. It is processed on your device.' },
    ],
    related: ['compress-video', 'convert-video', 'trim-video'],
  },
  {
    id: 'audio-converter', slug: 'audio-converter', name: 'Audio converter', short: 'Convert audio between MP3, M4A, WAV, FLAC and OGG.',
    title: 'Audio Converter: MP3, WAV, FLAC, M4A, OGG Online (Free, Private)',
    description: 'Convert audio files between MP3, WAV, FLAC, M4A and OGG in your browser. Choose the quality. Free, no upload and no sign-up.',
    h1: 'Audio converter', intro: 'Convert a sound file from one audio format to another: for example WAV to MP3, FLAC to MP3, or M4A to WAV. Pick the format and quality; the conversion happens on your device and nothing is uploaded.',
    fileKind: 'audio', accept: 'audio/*,video/*,.mp3,.wav,.flac,.ogg,.oga,.opus,.m4a,.aac,.wma,.aiff,.aif,.amr', cta: 'Convert audio',
    options: [
      { id: 'format', label: 'Convert to', type: 'select', default: 'mp3', choices: [{ value: 'mp3', label: 'MP3 (works everywhere)' }, { value: 'm4a', label: 'M4A / AAC' }, { value: 'wav', label: 'WAV (uncompressed)' }, { value: 'flac', label: 'FLAC (lossless)' }, { value: 'ogg', label: 'OGG Vorbis' }] },
      { id: 'kbps', label: 'Quality', type: 'select', default: '192', choices: bitrates, hint: 'Ignored for WAV and FLAC, which keep full quality.' },
    ],
    steps: ['Choose an audio file (or drop it on the box).', 'Select the format you need and the quality.', 'Press “Convert audio”.', 'Download the converted file.'],
    tips: ['Converting a lossy file (like MP3) to a lossless one (WAV, FLAC) makes the file bigger but cannot bring back quality that is already gone.', 'Going from FLAC or WAV to MP3 at 192–320 kbps is a good way to save space for listening.', 'Re-encoding a lossy file to another lossy format loses a little more quality each time: keep your original.'],
    faq: [
      { q: 'Which format should I choose?', a: 'MP3 for maximum compatibility, M4A (AAC) for good quality at small sizes on Apple and Android devices, FLAC for lossless archives, WAV for editing, and OGG for open-source players.' },
      { q: 'Does converting reduce quality?', a: 'Converting to a lossy format (MP3, M4A, OGG) removes some detail by design. Higher bitrates keep more. WAV and FLAC are lossless.' },
      { q: 'Can I convert the sound of a video?', a: 'Yes, this tool also accepts video files and keeps just the audio. The Video to MP3 page is made for that.' },
      { q: 'Is my file uploaded?', a: 'No. It is converted locally in your browser.' },
    ],
    related: ['video-to-mp3', 'trim-video', 'convert-video'],
  },
  {
    id: 'mov-to-mp4', slug: 'mov-to-mp4', name: 'MOV to MP4', short: 'Turn iPhone and Mac MOV videos into MP4 files that play everywhere.',
    title: 'MOV to MP4 Converter for iPhone Videos: Free, Private, No Upload',
    description: 'Convert MOV to MP4 in your browser. Handles iPhone HEVC videos: make the most compatible H.264 file or keep the original quality. Free, no upload.',
    h1: 'MOV to MP4 converter',
    intro: 'MOV is the container Apple devices record into, and many Windows PCs, Android phones, TVs and websites are fussy about it. This converter looks inside your video first. If the picture is already H.264 it is simply repackaged as an MP4 in seconds, with no quality loss. If it is HEVC (what iPhones record by default) you choose: convert it to H.264 for the best compatibility, or keep the original quality untouched. It all happens in your browser, so your video is never uploaded.',
    fileKind: 'video', accept: 'video/quicktime,video/*,.mov,.mp4,.m4v', cta: 'Convert to MP4',
    options: [
      { id: 'mode', label: 'How to convert', type: 'select', default: 'compatible', choices: [{ value: 'compatible', label: 'Most compatible: H.264 (recommended)' }, { value: 'keep', label: 'Keep original quality: no re-encoding' }],
        hint: 'Most compatible makes an H.264 file that plays almost everywhere; an HEVC video then takes longer and the file gets bigger. Keep original quality is instant, but an HEVC video may not play on older devices.' },
    ],
    steps: ['Choose your MOV file (from an iPhone, an iPad or a Mac).', 'Pick “Most compatible” unless you want the original video left untouched.', 'Press “Convert to MP4”.', 'Download the MP4.'],
    tips: [
      'A video that is already H.264 is only repackaged, so it converts in seconds without losing quality.',
      'Converting HEVC to H.264 makes the file larger. If the result is too big, send it through the video compressor or the “compress to a target size” tool.',
      'Only the main picture and the first audio track are kept. The extra tracks phones add (for example timing or metadata tracks) are left out, because MP4 cannot store them.',
      'If the video plays fine on your own devices and you only need an .mp4 file, “Keep original quality” is the quickest choice.',
    ],
    faq: [
      { q: 'Why won’t my iPhone video play on Windows or Android?', a: 'iPhones record HEVC (H.265) inside a MOV file by default. Some computers, browsers and older devices cannot play HEVC without extra software. Converting to an H.264 MP4 solves that.' },
      { q: 'Is MOV to MP4 lossless?', a: 'It is when the picture is already H.264: it is only moved into a new file. Converting HEVC to H.264 re-encodes the picture with high-quality settings, which can lose a very small amount of detail.' },
      { q: 'What does “Keep original quality” do?', a: 'It never re-encodes the picture. An HEVC video stays HEVC and is tagged so Apple devices recognise it. Many modern devices play it, but an older PC or TV may not: choose “Most compatible” if you are unsure.' },
      { q: 'What happens to the sound?', a: 'The first audio track is kept. AAC and MP3 sound is copied as it is; other kinds, such as the uncompressed sound in some recordings, are converted to AAC.' },
      { q: 'Can I convert long videos?', a: 'Files up to about 500 MB work on most computers. Converting HEVC to H.264 is the slow case, because your own device does the work: short clips finish much faster.' },
      { q: 'Is my video uploaded?', a: 'No. The conversion runs on your device and the video never leaves it.' },
    ],
    related: ['convert-video', 'compress-to-size', 'resize-video'],
  },
  {
    id: 'mkv-to-mp4', slug: 'mkv-to-mp4', name: 'MKV to MP4', short: 'Convert MKV to MP4, choose audio tracks and keep text subtitles.',
    title: 'MKV to MP4 Converter: Keep Audio Tracks & Subtitles (Free, Private)',
    description: 'Convert MKV to MP4 in your browser. Instant when the video is already H.264, choose your audio tracks, keep text subtitles. Free, no upload.',
    h1: 'MKV to MP4 converter',
    intro: 'MKV can hold almost anything, but many TVs, phones and editors only play MP4. This tool checks what is inside your MKV and does the least work needed: H.264 video is copied untouched, AAC or MP3 sound is copied, and only the parts an MP4 cannot hold well (such as Vorbis, Opus, DTS or FLAC sound, or HEVC and VP9 video) are converted. You choose which audio tracks to keep and whether to keep text subtitles. Everything runs in your browser and nothing is uploaded.',
    fileKind: 'video', accept: 'video/x-matroska,video/*,.mkv,.webm', cta: 'Convert to MP4',
    options: [
      { id: 'mode', label: 'How to convert', type: 'select', default: 'auto', choices: [{ value: 'auto', label: 'Automatic: fast, converts only what MP4 cannot hold (recommended)' }, { value: 'reencode', label: 'Always re-encode to H.264 + AAC (slower)' }],
        hint: 'Automatic keeps the picture as it is when it is H.264. Choose re-encode if the result will not play on your device.' },
      { id: 'audio', label: 'Audio tracks', type: 'select', default: 'first', choices: [{ value: 'first', label: 'First audio track only' }, { value: 'all', label: 'All audio tracks' }], hint: 'Files with several languages usually list the main one first.' },
      { id: 'subs', label: 'Subtitles', type: 'select', default: 'remove', choices: [{ value: 'remove', label: 'Remove subtitles' }, { value: 'keep', label: 'Keep text subtitles (switch them on in the player)' }],
        hint: 'MP4 can only store text subtitles. Image-based ones (for example from a Blu-ray) are left out, and you are told if that happens.' },
    ],
    steps: ['Choose your MKV file.', 'Leave “Automatic” selected unless the result does not play on your device.', 'Choose which audio tracks and subtitles to keep.', 'Press “Convert to MP4” and download the result.'],
    tips: [
      'A typical MKV with H.264 video and AAC sound converts in seconds, because nothing is re-encoded.',
      'Sound that MP4 players handle badly (Vorbis, Opus, DTS, FLAC and similar) is converted to AAC, which is quick; the picture is left alone.',
      'Soft subtitles are stored as a separate track. Many players show them, but not all do, and fancy styling from ASS subtitles is simplified.',
      'To make the picture itself H.264 for an old TV or phone, choose “Always re-encode”.',
    ],
    faq: [
      { q: 'Why is the conversion so fast?', a: 'If your MKV already holds H.264 video, the picture is copied into the MP4 without being re-encoded. That takes seconds and loses no quality.' },
      { q: 'What happens to my subtitles?', a: 'Text subtitles (such as SRT, ASS or WebVTT) can be kept as soft subtitles that you switch on in the player. Image-based subtitles from discs cannot be stored in an MP4, so they are left out and the tool tells you. To keep those visible you would have to burn them into the picture, which this tool does not do.' },
      { q: 'Will the MP4 play on my TV or iPhone?', a: 'H.264 video with AAC sound plays on nearly everything. In Automatic mode, HEVC, VP9 and similar video is converted to H.264 for that reason; if something still will not play, try “Always re-encode”.' },
      { q: 'Can I keep several audio tracks?', a: 'Yes: choose “All audio tracks”. Each track is copied if it is AAC or MP3 and converted to AAC otherwise.' },
      { q: 'How big a file can I convert?', a: 'Files up to about 500 MB work on most computers; phones have less memory. Copying is much lighter than re-encoding.' },
      { q: 'Is my video uploaded?', a: 'No. It is processed on your device and never leaves it.' },
    ],
    related: ['mov-to-mp4', 'convert-video', 'compress-video'],
  },
  {
    id: 'compress-to-size', slug: 'compress-video-to-size', name: 'Compress to target size', short: 'Shrink a video to fit a size limit, such as 8, 16 or 25 MB.',
    title: 'Compress Video to a Target Size (MB): Free, Private, No Upload',
    description: 'Compress a video so it stays under the size you choose, such as 10 MB, 25 MB or 50 MB. Runs in your browser: free, no upload, no watermark.',
    h1: 'Compress video to a target size',
    intro: 'Tell the tool how big the file may be and it works out the quality that fits. Pick 25 MB for an email, 10 MB for a chat app, or any size you need. The result will not be larger than your target; if the video is easy to compress it may come out smaller. Everything happens in your browser, so the video is never uploaded.',
    fileKind: 'video', accept: 'video/*,.mkv,.avi,.mov,.flv,.wmv,.m4v,.3gp,.ts', cta: 'Compress to this size',
    options: [
      { id: 'targetMB', label: 'Maximum size (MB)', type: 'number', default: '25', hint: 'Between 1 and 2000. Limits change, so check the current limit of the app or email service you are sending to.' },
      { id: 'height', label: 'Picture size', type: 'select', default: 'auto', choices: [{ value: 'auto', label: 'Automatic (recommended)' }, { value: 'original', label: 'Keep original size' }, { value: '1080', label: 'Up to 1080p' }, { value: '720', label: 'Up to 720p' }, { value: '480', label: 'Up to 480p' }, { value: '360', label: 'Up to 360p' }],
        hint: 'Automatic lowers the size only when the target is tight, because a smaller sharp picture looks better than a large blurry one. Videos are never enlarged.' },
    ],
    steps: ['Choose your video.', 'Enter the largest size the file may have, in MB.', 'Leave the picture size on Automatic unless you want to decide.', 'Press “Compress to this size” and compare the sizes shown.'],
    tips: [
      'Length is what matters most: file size is roughly bit rate times length. At 25 MB, a one-minute video gets about 3 Mbit/s (sharp at 720p or 1080p), but a ten-minute video gets only about 0.3 Mbit/s and will look soft.',
      'If the picture looks too soft, trim the video first, or send a bigger file if the service allows it.',
      'If your video is already under the size, you do not need this tool.',
      'The tool counts 1 MB as 1,000,000 bytes and keeps a small safety margin, so the file also fits limits that are counted in MiB.',
    ],
    faq: [
      { q: 'Will the file be exactly the size I chose?', a: 'No: it will be at most that size. It is often a little below, and a video that is easy to compress can come out much smaller, because it does not need more detail.' },
      { q: 'Why does the tool refuse my target?', a: 'When the video is long and the size is tiny, almost no data is left for the picture, and the result would be unwatchable. The tool says how small it would be and suggests a bigger size or trimming the video first.' },
      { q: 'How is this different from the normal compressor?', a: 'The normal compressor uses fixed quality levels, so the size is a surprise. This tool works backwards from the size you need and limits the bit rate so the file cannot go over it.' },
      { q: 'Why does a small target make the picture smaller?', a: 'With few bits per pixel, a large picture turns blocky. In Automatic mode the tool lowers the height (never below 360p) so what remains is sharper. You can override it.' },
      { q: 'Is the video uploaded?', a: 'No. Everything happens on your device.' },
      { q: 'Is it slow?', a: 'Your own device does the work, so a long video can take several minutes. Keep the tab open until it finishes.' },
    ],
    related: ['compress-video', 'trim-video', 'resize-video'],
  },
];

export const toolById = (id: ToolId) => TOOLS.find((t) => t.id === id)!;
