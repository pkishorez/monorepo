import { describe, expect, it } from 'vitest';
import { answerOf, argsFor, claudeArgs } from '../server/claude.ts';
import {
  encoderArgs,
  offLength,
  progressTime,
  readProbe,
  selectFilter,
} from '../server/ffmpeg.ts';
import { heardWords } from '../server/speech/words.ts';

describe('the ffmpeg workshop', () => {
  it('reads a probe, starting each stream from the file start', () => {
    expect(
      readProbe({
        format: { duration: '61.5', start_time: '0.5' },
        streams: [
          {
            codec_type: 'video',
            avg_frame_rate: '30000/1001',
            start_time: '0.5',
            bit_rate: '2000000',
            duration: '61.4',
          },
          {
            codec_type: 'audio',
            sample_rate: '44100',
            channels: 6,
            start_time: '0.52',
          },
        ],
      }),
    ).toEqual({
      duration: 61.5,
      fps: 30000 / 1001,
      videoStart: 0,
      audioStart: expect.closeTo(0.02, 6),
      bitrate: 2_000_000,
      soundBitrate: null,
      sampleRate: 44_100,
      channels: 2,
      hasSound: true,
      videoDuration: 61.4,
      audioDuration: null,
    });
    expect(readProbe(null)).toMatchObject({
      duration: 0,
      fps: 30,
      channels: 2,
    });
  });

  it('selects whole frames, relative to where the batch starts', () => {
    expect(
      selectFilter(
        [
          [30, 60],
          [90, 120],
        ],
        30,
        0,
        0.5,
      ),
    ).toBe(
      "fps=30,select='between(t,0.483333,1.483333)+between(t,2.483333,3.483333)',setpts=N/FRAME_RATE/TB",
    );
  });

  it('refuses a trim whose picture and sound differ in length', () => {
    const short = { ...readProbe(null), duration: 4, audioDuration: 4 };
    expect(offLength({ ...short, videoDuration: 4.1 }, 4)).toBeNull();
    expect(offLength({ ...short, videoDuration: 2.52 }, 4)).toBe(2.52);
  });

  it('reads progress lines, and never writes more than the original does', () => {
    expect(progressTime('out_time_us=2500000')).toBe(2.5);
    expect(progressTime('frame=12')).toBeNull();
    const args = encoderArgs(2e6);
    expect(args[args.indexOf('-maxrate') + 1]).toBe('2000000');
    expect(encoderArgs(null)).toContain('libx264');
  });
});

describe('asking Claude', () => {
  it('runs with no tools, no settings and no saved session', () => {
    expect(claudeArgs).toEqual(
      expect.arrayContaining([
        '-p',
        '--tools',
        '',
        '--strict-mcp-config',
        '--no-session-persistence',
      ]),
    );
  });

  it('runs the first Claude model of the Computer’s Models list, else its own default', () => {
    expect(
      argsFor([
        { provider: 'codex', model: 'gpt-5.5' },
        { provider: 'claude', model: 'claude-sonnet-5', effort: 'high' },
        { provider: 'claude', model: 'claude-opus-5-5' },
      ]),
    ).toEqual([...claudeArgs, '--model', 'claude-sonnet-5']);
    expect(argsFor([{ provider: 'codex', model: 'gpt-5.5' }])).toEqual(
      claudeArgs,
    );
    expect(argsFor([])).toEqual(claudeArgs);
  });

  it('reads its answer, and says plainly when it cannot', () => {
    expect(answerOf('{"result":"{}","is_error":false}')).toEqual({
      text: '{}',
    });
    expect(
      answerOf(
        '{"result":"Not logged in · Please run /login","is_error":true}',
      ),
    ).toEqual({
      why: 'Claude Code is not signed in on this Computer.',
    });
    expect(answerOf('nope')).toEqual({
      why: 'Claude Code gave an answer that could not be read.',
    });
  });
});

describe('speech to text', () => {
  it('groups tokens into words with their times', () => {
    expect(
      heardWords({
        tokens: [' Hel', 'lo', ',', ' world', '.'],
        timestamps: [0.1, 0.2, 0.32, 0.5, 0.9],
        durations: [0.1, 0.1, 0.04, 0.3, 0.04],
      }),
    ).toEqual([
      { text: 'Hello,', start: 0.1, end: 0.3 },
      { text: 'world.', start: 0.5, end: 0.8 },
    ]);
  });
});
