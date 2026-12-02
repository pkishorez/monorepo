import type { InstanceOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { describe, expect, it } from 'vitest';
import { router } from '../../../logic/shared/index.ts';
import { init, updates } from '../logic/index.ts';
import type { SandboxShape } from '../logic/shared/index.ts';

type Model = InstanceOf<typeof SandboxShape>['model'];

const call = (name: keyof typeof updates, message: object, model: Model) =>
  (updates[name] as (...given: ReadonlyArray<unknown>) => object)(
    { _tag: name, ...message },
    { model },
  ) as { readonly model?: Partial<Model>; readonly command?: unknown };

const fresh = (): Model =>
  init({ computer: 'ada', plugin: 'custom-notes' }).model;

const question = (id: string) => ({
  id,
  title: 'Delete?',
  body: 'For every device.',
  confirm: 'Delete',
  destructive: true,
});

describe('a Sandbox', () => {
  it('moves the App to the path its page asks for, as a URL of its own', () => {
    expect(
      call('Moved', { path: '/n/1', replace: false }, fresh()).command,
    ).toEqual(
      Router.push(
        router.Custom({ computer: 'ada', plugin: 'custom-notes', at: '/n/1' }),
      ),
    );
    expect(
      call('Moved', { path: '/', replace: true }, fresh()).command,
    ).toEqual(
      Router.replace(
        router.Custom({ computer: 'ada', plugin: 'custom-notes' }),
      ),
    );
  });

  it('answers a question still open with no when another is asked', () => {
    const asked = { ...fresh(), question: question('first') };
    expect(
      call('Asked', { question: question('second') }, asked).model,
    ).toEqual({
      question: question('second'),
      answered: { id: 'first', yes: false },
    });
  });

  it('takes an answer only for the question it is showing', () => {
    const asked = { ...fresh(), question: question('one') };
    expect(call('Answered', { id: 'other', yes: true }, asked)).toEqual({});
    expect(call('Answered', { id: 'one', yes: true }, asked).model).toEqual({
      question: null,
      answered: { id: 'one', yes: true },
    });
  });

  it('shows its last three messages, and forgets one dismissed', () => {
    let model = fresh();
    for (const id of ['a', 'b', 'c', 'd'])
      model = {
        ...model,
        ...call('Noted', { note: { id, text: id, tone: 'info' } }, model).model,
      };
    expect(model.notes.map(({ id }) => id)).toEqual(['b', 'c', 'd']);
    expect(call('NoteGone', { id: 'c' }, model).model?.notes).toHaveLength(2);
  });

  it('reads its page again, from nothing, when reloaded', () => {
    const shown = {
      ...fresh(),
      page: { hash: 'h', token: 't', document: '<p>' },
      failed: 'no',
    };
    expect(call('Reloaded', {}, shown).model).toEqual({
      reads: 1,
      page: null,
      failed: null,
    });
  });
});
