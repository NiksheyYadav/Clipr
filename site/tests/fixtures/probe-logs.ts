// Real `ffmpeg -hide_banner -i <file>` logs (ffmpeg 6.1), captured from files made with ffmpeg: used to test parseProbe.

export const hevcMov = `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'a_hevc.mov':
  Metadata:
    major_brand     : qt  
    minor_version   : 512
    compatible_brands: qt  
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 671 kb/s
  Stream #0:0[0x1]: Video: hevc (Main) (hvc1 / 0x31637668), yuv420p(tv, progressive), 640x480 [SAR 1:1 DAR 4:3], 583 kb/s, 25 fps, 25 tbr, 12800 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : FFMP
      encoder         : Lavc60.31.102 libx265
  Stream #0:1[0x2]: Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 69 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
At least one output file must be specified
`;

export const h264PcmMov = `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'b_h264_pcm.mov':
  Metadata:
    major_brand     : qt  
    minor_version   : 512
    compatible_brands: qt  
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 2957 kb/s
  Stream #0:0[0x1]: Video: h264 (Constrained Baseline) (avc1 / 0x31637661), yuv420p(progressive), 640x480 [SAR 1:1 DAR 4:3], 2244 kb/s, 25 fps, 25 tbr, 12800 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : FFMP
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2]: Audio: pcm_s16le (sowt / 0x74776F73), 44100 Hz, mono, s16, 705 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
At least one output file must be specified
`;

export const twoAudioSrtMkv = `Input #0, matroska,webm, from 'c_two_audio_srt.mkv':
  Metadata:
    ENCODER         : Lavf60.16.100
  Duration: 00:00:03.02, start: -0.023000, bitrate: 2375 kb/s
  Stream #0:0: Video: h264 (Constrained Baseline), yuv420p(progressive), 640x480 [SAR 1:1 DAR 4:3], 25 fps, 25 tbr, 1k tbn
    Metadata:
      ENCODER         : Lavc60.31.102 libx264
      DURATION        : 00:00:03.000000000
  Stream #0:1: Audio: aac (LC), 44100 Hz, mono, fltp (default)
    Metadata:
      ENCODER         : Lavc60.31.102 aac
      DURATION        : 00:00:03.023000000
  Stream #0:2: Audio: aac (LC), 44100 Hz, mono, fltp
    Metadata:
      ENCODER         : Lavc60.31.102 aac
      DURATION        : 00:00:03.023000000
  Stream #0:3: Subtitle: subrip
    Metadata:
      ENCODER         : Lavc60.31.102 srt
      DURATION        : 00:00:03.000000000
At least one output file must be specified
`;

export const h264VorbisMkv = `Input #0, matroska,webm, from 'd_h264_vorbis.mkv':
  Metadata:
    ENCODER         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 2270 kb/s
  Stream #0:0: Video: h264 (Constrained Baseline), yuv420p(progressive), 640x480 [SAR 1:1 DAR 4:3], 25 fps, 25 tbr, 1k tbn
    Metadata:
      ENCODER         : Lavc60.31.102 libx264
      DURATION        : 00:00:03.003000000
  Stream #0:1: Audio: vorbis, 44100 Hz, mono, fltp
    Metadata:
      ENCODER         : Lavc60.31.102 libvorbis
      DURATION        : 00:00:03.003000000
At least one output file must be specified
`;

export const vp9OpusMkv = `Input #0, matroska,webm, from 'e_vp9_opus.mkv':
  Metadata:
    ENCODER         : Lavf60.16.100
  Duration: 00:00:03.01, start: -0.007000, bitrate: 1663 kb/s
  Stream #0:0: Video: vp9 (Profile 0), yuv420p(tv, progressive), 640x480, SAR 1:1 DAR 4:3, 25 fps, 25 tbr, 1k tbn
    Metadata:
      ENCODER         : Lavc60.31.102 libvpx-vp9
      DURATION        : 00:00:03.000000000
  Stream #0:1: Audio: opus, 48000 Hz, mono, fltp
    Metadata:
      ENCODER         : Lavc60.31.102 libopus
      DURATION        : 00:00:03.008000000
At least one output file must be specified
`;

export const tenBitH264Mov = `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'f_h264_10bit.mov':
  Metadata:
    major_brand     : qt  
    minor_version   : 512
    compatible_brands: qt  
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 2318 kb/s
  Stream #0:0[0x1]: Video: h264 (High 10) (avc1 / 0x31637661), yuv420p10le(progressive), 640x480 [SAR 1:1 DAR 4:3], 2239 kb/s, 25 fps, 25 tbr, 12800 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : FFMP
      encoder         : Lavc60.31.102 libx264
  Stream #0:1[0x2]: Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 69 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
At least one output file must be specified
`;

export const hdrHevcMov = `Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'g_hevc_hdr.mov':
  Metadata:
    major_brand     : qt  
    minor_version   : 512
    compatible_brands: qt  
    encoder         : Lavf60.16.100
  Duration: 00:00:03.00, start: 0.000000, bitrate: 673 kb/s
  Stream #0:0[0x1]: Video: hevc (Main 10) (hvc1 / 0x31637668), yuv420p10le(tv, bt2020nc/bt2020/arib-std-b67, progressive), 640x480 [SAR 1:1 DAR 4:3], 585 kb/s, 25 fps, 25 tbr, 12800 tbn (default)
    Metadata:
      handler_name    : VideoHandler
      vendor_id       : FFMP
      encoder         : Lavc60.31.102 libx265
  Stream #0:1[0x2]: Audio: aac (LC) (mp4a / 0x6134706D), 44100 Hz, mono, fltp, 69 kb/s (default)
    Metadata:
      handler_name    : SoundHandler
      vendor_id       : [0][0][0][0]
At least one output file must be specified
`;
