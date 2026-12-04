import { describe, expect, it } from 'vitest';
import {
  progressOf,
  reasonOf,
  stepsOf,
  titleOf,
} from '../logic/shared/selectors/index.ts';
import { updates } from '../logic/updates.ts';
import { dataWith, type Data, ID, KEY, videoWith } from './fixtures.ts';

type Rules = Required<typeof updates>;

const run = <K extends keyof Rules>(
  tag: K,
  message: Omit<Parameters<Rules[K]>[0], '_tag'>,
  data: Data,
) =>
  (updates[tag] as (m: unknown, s: unknown) => Record<string, unknown>)(
    { _tag: tag, ...message },
    { ...data, at: 0 },
  );

const commandOf = (result: Record<string, unknown>) =>
  result['command'] as { name: string; args: unknown } | undefined;

const place = {
  time: 10,
  following: true,
  transcriptRow: 4,
  cutsRow: 0,
};

const watched = {
  id: `${KEY}/${ID}`,
  tab: 'transcript' as const,
  ...place,
};

describe('where this device keeps a video', () => {
  it('keeps the first place it hears', () => {
    const result = run('PlaceKept', place, dataWith());
    expect(commandOf(result)).toMatchObject({
      name: 'remember',
      args: { key: KEY, id: ID, ...place, tab: 'summary' },
    });
  });

  it('skips only the place it already kept, since the player paces itself', () => {
    const data = dataWith({ watched });
    expect(run('PlaceKept', { ...place, time: watched.time }, data)).toEqual(
      {},
    );
    expect(
      commandOf(run('PlaceKept', { ...place, time: watched.time + 1 }, data)),
    ).toEqual(expect.objectContaining({ name: 'remember' }));
    expect(commandOf(run('PlaceKept', { ...place, time: 4 }, data))?.name).toBe(
      'remember',
    );
  });

  it('keeps a place at once when the lists move or stop following', () => {
    const data = dataWith({ watched });
    expect(
      commandOf(run('PlaceKept', { ...place, following: false }, data))?.name,
    ).toBe('remember');
    expect(
      commandOf(run('PlaceKept', { ...place, cutsRow: 7 }, data))?.name,
    ).toBe('remember');
  });

  it('keeps the tab with the place it had', () => {
    const result = run('TabChanged', { tab: 'cuts' }, dataWith({ watched }));
    expect(result['model']).toEqual({ tab: 'cuts' });
    expect(commandOf(result)?.args).toEqual({
      key: KEY,
      id: ID,
      ...place,
      tab: 'cuts',
    });
  });

  it('keeps the layout and the player for every video', () => {
    expect(
      commandOf(run('LayoutChanged', { layout: 'theater' }, dataWith())),
    ).toMatchObject({ name: 'prefer', args: { layout: 'theater' } });
    expect(
      commandOf(
        run(
          'PlayerChanged',
          { speed: 1.5, volume: 0.5, muted: false },
          dataWith(),
        ),
      ),
    ).toMatchObject({
      name: 'prefer',
      args: { speed: 1.5, volume: 0.5, muted: false },
    });
  });
});

describe('stop, resume and delete', () => {
  it('stops a video while it is made', () => {
    const result = run('StopAsked', {}, dataWith());
    expect(result['model']).toEqual({ busy: 'stop', problem: null });
    expect(commandOf(result)).toMatchObject({
      name: 'stop',
      args: { key: KEY, id: ID },
    });
  });

  it('refuses a write while offline, away, or busy', () => {
    expect(run('StopAsked', {}, dataWith({ block: 'Offline' }))).toEqual({});
    expect(run('StopAsked', {}, dataWith({ block: 'Away' }))).toEqual({});
    expect(
      run('StopAsked', {}, dataWith({ model: { busy: 'resume' } })),
    ).toEqual({});
  });

  it('resumes only a stopped or failed video', () => {
    expect(run('ResumeAsked', {}, dataWith())).toEqual({});
    for (const state of ['stopped', 'failed'] as const) {
      const result = run(
        'ResumeAsked',
        {},
        dataWith({ video: videoWith({ state }) }),
      );
      expect(commandOf(result)?.name).toBe('resume');
    }
  });

  it('asks before it deletes, then deletes and goes back', () => {
    expect(run('DeleteConfirmed', {}, dataWith())).toEqual({});
    expect(run('DeleteAsked', {}, dataWith())['model']).toEqual({
      sheet: 'delete',
      problem: null,
    });
    const asked = dataWith({ model: { sheet: 'delete' } });
    const result = run('DeleteConfirmed', {}, asked);
    expect(result['model']).toEqual({ busy: 'remove', problem: null });
    expect(commandOf(result)?.name).toBe('remove');
    const removed = run(
      'Ended',
      { action: 'remove', failed: null },
      dataWith({ model: { sheet: 'delete', busy: 'remove' } }),
    );
    expect(removed['model']).toEqual({ sheet: 'none' });
    expect(commandOf(removed)?.name).toBe('back to');
  });

  it('says what went wrong, and frees the action again', () => {
    expect(
      run(
        'Ended',
        { action: 'stop', failed: 'Couldn’t reach its Computer.' },
        dataWith({ model: { busy: 'stop' } }),
      ),
    ).toEqual({
      model: { busy: null, problem: 'Couldn’t reach its Computer.' },
    });
  });
});

describe('what the working screen says', () => {
  it('says the step running, how far the whole video is, and its latest line', () => {
    const data = dataWith();
    const now = progressOf(data);
    expect(now).toMatchObject({
      label: 'Transcribing',
      latest: 'Transcribing 12:03 of 42:10',
      stopped: false,
    });
    expect(now!.overall).toBeCloseTo(0.417);
    expect(now!.label).not.toContain('of 8');
    const steps = stepsOf(data);
    expect(steps).toHaveLength(8);
    expect(steps[3]).toEqual({
      step: 'transcribe',
      title: 'Transcribing',
      mark: 'running',
    });
  });

  it('has no title until the video has one', () => {
    expect(titleOf(dataWith())).toBe('A river valley, walked');
    expect(titleOf(dataWith({ video: videoWith({ title: null }) }))).toBeNull();
  });

  it('says why a queued video waits', () => {
    const queued = (waiting: 'setup' | 'lane') =>
      dataWith({
        video: videoWith({
          state: 'queued',
          waiting,
          steps: videoWith().steps.map((step) => ({
            ...step,
            state: 'pending',
            progress: null,
          })),
        }),
      });
    expect(progressOf(queued('setup'))!.label).toBe('Waiting for setup');
    expect(progressOf(queued('lane'))!.label).toBe('Waiting for another video');
    expect(progressOf(queued('lane'))!.overall).toBe(0);
  });

  it('says where a stopped video stopped, and that its steps are kept', () => {
    expect(
      progressOf(dataWith({ video: videoWith({ state: 'stopped' }) })),
    ).toMatchObject({
      label: 'Stopped while transcribing',
      latest: 'Finished steps are kept.',
      stopped: true,
    });
  });

  it('gives the reason a write is off', () => {
    expect(reasonOf(dataWith())).toBeNull();
    expect(reasonOf(dataWith({ block: 'Away' }))).toBe(
      'You can change this video once Ada-MacBook is back.',
    );
  });
});
