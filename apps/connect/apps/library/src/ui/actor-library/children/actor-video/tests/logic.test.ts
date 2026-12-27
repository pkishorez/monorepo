import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { VideoRow } from '../../../../../server/rpc/library/contract/index.ts';
import { Video } from '../index.ts';

type Steps = Effect.Success<ReturnType<typeof Story.make<typeof Video>>>;

const VIDEO_ID = '0b6c7d1e-2f4a-4c1b-9d3e-5a6b7c8d9e0f';

const FOLDER = `videos/${VIDEO_ID}`;

const video: VideoRow = {
  videoId: VIDEO_ID,
  youtubeId: 'jNQXAC9IVRw',
  addedAt: '2026-12-24T09:00:00.000Z',
  settings: { shorten: 'Light', summary: true },
  title: 'Keeping bees',
  channel: 'The Bee Channel',
  seconds: 40,
  language: 'en',
  picture: null,
  original: { path: `${FOLDER}/original.mp4`, size: 9_000_000, seconds: 40 },
  transcript: 'Speech',
  cutsFound: true,
  short: null,
  summary: true,
  notes: 1,
  status: { _tag: 'Ready' },
};

const props = {
  computer: { computerId: 'ada-mini', name: 'Ada-Mini', reachable: true },
  namesComputer: true,
  video,
  files: [],
  tools: [],
  isOpen: true,
};

const KEPT = {
  computerId: 'ada-mini',
  path: `${FOLDER}/original.mp4`,
  status: { _tag: 'Kept', size: 9_000_000 },
} as const;

const away = { ...props, computer: { ...props.computer, reachable: false } };

const story = <A>(use: (s: Steps) => A) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Video, { props }), use)),
  );

const OPENED = {
  _tag: 'SourceOpened',
  version: 'Original',
  url: 'http://ada-mini/original.mp4',
  time: 12,
} as const;

const WHY = 'Ada-Mini cannot be reached';

const FAILED = [{ _tag: 'ChangeFailed', why: WHY }] as const;

const COMMANDS = {
  rememberTime: [],
  keepFile: FAILED,
  forgetFiles: FAILED,
  'ChangeSettings.run': FAILED,
  'RetryVideo.run': FAILED,
};

const opensAFewTimes = ({
  model,
}: {
  readonly model: { readonly opening: { readonly triesLeft: number } };
}) => model.opening.triesLeft >= 0 && model.opening.triesLeft <= 2;

const wantsSource = (s: Steps) =>
  s.running.some(({ kind, name }) => kind === 'worker' && name === 'source');

