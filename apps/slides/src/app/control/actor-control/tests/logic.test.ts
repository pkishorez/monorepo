import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type {
  ExploreOptions,
  Steps,
  StoryRecord,
} from '@kestack/kabuki/fake/types';
import { Control } from '../index.ts';

const source = {
  id: 'window:1',
  kind: 'window' as const,
  app: 'kitty',
  title: 'tmux',
  thumbnail: '',
  icon: null,
};

const entry = (id: string, title: string) => ({
  id,
  title,
  description: '',
  path: `/decks/${id}`,
  changedAt: 1,
  builtAt: 2,
});
const decks = [entry('orbit', 'Orbit'), entry('kinetic', 'Kinetic')];
const slides = [
  { title: 'Cover', notes: '', steps: 1 },
  { title: 'Idea', notes: '', steps: 0 },
];

type Controlling = Steps<typeof Control>;

const story = (deck: string | null, play: (s: Controlling) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Control, { input: { deck } }), play)),
  );

const reported = (slide: number, step: number, live: string | null) =>
  ({
    _tag: 'Heard',
    signal: {
      _tag: 'Reported',
      slide,
      step,
      slides,
      showing:
        live === null
          ? ({ _tag: 'Slides' } as const)
          : ({ _tag: 'Live', id: live } as const),
    },
  }) as const;

const playing = (s: Controlling) =>
  s.send({ _tag: 'Started' }).expectRunning('openStage');

describe('Setup', () => {
  it('starts at 1280 × 720 with Always on top off', () =>
    story('orbit', (s) => {
      expect(s.state).toEqual({ _tag: 'Setup' });
      expect([s.model.stageSize, s.model.onTop, s.model.hidden]).toEqual([
        { width: 1280, height: 720 },
        false,
        false,
      ]);
    }));

  it('previews the slides one at a time, within the Deck', () =>
    story('orbit', (s) => {
      s.send({ _tag: 'Loaded', title: 'Orbit', slides })
        .send({ _tag: 'Stepped', by: 1 })
        .send({ _tag: 'Stepped', by: 1 });
      expect(s.model.preview).toBe(1);
      s.send({ _tag: 'Went', slide: 0, step: 0 });
      expect(s.model.preview).toBe(0);
    }));

  it('asks for a fresh list and stops spinning once it arrives', () =>
    story(null, (s) => {
      s.send({ _tag: 'Reloaded' });
      expect([s.model.reloads, s.model.reloading]).toEqual([1, true]);
      s.expectRunning('list', 'Setup:1').resolve('list', 'Setup:1', {
        _tag: 'Listed',
        sources: [],
        permission: 'granted',
      });
      expect(s.model.reloading).toBe(false);
    }));

  it('keeps the slides size picked', () =>
    story('orbit', (s) => {
      const size = { width: 1920, height: 1080 };
      s.send({ _tag: 'Resized', size });
      expect(s.model.stageSize).toEqual(size);
    }));

  it('keeps Always on top before the Stage is open', () =>
    story('orbit', (s) => {
      s.send({ _tag: 'Pinned', onTop: true });
      expect(s.model.onTop).toBe(true);
    }));

  it('does not hide a Stage that is not open', () =>
    story('orbit', (s) => {
      const before = s.model;
      s.send({ _tag: 'Hid', hidden: true });
      expect(s.model).toEqual(before);
    }));

  it('flips the choice it names', () =>
    story('orbit', (s) => {
      s.resolve('picks', { _tag: 'Chosen', pick: 'follow' });
      expect(s.model.follow).toBe(false);
      s.resolve('picks', { _tag: 'Chosen', pick: 'onTop' });
      expect(s.model.onTop).toBe(true);
    }));
});

describe('Switching the Deck', () => {
  const switching = (play: (s: Controlling) => void) =>
    story('orbit', (s) => {
      s.resolve('catalogue', { _tag: 'Catalogued', decks })
        .send({ _tag: 'Loaded', title: 'Orbit', slides })
        .send({ _tag: 'Previewed', slide: 1 });
      play(s);
    });

  it('names the Show after the Deck once the list arrives', () =>
    story('kinetic', (s) => {
      s.resolve('catalogue', { _tag: 'Catalogued', decks });
      expect(s.model.title).toBe('Kinetic');
    }));

  it('starts the new Deck from its first slide', () =>
    switching((s) => {
      s.send({ _tag: 'Switched', deck: 'kinetic' });
      expect(s.model).toMatchObject({
        deck: 'kinetic',
        title: 'Kinetic',
        slides: [],
        preview: 0,
      });
    }));

  it('can drop the slides and share windows only', () =>
    switching((s) => {
      s.send({ _tag: 'Switched', deck: null });
      expect(s.model).toMatchObject({ deck: null, title: 'Windows only' });
    }));

  it('does nothing when the same Deck is picked again', () =>
    switching((s) => {
      const before = s.model;
      s.send({ _tag: 'Switched', deck: 'orbit' });
      expect(s.model).toEqual(before);
    }));
});

describe('Framing a window', () => {
  it('opens the framing view as soon as a window is added', () =>
    story('orbit', (s) => {
      s.send({ _tag: 'Toggled', source });
      expect(s.model.selected).toBe('window:1');
      s.send({ _tag: 'Toggled', source });
      expect(s.model.selected).toBeNull();
    }));

  it('keeps a frame on the window and drops it for the whole window', () =>
    story(null, (s) => {
      const frame = { mode: 'window' as const, zoom: 1.5 };
      s.send({ _tag: 'Toggled', source }).send({
        _tag: 'Framed',
        id: 'window:1',
        frame,
      });
      expect(s.model.watched[0]?.frame).toEqual(frame);
      s.send({ _tag: 'Framed', id: 'window:1', frame: null });
      expect(s.model.watched[0]?.frame).toBeUndefined();
    }));
});

