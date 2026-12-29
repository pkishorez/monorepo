import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Settings } from '../../../server/rpc/library/contract/index.ts';
import { Library } from '../index.ts';

type Steps = Effect.Success<ReturnType<typeof Story.make<typeof Library>>>;

const story = <A>(use: (s: Steps) => A) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Library), use)));

const COMPUTER = 'ada-macbook';

const VIDEO = {
  computerId: COMPUTER,
  videoId: '0b6c7d1e-2f4a-4c1b-9d3e-5a6b7c8d9e0f',
};

const LINK = 'https://youtu.be/jNQXAC9IVRw';

const SETTINGS: Settings = { shorten: 'Light', summary: false };

const WHY = 'Ada-Mini cannot be reached';

const FAILED = [{ _tag: 'ChangeFailed', why: WHY }] as const;

const ADD_FAILED = {
  _tag: 'AddFailed',
  computerId: COMPUTER,
  link: LINK,
  settings: SETTINGS,
  why: WHY,
} as const;

const COMMANDS = {
  add: [ADD_FAILED],
  'RetryVideo.run': FAILED,
  'CheckTools.run': FAILED,
  'DeleteVideo.run': FAILED,
  'Computers.choose': [],
  'Things.show': [],
  'Things.leave': [],
};

interface Seen {
  readonly running: ReadonlyArray<{
    readonly kind: string;
    readonly name: string;
    readonly args?: unknown;
  }>;
}

const commands = ({ running }: Seen) =>
  running.filter(({ kind }) => kind === 'command').map(({ name }) => name);

const addsOnlyVideos = ({ running }: Seen) =>
  running.every(
    ({ name, args }) =>
      name !== 'add' ||
      (typeof args === 'object' &&
        args !== null &&
        'link' in args &&
        args.link === LINK),
  );

describe('Library', () => {
  it('lists, then opens the dialog and adds the link by the settings picked', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Listing' });
      s.send({ _tag: 'AddOpened' });
      expect(s.state).toEqual({
        _tag: 'Adding',
        link: '',
        settings: null,
        computerId: null,
        problem: null,
      });
      s.send({ _tag: 'LinkChanged', link: LINK })
        .send({ _tag: 'SettingsPicked', settings: SETTINGS })
        .send({ _tag: 'PlacePicked', computerId: COMPUTER });
      expect(s.state).toEqual({
        _tag: 'Adding',
        link: LINK,
        settings: SETTINGS,
        computerId: COMPUTER,
        problem: null,
      });
      s.send({
        _tag: 'AddConfirmed',
        computerId: COMPUTER,
        settings: SETTINGS,
      });
      expect(s.state).toEqual({ _tag: 'Listing' });
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'add',
        args: { computerId: COMPUTER, link: LINK, settings: SETTINGS },
      });
      s.expectRunning('add').resolve('add');
    }));

  it('says what is wrong with a link, until it is changed, and adds nothing', () =>
    story((s) => {
      const confirm = {
        _tag: 'AddConfirmed',
        computerId: COMPUTER,
        settings: SETTINGS,
      } as const;
      s.send({ _tag: 'AddOpened' }).send(confirm);
      expect(s.state).toMatchObject({ problem: 'Paste a YouTube link first.' });
      s.send({ _tag: 'LinkChanged', link: 'bees' });
      expect(s.state).toMatchObject({ problem: null });
      s.send(confirm);
      expect(s.state).toMatchObject({
        _tag: 'Adding',
        problem: expect.stringContaining('isn’t a link'),
      });
      expect(commands(s)).toEqual([]);
    }));

  it('closes the dialog without adding', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'LinkChanged', link: LINK })
        .send({ _tag: 'AddClosed' });
      expect(s.state).toEqual({ _tag: 'Listing' });
      expect(commands(s)).toEqual([]);
    }));

  it('opens the dialog again as it was when the video was not added', () =>
    story((s) => {
      s.send({ _tag: 'AddOpened' })
        .send({ _tag: 'LinkChanged', link: LINK })
        .send({
          _tag: 'AddConfirmed',
          computerId: COMPUTER,
          settings: SETTINGS,
        })
        .resolve('add', ADD_FAILED);
      expect(s.state).toEqual({
        _tag: 'Adding',
        link: LINK,
        settings: SETTINGS,
        computerId: COMPUTER,
        problem: `That didn’t work: ${WHY}.`,
      });
    }));

  it('tries a video again from the list, and asks before it deletes one', () =>
    story((s) => {
      s.send({ _tag: 'RetryAsked', ...VIDEO });
      s.expectRunning('RetryVideo.run').resolve('RetryVideo.run');
      s.send({ _tag: 'DeleteOpened', ...VIDEO }).send({ _tag: 'DeleteClosed' });
      expect(commands(s)).toEqual([]);
      s.send({ _tag: 'DeleteOpened', ...VIDEO }).send({
        _tag: 'DeleteConfirmed',
      });
      expect(s.state).toEqual({ _tag: 'Listing' });
      s.expectRunning('DeleteVideo.run').resolve('DeleteVideo.run');
    }));

  it('keeps the video that was closed, until another is opened', () =>
    story((s) => {
      const opens = (one: typeof VIDEO) =>
        s
          .send({ _tag: 'VideoOpened', ...one })
          .expectRunning('Things.show')
          .resolve('Things.show');
      opens(VIDEO);
      s.send({ _tag: 'VideoClosed' })
        .expectRunning('Things.leave')
        .resolve('Things.leave');
      expect(s.model).toMatchObject({ opened: VIDEO, isVideoOpen: false });
      opens(VIDEO);
      expect(s.model).toMatchObject({ opened: VIDEO, isVideoOpen: true });
      const other = { ...VIDEO, videoId: 'other' };
      opens(other);
      expect(s.model).toMatchObject({ opened: other, isVideoOpen: true });
    }));

  it('shows the video the address names, and names none itself', () =>
    story((s) => {
      s.send({ _tag: 'ThingFound', ...VIDEO });
      expect(s.model).toMatchObject({ opened: VIDEO, isVideoOpen: true });
      s.send({ _tag: 'ThingLeft' });
      expect(s.model).toMatchObject({ opened: VIDEO, isVideoOpen: false });
      expect(commands(s)).toEqual([]);
    }));

  it('leaves a video as it is deleted, and says why when that failed', () =>
    story((s) => {
      s.send({ _tag: 'VideoOpened', ...VIDEO }).resolve('Things.show');
      s.send({ _tag: 'VideoDeleted', ...VIDEO }).resolve('Things.leave');
      expect(s.model).toMatchObject({ opened: null, isVideoOpen: false });
      s.resolve('DeleteVideo.run', { _tag: 'ChangeFailed', why: WHY });
      expect(s.model.problem).toBe(WHY);
    }));

  it('never adds what is not a YouTube link, in any Story', () =>
    Effect.runPromise(
      Story.check(
        Library,
        {},
        { commands: COMMANDS, invariant: addsOnlyVideos, runs: 200 },
      ),
    ));

  it('keeps its rules in every Story of four steps: never closed, as each change is one more Command waiting on the server', () => {
    expect(
      Story.explore(
        Library,
        {},
        {
          depth: 4,
          states: 60_000,
          commands: COMMANDS,
          invariant: addsOnlyVideos,
        },
      ).closed,
    ).toBe(false);
  });
});
