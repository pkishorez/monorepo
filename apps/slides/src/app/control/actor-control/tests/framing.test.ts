import { describe, expect, it } from 'vitest';
import { init, playingUpdates, updates } from '../logic/updates.ts';

const source = {
  id: 'window:1',
  kind: 'window' as const,
  app: 'kitty',
  title: 'tmux',
  thumbnail: '',
  icon: null,
};

type Model = ReturnType<typeof init>['model'];
const apply = (model: Model, result: { readonly model?: Partial<Model> }) => ({
  ...model,
  ...result.model,
});
const call = (name: string, message: object, model: Model) =>
  (
    (updates as Record<string, unknown>)[name] as (
      message: never,
      snapshot: never,
    ) => { readonly model?: Partial<Model> }
  )(message as never, { model, state: { _tag: 'Setup' } } as never);

describe('Framing a window', () => {
  it('opens the framing view as soon as a window is added', () => {
    const start = init({ deck: 'orbit' } as never).model;
    const added = apply(start, call('Toggled', { source }, start));
    expect(added.selected).toBe('window:1');

    const removed = apply(added, call('Toggled', { source }, added));
    expect(removed.selected).toBeNull();
  });

  it('keeps a frame on the window and drops it for the whole window', () => {
    const start = init({ deck: null } as never).model;
    const added = apply(start, call('Toggled', { source }, start));
    const frame = { mode: 'window' as const, zoom: 1.5 };
    const framed = apply(
      added,
      call('Framed', { id: 'window:1', frame }, added),
    );
    expect(framed.watched[0]?.frame).toEqual(frame);

    const whole = apply(
      framed,
      call('Framed', { id: 'window:1', frame: null }, framed),
    );
    expect(whole.watched[0]?.frame).toBeUndefined();
  });

  it('goes back to the slides when the Slides row is picked', () => {
    const start = { ...init({ deck: 'orbit' } as never).model, selected: 'x' };
    const result = playingUpdates.Picked!(
      { id: null } as never,
      { model: start, state: { _tag: 'Playing', report: null } } as never,
    ) as { readonly model: Partial<Model> };
    expect(result.model.selected).toBeNull();
  });
});