describe('Video', () => {
  it('goes on from where it stopped, without playing by itself', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Open' });
      s.expectRunning('video').expectRunning('source');
      s.resolve('source', OPENED);
      expect(s.model.time).toBe(12);
      expect(s.model.asked).toMatchObject({ time: 12, play: false });
    }));

  it('remembers where it is about every three seconds, and starts over once it ended', () =>
    story((s) => {
      s.resolve('source', OPENED);
      s.send({ _tag: 'Played', time: 12.5 });
      expect(s.running.some(({ name }) => name === 'rememberTime')).toBe(false);
      s.send({ _tag: 'Played', time: 15.1 });
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'rememberTime',
        args: { computerId: 'ada-mini', videoId: VIDEO_ID, time: 15.1 },
      });
      s.resolve('rememberTime').send({ _tag: 'Played', time: 39 });
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'rememberTime',
        args: { computerId: 'ada-mini', videoId: VIDEO_ID, time: 0 },
      });
      s.resolve('rememberTime');
    }));

  it('remembers where it was paused', () =>
    story((s) => {
      s.resolve('source', OPENED).send({ _tag: 'Played', time: 13.5 });
      s.send({ _tag: 'PlayingChanged', playing: false });
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'rememberTime',
        args: { computerId: 'ada-mini', videoId: VIDEO_ID, time: 13.5 },
      });
      s.resolve('rememberTime');
    }));

  it('opens a video that broke once more, then waits to be asked', () =>
    story((s) => {
      s.resolve('source', OPENED).send({ _tag: 'SourceLost' });
      expect(s.model.source).toBeNull();
      expect(wantsSource(s)).toBe(true);
      s.resolve('source', { _tag: 'SourceLost' });
      expect(wantsSource(s)).toBe(false);
      s.send({ _tag: 'PlayAgainAsked' });
      expect(wantsSource(s)).toBe(true);
      s.resolve('source', OPENED);
      expect(s.model.time).toBe(12);
    }));

  it('opens a video that broke again once its Computer is back, or it is kept', () =>
    story((s) => {
      s.resolve('reached', 'Computer', { _tag: 'FileReached' });
      s.resolve('source', OPENED)
        .send({ _tag: 'SourceLost' })
        .resolve('source', { _tag: 'SourceLost' });
      s.props(away);
      expect(wantsSource(s)).toBe(false);
      s.props(props).resolve('reached', 'Computer', { _tag: 'FileReached' });
      expect(wantsSource(s)).toBe(true);
      s.resolve('source', { _tag: 'SourceLost' });
      s.resolve('source', { _tag: 'SourceLost' });
      expect(wantsSource(s)).toBe(false);
      s.props({ ...props, files: [KEPT] });
      s.resolve('reached', 'Device', { _tag: 'FileReached' });
      expect(wantsSource(s)).toBe(true);
    }));

  it('takes a short it was once cut to off this device too', () =>
    story((s) => {
      const old = { ...KEPT, path: `${FOLDER}/short-Light.mp4` };
      s.props({ ...props, files: [old, KEPT] }).send({ _tag: 'ForgetAsked' });
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'forgetFiles',
        args: { computerId: 'ada-mini', paths: [old.path, KEPT.path] },
      });
      s.resolve('forgetFiles');
    }));

  it('plays from a moment that was picked, and from a cut in the original', () =>
    story((s) => {
      s.resolve('source', OPENED).send({ _tag: 'MomentPicked', time: 20 });
      expect(s.model.asked).toMatchObject({ time: 20, play: true });
      s.send({ _tag: 'CutPicked', time: 5 });
      expect(s.model.picked).toBe('Original');
      expect(s.model.asked).toMatchObject({ time: 5, play: true });
      s.send({ _tag: 'PlayingChanged', playing: true });
      s.send({ _tag: 'PlayToggled' });
      expect(s.model.asked).toMatchObject({ time: null, play: false });
    }));

  it('opens nothing while its Computer is away and nothing is kept', () =>
    story((s) => {
      s.props(away);
      expect(wantsSource(s)).toBe(false);
      s.props({
        ...away,
        files: [KEPT],
      });
      expect(wantsSource(s)).toBe(true);
    }));

  it('keeps the version shown on this device and takes it off, saying why when it failed', () =>
    story((s) => {
      s.send({ _tag: 'KeepAsked' });
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'keepFile',
        args: {
          computerId: 'ada-mini',
          path: `${FOLDER}/original.mp4`,
          title: 'Keeping bees',
        },
      });
      s.resolve('keepFile', { _tag: 'ChangeFailed', why: WHY });
      expect(s.model.problem).toBe(WHY);
      s.send({ _tag: 'ForgetAsked' });
      expect(s.model.problem).toBeNull();
      s.expectRunning('forgetFiles').resolve('forgetFiles');
    }));

  it('changes its settings once they are saved, and not when left', () =>
    story((s) => {
      const settings = { shorten: 'Heavy', summary: false } as const;
      s.send({ _tag: 'ChangeOpened' });
      expect(s.state).toEqual({ _tag: 'Changing', settings: video.settings });
      s.send({ _tag: 'SettingsPicked', settings });
      s.send({ _tag: 'QuestionClosed' });
      expect(s.state).toEqual({ _tag: 'Open' });
      s.send({ _tag: 'ChangeOpened' })
        .send({ _tag: 'SettingsPicked', settings })
        .send({ _tag: 'ChangeConfirmed' });
      expect(s.running).toContainEqual({
        kind: 'command',
        name: 'ChangeSettings.run',
        args: { computerId: 'ada-mini', videoId: VIDEO_ID, settings },
      });
      s.resolve('ChangeSettings.run');
    }));

  it('asks before it is deleted, and tells the Library', () =>
    story((s) => {
      s.send({ _tag: 'DeleteOpened' });
      expect(s.state).toEqual({ _tag: 'Deleting' });
      s.send({ _tag: 'QuestionClosed' });
      expect(s.state).toEqual({ _tag: 'Open' });
      s.send({ _tag: 'DeleteOpened' }).send({ _tag: 'DeleteConfirmed' });
      s.emitted({
        _tag: 'Deleted',
        computerId: 'ada-mini',
        videoId: VIDEO_ID,
      });
      expect(s.state).toEqual({ _tag: 'Open' });
    }));

  it('opens a page over itself, tries again, and has the tools checked', () =>
    story((s) => {
      s.send({ _tag: 'PageOpened', page: 'Cuts' });
      expect(s.model.page).toBe('Cuts');
      expect(s.model.isPageOpen).toBe(true);
      s.send({ _tag: 'PageClosed' });
      expect(s.model.page).toBe('Cuts');
      expect(s.model.isPageOpen).toBe(false);
      s.send({ _tag: 'RetryAsked' });
      s.expectRunning('RetryVideo.run').resolve('RetryVideo.run');
      s.send({ _tag: 'CheckAsked' });
      s.emitted({ _tag: 'ToolsChecked', computerId: 'ada-mini' });
      s.send({ _tag: 'BackAsked' });
      s.emitted({ _tag: 'Closed' });
    }));

  it('leaves Back to the Library while it is closed and kept', () =>
    story((s) => {
      const waits = () =>
        s.running
          .map(({ name }) => name)
          .filter((name) => name === 'video' || name === 'page');
      s.send({ _tag: 'PageOpened', page: 'Transcript' });
      expect(waits()).toEqual(['video', 'page']);
      s.props({ ...props, isOpen: false });
      expect(waits()).toEqual([]);
      s.props(props);
      expect(waits()).toEqual(['video', 'page']);
    }));

  it('never opens a broken video over and over, in any Story', () =>
    Effect.runPromise(
      Story.check(
        Video,
        { props },
        {
          commands: COMMANDS,
          workers: { source: [OPENED, { _tag: 'SourceLost' }] },
          invariant: opensAFewTimes,
          runs: 200,
        },
      ),
    ));

  it('keeps its rules in every Story of three steps: never closed, as each opening and each jump is counted', () => {
    expect(
      Story.explore(
        Video,
        { props },
        {
          depth: 3,
          commands: COMMANDS,
          workers: { source: [OPENED, { _tag: 'SourceLost' }] },
          invariant: opensAFewTimes,
        },
      ).closed,
    ).toBe(false);
  });
});
