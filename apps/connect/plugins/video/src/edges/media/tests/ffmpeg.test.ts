import { describe, expect, it } from 'vitest';
import {
  batches,
  encoderArgs,
  frames,
  listsVideoToolbox,
  progressTime,
  readProbe,
  sampleCutter,
  selectFilter,
  silenceReader,
} from '../real/ffmpeg.ts';

describe('ffmpeg', () => {
  it('reads silencedetect, closing a silence still open at the end', () => {
    const reader = silenceReader();
    for (const line of [
      '[silencedetect @ 0x1] silence_start: 1.25',
      '[silencedetect @ 0x1] silence_end: 2.5 | silence_duration: 1.25',
      'size=N/A time=00:00:03.00',
      '[silencedetect @ 0x1] silence_start: -0.01',
      '[silencedetect @ 0x1] silence_end: 3.1 | silence_duration: 0.2',
      '[silencedetect @ 0x1] silence_start: 9.5',
    ])
      reader.line(line);
    expect(reader.done(10)).toEqual([
      { start: 1.25, end: 2.5 },
      { start: 0, end: 3.1 },
      { start: 9.5, end: 10 },
    ]);
  });

  it('reads -progress times', () => {
    expect(progressTime('out_time_us=1500000')).toBe(1.5);
    expect(progressTime('out_time_ms=2000000')).toBe(2);
    expect(progressTime('out_time=00:01:02.500000')).toBe(62.5);
    expect(progressTime('out_time=N/A')).toBeNull();
    expect(progressTime('frame=12')).toBeNull();
  });

  it('reads ffprobe: frame rate, starts and bitrate', () => {
    const probe = readProbe({
      format: { duration: '334.2', start_time: '0.000000' },
      streams: [
        {
          codec_type: 'video',
          avg_frame_rate: '30000/1001',
          start_time: '0.000000',
          bit_rate: '2500000',
          duration: '334.2',
        },
        {
          codec_type: 'audio',
          sample_rate: '44100',
          channels: 6,
          start_time: '0.021',
          duration: '334.1',
        },
      ],
    });
    expect(probe).toMatchObject({
      duration: 334.2,
      videoStart: 0,
      bitrate: 2_500_000,
      sampleRate: 44_100,
      channels: 2,
    });
    expect(probe.fps).toBeCloseTo(29.97);
    expect(probe.audioStart).toBeCloseTo(0.021);
  });

  it('knows whether VideoToolbox is listed', () => {
    expect(
      listsVideoToolbox(
        ' V....D h264_videotoolbox    VideoToolbox H.264 Encoder',
      ),
    ).toBe(true);
    expect(
      listsVideoToolbox(' V....D libx264              libx264 H.264'),
    ).toBe(false);
    expect(encoderArgs('x264', null)).toContain('libx264');
    expect(encoderArgs('videotoolbox', 2e6)).toContain('2500000');
  });

  it('selects frames half a frame inside each range, shifted to the window', () => {
    expect(
      selectFilter(
        [
          [10, 20],
          [30, 31],
        ],
        10,
        0,
        0.5,
      ),
    ).toBe(
      "select='between(t,0.450000,1.450000)+between(t,2.450000,2.550000)',setpts=N/FRAME_RATE/TB",
    );
  });
});

describe('sampleCutter', () => {
  it('keeps only the kept frames, exact in length, across chunks', () => {
    const cut = sampleCutter(
      [
        [2, 5],
        [8, 10],
      ],
      2,
      1,
    );
    const frames = Array.from({ length: 12 }, (_, i) => [i, -i]).flat();
    const out = [
      ...cut(new Float32Array(frames.slice(0, 8))),
      ...cut(new Float32Array(frames.slice(8))),
    ];
    expect(out.length).toBe((3 + 2) * 2);
  });

  it('fades in and out at each cut so the sound never jumps', () => {
    const cut = sampleCutter([[0, 100]], 1, 10);
    const out = cut(new Float32Array(100).fill(1));
    expect(out[0]).toBeLessThan(0.1);
    expect(out[50]).toBe(1);
    expect(out[99]).toBeLessThan(0.1);
    for (let i = 1; i < 10; i++) expect(out[i]!).toBeGreaterThan(out[i - 1]!);
  });
});

describe('frames and batches', () => {
  it('turns kept ranges into frame indexes, and groups them', () => {
    expect(frames([{ start: 0.5, end: 1 }], 30, 0)).toEqual([[15, 30]]);
    expect(batches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});
