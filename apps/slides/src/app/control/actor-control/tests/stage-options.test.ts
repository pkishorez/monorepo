import { describe, expect, it } from 'vitest';
import {
  init,
  playingUpdates,
  setupUpdates,
  updates,
} from '../logic/updates.ts';

type Snapshot = ReturnType<typeof init>;
type Result = {
  readonly model?: Partial<Snapshot['model']>;
  readonly state?: Snapshot['state'];
  readonly command?: unknown;
};

const run = (
  snapshot: Snapshot,
  message: { readonly _tag: string } & Record<string, unknown>,
): Result => {
  type Handlers = Record<string, (message: never, snapshot: never) => Result>;
  const inState = (
    snapshot.state._tag === 'Playing' ? playingUpdates : setupUpdates
  ) as Handlers;
  const handler = inState[message._tag] ?? (updates as Handlers)[message._tag];
  return handler ? handler(message as never, snapshot as never) : {};
};

const setup = (): Snapshot => init({ deck: 'orbit' } as never);
const playing = (): Snapshot => ({
  ...setup(),
  state: { _tag: 'Playing', report: null },
});

describe('Stage options', () => {
  it('starts at 1280 × 720 with Always on top off', () => {
    expect([
      setup().model.stageSize,
      setup().model.onTop,
      setup().model.hidden,
    ]).toEqual([{ width: 1280, height: 720 }, false, false]);
  });

  it('keeps the slides size picked', () => {
    const size = { width: 1920, height: 1080 };
    expect(run(setup(), { _tag: 'Resized', size }).model?.stageSize).toEqual(
      size,
    );
  });

  it('keeps Always on top before the Stage is open', () => {
    expect(run(setup(), { _tag: 'Pinned', onTop: true }).model?.onTop).toBe(
      true,
    );
  });

  it('hides the Stage only while the Show plays', () => {
    expect(run(setup(), { _tag: 'Hid', hidden: true })).toEqual({});
    const hidden = run(playing(), { _tag: 'Hid', hidden: true });
    expect(hidden.model?.hidden).toBe(true);
    expect(hidden.command).toBeDefined();
  });

  it('shows the Stage again for the next Show', () => {
    const was = { ...playing(), model: { ...playing().model, hidden: true } };
    expect(run(was, { _tag: 'Ended' }).model?.hidden).toBe(false);
    expect(run(setup(), { _tag: 'Started' }).model?.hidden).toBe(false);
  });
});