describe('Playing', () => {
  it('opens the Stage on the Deck, and follows what it reports', () =>
    story('orbit', (s) => {
      s.send({ _tag: 'Started' });
      expect(s.state).toEqual({ _tag: 'Playing', report: null });
      s.expectRunning('openStage').resolve('link', reported(1, 0, null));
      expect(s.state).toEqual({
        _tag: 'Playing',
        report: { slide: 1, step: 0, showing: { _tag: 'Slides' } },
      });
      expect(s.model.slides).toEqual(slides);
    }));

  it('shows the window picked from the Stage menu', () =>
    story('orbit', (s) => {
      playing(s).send({ _tag: 'Picked', id: 'window:7' });
      expect(s.model.selected).toBe('window:7');
      s.expectRunning('signal');
    }));

  it('goes back to the slides when the Slides row is picked', () =>
    story('orbit', (s) => {
      playing(s)
        .send({ _tag: 'Picked', id: 'window:7' })
        .expectRunning('signal')
        .send({ _tag: 'Picked', id: null })
        .expectRunning('signal');
      expect(s.model.selected).toBeNull();
    }));

  it('steps the slides when the Stage hears an arrow key', () =>
    story('orbit', (s) => {
      playing(s)
        .resolve('link', { _tag: 'Heard', signal: { _tag: 'Stepped', by: 1 } })
        .expectRunning('signal');
    }));

  it('hides the Stage while the Show plays', () =>
    story('orbit', (s) => {
      playing(s).send({ _tag: 'Hid', hidden: true });
      expect(s.model.hidden).toBe(true);
      s.expectRunning('showStage');
    }));

  it('shows the Stage again for the next Show', () =>
    story('orbit', (s) => {
      playing(s)
        .send({ _tag: 'Hid', hidden: true })
        .expectRunning('showStage')
        .send({ _tag: 'Ended' })
        .expectRunning('closeStage');
      expect(s.model.hidden).toBe(false);
      playing(s);
      expect(s.model.hidden).toBe(false);
    }));

  it('ends the Show on the slide it played to', () =>
    story('orbit', (s) => {
      playing(s)
        .resolve('link', reported(1, 0, null))
        .send({ _tag: 'Ended' })
        .expectRunning('closeStage');
      expect(s.state).toEqual({ _tag: 'Setup' });
      expect(s.model.preview).toBe(1);
    }));
});

describe('a Stage closed by someone else', () => {
  it('goes back to Setup on the slide it played to', () =>
    story('orbit', (s) => {
      playing(s)
        .send({ _tag: 'Hid', hidden: true })
        .expectRunning('showStage')
        .resolve('link', reported(1, 0, null))
        .resolve('stage', { _tag: 'StageChanged', open: false });
      expect(s.state).toEqual({ _tag: 'Setup' });
      expect([s.model.preview, s.model.hidden]).toEqual([1, false]);
    }));
});

describe('in any order', () => {
  type Explore = ExploreOptions<typeof Control>;

  const workers = {
    list: [
      { _tag: 'Listed', sources: [source], permission: 'granted' },
      { _tag: 'Listed', sources: [], permission: 'denied' },
    ],
    catalogue: [{ _tag: 'Catalogued', decks }],
    stage: [{ _tag: 'StageChanged', open: false }],
    link: [reported(1, 0, null), reported(0, 1, source.id)],
  } satisfies Explore['workers'];

  const messages = [
    { _tag: 'Toggled', source },
    { _tag: 'Selected', id: source.id },
    { _tag: 'Selected', id: null },
    { _tag: 'Switched', deck: 'kinetic' },
    { _tag: 'Switched', deck: null },
    { _tag: 'Started' },
  ] as const;

  const kept = ({ state, model }: StoryRecord<typeof Control>) => {
    if (state._tag === 'Setup') expect(model.hidden).toBe(false);
    if (model.deck === null) expect(model.title).toBe('Windows only');
    expect(new Set(model.watched.map(({ id }) => id)).size).toBe(
      model.watched.length,
    );
    if (model.selected !== null)
      expect(model.watched.map(({ id }) => id)).toContain(model.selected);
  };

  const opensAndCloses: Explore['transition'] = ({
    before,
    message,
    after,
  }) => {
    if (before.state._tag === after.state._tag) return;
    expect(message._tag).toBe(
      after.state._tag === 'Playing' ? 'Started' : 'StageChanged',
    );
  };

  it('keeps its rules in every Story of eight steps: never closed, as each Show it starts asks for one more openStage', () => {
    expect(
      Story.explore(
        Control,
        { input: { deck: 'orbit' } },
        {
          messages,
          workers,
          invariant: kept,
          transition: opensAndCloses,
          depth: 8,
        },
      ),
    ).toEqual({ states: 3435, closed: false });
  });

  it('keeps its rules in generated Stories', () =>
    Effect.runPromise(
      Story.check(
        Control,
        { input: { deck: 'orbit' } },
        {
          workers,
          invariant: ({ state, model }) =>
            state._tag === 'Playing' || !model.hidden,
          transition: ({ before, message, after }) => {
            if (before.state._tag === after.state._tag) return;
            expect(['Started', 'Ended', 'StageChanged']).toContain(
              message._tag,
            );
          },
          runs: 300,
        },
      ),
    ));
});
