import { describe, expect, it } from 'vitest';
import { init, liveUpdates, updates } from '../logic/updates.ts';

type Snapshot = ReturnType<typeof init>;
type Model = Snapshot['model'];

const slides = [
  { title: 'Cover', notes: '', steps: 0 },
  { title: 'Idea', notes: '', steps: 2 },
  { title: 'Thanks', notes: '', steps: 0 },
];
const chrome = { id: 'window:1:0', app: 'Google Chrome', title: 'Docs' };

const start = (
  deck: string | null = 'orbit',
  model: Partial<Model> = {},
): Snapshot => {
  const first = init({ deck } as never);
  return {
    ...first,
    model: { ...first.model, slides, watched: [chrome], ...model },
  };
};

const after = (
  snapshot: Snapshot,
  message: { readonly _tag: string } & Record<string, unknown>,
): Snapshot => {
  const update = (
    {
      ...updates,
      ...(snapshot.state._tag === 'Live' ? liveUpdates : {}),
    } as Record<
      string,
      (
        message: never,
        snapshot: never,
      ) => Partial<Snapshot> & { model?: Partial<Model> }
    >
  )[message._tag]!;
  const result = update(message as never, snapshot as never);
  return {
    model: { ...snapshot.model, ...result.model },
    state: result.state ?? snapshot.state,
  } as Snapshot;
};

const focused = (focus: Record<string, unknown>) => ({
  _tag: 'Focused',
  focus,
});

describe('Stage', () => {
  it('shows the Slides with a Deck, and waits for a window without one', () => {
    expect(start().state._tag).toBe('Slides');
    expect(start(null).state._tag).toBe('Waiting');
  });

  it('follows focus into a Watched Source and stays there when the Stage is clicked', () => {
    let stage = after(start(), focused({ _tag: 'Window', ...chrome }));
    expect(stage.state).toEqual({ _tag: 'Live', id: chrome.id });
    stage = after(stage, focused({ _tag: 'Stage' }));
    expect(stage.state).toEqual({ _tag: 'Live', id: chrome.id });
  });

  it('ignores windows that are not watched, the Control, and focus while Follow focus is off', () => {
    const other = focused({
      _tag: 'Window',
      id: 'window:2:0',
      app: 'Notes',
      title: 'x',
    });
    expect(after(start(), other).state._tag).toBe('Slides');
    expect(after(start(), focused({ _tag: 'Control' })).state._tag).toBe(
      'Slides',
    );
    expect(
      after(
        start('orbit', { follow: false }),
        focused({ _tag: 'Window', ...chrome }),
      ).state._tag,
    ).toBe('Slides');
  });

  it('keeps showing the last window when the Stage is focused in a sources-only Show', () => {
    const live = after(start(null), focused({ _tag: 'Window', ...chrome }));
    expect(after(live, focused({ _tag: 'Stage' })).state).toEqual({
      _tag: 'Live',
      id: chrome.id,
    });
  });

  it('goes back to the Slides when the live window closes or stops being watched', () => {
    const live = after(start(), focused({ _tag: 'Window', ...chrome }));
    expect(after(live, { _tag: 'Lost', id: chrome.id }).state._tag).toBe(
      'Slides',
    );
    const unwatched = after(live, {
      _tag: 'Heard',
      signal: {
        _tag: 'Configured',
        deck: 'orbit',
        watched: [],
        follow: true,
        stageSize: { width: 1280, height: 720 },
        ratio: 2,
      },
    });
    expect(unwatched.state._tag).toBe('Slides');
  });

  it('shows a window picked by hand in the Control, even one that is not focused', () => {
    const picked = after(start(), {
      _tag: 'Heard',
      signal: { _tag: 'Picked', id: chrome.id },
    });
    expect(picked.state).toEqual({ _tag: 'Live', id: chrome.id });
    expect(
      after(picked, {
        _tag: 'Heard',
        signal: { _tag: 'Went', slide: 2, step: 0 },
      }).state._tag,
    ).toBe('Slides');
  });

  it('takes the slides size from the Control', () => {
    const sized = after(start(), {
      _tag: 'Heard',
      signal: {
        _tag: 'Configured',
        deck: 'orbit',
        watched: [chrome],
        follow: true,
        stageSize: { width: 1920, height: 1080 },
        ratio: 2,
      },
    });
    expect(sized.model.stageSize).toEqual({ width: 1920, height: 1080 });
  });

  it('moves to the slide the Control asks for, which also leaves a live window', () => {
    const live = after(start(), focused({ _tag: 'Window', ...chrome }));
    const went = after(live, {
      _tag: 'Heard',
      signal: { _tag: 'Went', slide: 1, step: 2 },
    });
    expect([went.model.slide, went.model.step, went.state._tag]).toEqual([
      1,
      2,
      'Slides',
    ]);
  });

  it('plays another Deck from its start when the Control switches', () => {
    const moved = after(start(), {
      _tag: 'Heard',
      signal: { _tag: 'Went', slide: 2, step: 0 },
    });
    const switched = after(moved, {
      _tag: 'Heard',
      signal: {
        _tag: 'Configured',
        deck: 'kinetic',
        watched: [chrome],
        follow: true,
        stageSize: { width: 1280, height: 720 },
        ratio: 2,
      },
    });
    expect([
      switched.model.deck,
      switched.model.slide,
      switched.model.slides.length,
      switched.state._tag,
    ]).toEqual(['kinetic', 0, 0, 'Slides']);
    const windowsOnly = after(switched, {
      _tag: 'Heard',
      signal: {
        _tag: 'Configured',
        deck: null,
        watched: [chrome],
        follow: true,
        stageSize: { width: 1280, height: 720 },
        ratio: 2,
      },
    });
    expect(windowsOnly.state._tag).toBe('Waiting');
  });
});
