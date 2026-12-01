import { Cause, Exit } from 'effect';
import { describe, expect, it } from 'vitest';
import { VideoExists } from '@kestack/connect-plugin-video/api';
import { outcomeOf } from '../logic/commands.ts';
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
import { chosenOf, isPickingOf, strengthOf } from '../logic/shared/index.ts';

const choice = (name: string, reason: string | null = null) => ({
  key: `ada/${name}`,
  computerName: 'Ada-MacBook',
  name,
  reason,
});

type Self = Parameters<typeof chosenOf>[0];

const sheetOf = ({
  link = '',
  choices = [choice('default')],
  prefs = null as null | Record<string, unknown>,
  chosen = null as string | null,
  pick = null as string | null,
  problem = null as string | null,
  online = true,
} = {}) =>
  ({
    model: {
      link,
      strength: null,
      chosen,
      creating: false,
      problem,
      existing: null,
    },
    props: { choices, online, pick },
    data: {
      prefs: {
        value: {
          _tag: 'Success',
          value: prefs === null ? [] : [{ id: 'prefs', ...prefs }],
        },
      },
    },
  }) as unknown as Self;

describe('what it runs with', () => {
  it('cuts normally unless this device remembers another strength', () => {
    expect(strengthOf(sheetOf())).toBe('normal');
    expect(
      strengthOf(
        sheetOf({
          prefs: {
            strength: 'heavy',
            instance: null,
            layout: 'split',
            speed: 1,
            volume: 1,
            muted: false,
          },
        }),
      ),
    ).toBe('heavy');
  });

  it('runs on the picked Instance, then the App’s pick, the remembered one, the first that can', () => {
    const choices = [
      choice('default', 'Video is still setting up on Ada-MacBook.'),
      choice('work'),
      choice('home'),
    ];
    expect(chosenOf(sheetOf({ choices }))?.key).toBe('ada/work');
    expect(chosenOf(sheetOf({ choices, pick: 'ada/home' }))?.key).toBe(
      'ada/home',
    );
    expect(
      chosenOf(sheetOf({ choices, chosen: 'ada/home', pick: 'ada/work' }))?.key,
    ).toBe('ada/home');
    expect(chosenOf(sheetOf({ choices, pick: 'ada/default' }))?.key).toBe(
      'ada/work',
    );
  });

  it('asks where to run only when more than one Instance can take it', () => {
    expect(isPickingOf(sheetOf())).toBe(false);
    expect(
      isPickingOf(sheetOf({ choices: [choice('a'), choice('b', 'no')] })),
    ).toBe(false);
    expect(isPickingOf(sheetOf({ choices: [choice('a'), choice('b')] }))).toBe(
      true,
    );
  });
});

describe('adding it', () => {
  it('says a link isn’t YouTube’s before sending it', () => {
    expect(
      play({ _tag: 'CreateAsked' }, sheetOf({ link: 'example.com/x' })),
    ).toEqual({
      model: { problem: 'That isn’t a YouTube link.', existing: null },
    });
  });

  it('keeps saying so while the link is still wrong, and stops once it is right', () => {
    const wrong = sheetOf({ problem: 'That isn’t a YouTube link.' });
    expect(
      play({ _tag: 'LinkChanged', link: 'youtube.com/x' }, wrong).model
        ?.problem,
    ).toBe('That isn’t a YouTube link.');
    expect(
      play({ _tag: 'LinkChanged', link: 'youtu.be/dQw4w9WgXcQ' }, wrong).model
        ?.problem,
    ).toBeNull();
  });

  it('creates it on the chosen Instance with the strength', () => {
    const next = play(
      { _tag: 'CreateAsked' },
      sheetOf({ link: ' https://youtu.be/dQw4w9WgXcQ ' }),
    );
    expect(next.model).toEqual({
      creating: true,
      problem: null,
      existing: null,
    });
    expect(next.command).toBeDefined();
  });

  it('refuses while offline', () => {
    expect(
      play(
        { _tag: 'CreateAsked' },
        sheetOf({ link: 'youtu.be/dQw4w9WgXcQ', online: false }),
      ),
    ).toEqual({});
  });

  it('opens the new video once made, or offers the one already there', () => {
    const args = {
      key: 'ada/default',
      url: 'youtu.be/dQw4w9WgXcQ',
      strength: 'normal' as const,
    };
    expect(
      play(
        {
          _tag: 'CreateEnded',
          args,
          outcome: { _tag: 'Made', id: 'dQw4w9WgXcQ' },
        },
        sheetOf(),
      ),
    ).toEqual({
      model: { creating: false },
      emit: { _tag: 'Created', key: 'ada/default', id: 'dQw4w9WgXcQ' },
    });
    expect(
      play(
        {
          _tag: 'CreateEnded',
          args,
          outcome: { _tag: 'Exists', id: 'dQw4w9WgXcQ' },
        },
        sheetOf(),
      ).model,
    ).toEqual({
      creating: false,
      existing: { key: 'ada/default', id: 'dQw4w9WgXcQ' },
      problem: 'This video is already on Ada-MacBook.',
    });
  });

  it('reads the Computer’s answer', () => {
    const args = {
      key: 'ada/default',
      url: 'youtu.be/dQw4w9WgXcQ',
      strength: 'normal' as const,
    };
    expect(outcomeOf(args, Exit.succeed([]))).toEqual({
      _tag: 'Made',
      id: 'dQw4w9WgXcQ',
    });
    expect(
      outcomeOf(
        args,
        Exit.failCause(Cause.fail(new VideoExists({ id: 'dQw4w9WgXcQ' }))),
      ),
    ).toEqual({ _tag: 'Exists', id: 'dQw4w9WgXcQ' });
    expect(
      outcomeOf(args, Exit.failCause(Cause.die(new Error('gone'))))._tag,
    ).toBe('Refused');
  });
});
