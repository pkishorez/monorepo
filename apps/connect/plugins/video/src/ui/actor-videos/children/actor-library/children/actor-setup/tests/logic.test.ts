import { describe, expect, it } from 'vitest';
import { updates } from '../logic/index.ts';

type Changes = {
  readonly model?: Readonly<Record<string, unknown>>;
  readonly command?: unknown;
  readonly emit?: unknown;
};

const play = (
  message: { readonly _tag: keyof typeof updates } & Readonly<
    Record<string, unknown>
  >,
  data: unknown,
): Changes =>
  (updates[message._tag] as unknown as (m: unknown, d: unknown) => Changes)(
    message,
    data,
  );
import { cardOf, chosenBrowserOf } from '../logic/shared/index.ts';

type Status =
  | { _tag: 'Pending' }
  | { _tag: 'Running'; percent: number | null; detail: string }
  | { _tag: 'Done'; detail: string | null }
  | { _tag: 'Warning'; message: string; browsers: ReadonlyArray<string> }
  | {
      _tag: 'Blocked';
      message: string;
      instruction: string;
      command: string | null;
    };

const NAMES = [
  'ffmpeg',
  'ffprobe',
  'yt-dlp',
  'claude',
  'cookies',
  'speech-runtime',
  'speech-model',
  'ready',
];

const PENDING: Status = { _tag: 'Pending' };
const DONE: Status = { _tag: 'Done', detail: null };
const WARNED: Status = {
  _tag: 'Warning',
  message: 'no cookies',
  browsers: ['safari', 'chrome'],
};

const setupOf = (statuses: Readonly<Record<string, Status>>, block = null) =>
  ({
    model: {
      key: 'ada/default',
      sheet: false,
      browser: null,
      busy: null,
      problem: null,
    },
    props: { computerName: 'Ada-MacBook', name: 'default', block },
    data: {
      steps: {
        value: {
          _tag: 'Success',
          value: NAMES.map((id, at) => ({
            id,
            title: id === 'claude' ? 'Claude Code' : id,
            status: statuses[id] ?? PENDING,
            at,
          })),
        },
      },
    },
  }) as unknown as Parameters<typeof chosenBrowserOf>[0] &
    Parameters<typeof cardOf>[0];

const TOOLS_DONE = {
  ffmpeg: DONE,
  ffprobe: DONE,
  'yt-dlp': DONE,
  claude: DONE,
};

describe('the Setup card', () => {
  it('shows nothing until this device has heard the Setup', () => {
    const none = {
      ...setupOf({}),
      data: { steps: { value: { _tag: 'Pending' } } },
    } as unknown as Parameters<typeof cardOf>[0];
    expect(cardOf(none)).toEqual({ _tag: 'Unknown' });
  });

  it('merges the four tools into one stage and counts four stages', () => {
    const card = cardOf(
      setupOf({
        ...TOOLS_DONE,
        cookies: WARNED,
        'speech-runtime': DONE,
        'speech-model': {
          _tag: 'Running',
          percent: 48,
          detail: '312.0 MB of 640.0 MB',
        },
      }),
    );
    if (card._tag !== 'Setting') throw new Error(card._tag);
    expect(card.stages.map(({ title, mark }) => [title, mark])).toEqual([
      ['Tools', 'done'],
      ['Browser sign-in', 'warning'],
      ['Speech runtime', 'done'],
      ['Speech model', 'running'],
    ]);
    expect(card.stages[0]!.detail).toBe(
      'ffmpeg, ffprobe, yt-dlp and Claude Code',
    );
    expect(card.stages[1]!.fixable).toBe(true);
    expect(card.stages[3]).toMatchObject({
      progress: 0.48,
      detail: 'Downloading the speech model · 312.0 MB of 640.0 MB',
    });
    expect(card.line.label).toBe('Setting up · Downloading the speech model');
    expect(card.line.overall).toBeCloseTo(2.48 / 3);
    expect(card.warned).toBe(true);
    expect(card.blocked).toEqual([]);
  });

  it('shows the first stage still to come as the one running', () => {
    const card = cardOf(setupOf({}));
    if (card._tag !== 'Setting') throw new Error(card._tag);
    expect(card.stages.map(({ mark }) => mark)).toEqual([
      'running',
      'pending',
      'pending',
      'pending',
    ]);
    expect(card.line).toEqual({
      label: 'Setting up · Checking the tools',
      overall: 0,
    });
    expect(card.warned).toBe(false);
  });

  it('turns Failed with what blocks it and the command, once each', () => {
    const missing = (tool: string): Status => ({
      _tag: 'Blocked',
      message: `${tool} is not installed on this computer.`,
      instruction: 'Install it with `brew install ffmpeg`, then retry.',
      command: 'brew install ffmpeg',
    });
    const card = cardOf(
      setupOf({
        ...TOOLS_DONE,
        ffmpeg: missing('ffmpeg'),
        ffprobe: missing('ffprobe'),
      }),
    );
    if (card._tag !== 'Setting') throw new Error(card._tag);
    expect(card.stages[0]).toMatchObject({
      mark: 'failed',
      detail: 'ffmpeg and ffprobe missing',
    });
    expect(card.blocked.map(({ key }) => key)).toEqual(['ffmpeg', 'ffprobe']);
    expect(card.stages.slice(1).map(({ mark }) => mark)).toEqual([
      'pending',
      'pending',
      'pending',
    ]);
  });

  it('goes away once ready, leaving the sign-in warning while it is open', () => {
    expect(
      cardOf(setupOf({ ...TOOLS_DONE, cookies: WARNED, ready: DONE })),
    ).toEqual({ _tag: 'Ready', warned: true });
    expect(
      cardOf(setupOf({ ...TOOLS_DONE, cookies: DONE, ready: DONE })),
    ).toEqual({ _tag: 'Ready', warned: false });
  });
});

describe('its requests', () => {
  const warned = setupOf({ cookies: WARNED });

  it('offers the first browser the Computer has until one is picked', () => {
    expect(chosenBrowserOf(warned)).toBe('safari');
    expect(
      chosenBrowserOf({
        ...warned,
        model: { ...warned.model, browser: 'chrome' },
      }),
    ).toBe('chrome');
  });

  it('asks the Computer to use the picked browser’s sign-in', () => {
    const next = play({ _tag: 'CookiesAsked' }, warned);
    expect(next.model).toEqual({ busy: 'cookies', problem: null });
    expect(next.command).toBeDefined();
  });

  it('refuses requests while it or this device is offline, or one runs', () => {
    expect(play({ _tag: 'RetryAsked' }, setupOf({}, 'Away' as never))).toEqual(
      {},
    );
    expect(
      play(
        { _tag: 'RetryAsked' },
        { ...warned, model: { ...warned.model, busy: 'cookies' } },
      ),
    ).toEqual({});
    expect(play({ _tag: 'CookiesAsked' }, setupOf({}))).toEqual({});
  });

  it('closes the question once the browser is in use, and keeps it on a failure', () => {
    expect(
      play({ _tag: 'Ended', busy: 'cookies', failed: null }, warned).model,
    ).toEqual({ busy: null, problem: null, sheet: false });
    expect(
      play({ _tag: 'Ended', busy: 'cookies', failed: 'no' }, warned).model,
    ).toEqual({ busy: null, problem: 'no' });
  });

  it('keeps the question open while the browser is being set', () => {
    expect(
      play(
        { _tag: 'SheetClosed' },
        { ...warned, model: { ...warned.model, busy: 'cookies' } },
      ),
    ).toEqual({});
  });
});
