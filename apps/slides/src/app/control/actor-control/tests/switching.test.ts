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

const entry = (id: string, title: string, builtAt: number | null) => ({
  id,
  title,
  description: '',
  path: `/decks/${id}`,
  changedAt: 1,
  builtAt,
});
const decks = [entry('orbit', 'Orbit', 2), entry('kinetic', 'Kinetic', 2)];

const setup = (): Snapshot => {
  const first = init({ deck: 'orbit' } as never);
  return {
    ...first,
    model: {
      ...first.model,
      decks,
      slides: [{ title: 'Cover', notes: '', steps: 0 }],
      preview: 3,
    },
  };
};
describe('Switching the Deck', () => {
  it('names the Show after the Deck once the list arrives', () => {
    const first = init({ deck: 'kinetic' } as never);
    expect(run(first, { _tag: 'Catalogued', decks }).model?.title).toBe(
      'Kinetic',
    );
  });

  it('starts the new Deck from its first slide', () => {
    const result = run(setup(), { _tag: 'Switched', deck: 'kinetic' });
    expect(result.model).toMatchObject({
      deck: 'kinetic',
      title: 'Kinetic',
      slides: [],
      preview: 0,
    });
  });

  it('can drop the slides and share windows only', () => {
    expect(run(setup(), { _tag: 'Switched', deck: null }).model).toMatchObject({
      deck: null,
      title: 'Windows only',
    });
  });

  it('does nothing when the same Deck is picked again', () => {
    expect(run(setup(), { _tag: 'Switched', deck: 'orbit' })).toEqual({});
  });
});

describe('The Stage menu', () => {
  it('shows the window picked from it', () => {
    const shown = run(
      { ...setup(), state: { _tag: 'Playing', report: null } },
      { _tag: 'Picked', id: 'window:7' },
    );
    expect(shown.model?.selected).toBe('window:7');
  });

  it('steps the slides when the Stage hears an arrow key', () => {
    const heard = run(
      { ...setup(), state: { _tag: 'Playing', report: null } },
      { _tag: 'Heard', signal: { _tag: 'Stepped', by: 1 } },
    );
    expect(heard.command).toBeDefined();
  });

  it('flips the choice it names', () => {
    expect(run(setup(), { _tag: 'Chosen', pick: 'follow' }).model?.follow).toBe(
      false,
    );
    expect(run(setup(), { _tag: 'Chosen', pick: 'onTop' }).model?.onTop).toBe(
      true,
    );
  });
});
