import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { FakeApps } from '../index.js';

type Steps = Effect.Success<ReturnType<typeof Story.make<typeof FakeApps>>>;

const story = <A>(use: (s: Steps) => A) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(FakeApps), use)));

describe('FakeApps', () => {
  it('builds each app it is asked to again at once, and says which failed', () =>
    story((s) => {
      s.send({ _tag: 'RebuildAsked', id: 'shop' })
        .send({ _tag: 'RebuildAsked', id: 'docs' })
        .send({ _tag: 'RebuildAsked', id: 'shop' });
      expect(s.model.rebuilding).toEqual(['shop', 'docs']);
      s.send({ _tag: 'RebuildRefused', id: 'shop', message: 'It broke.' });
      expect(s.model).toMatchObject({
        rebuilding: ['docs'],
        unbuilt: { id: 'shop', message: 'It broke.' },
      });
      s.send({ _tag: 'RebuildAsked', id: 'shop' });
      expect(s.model.unbuilt).toBeNull();
    }));

  it('removes an app no tab has open at once', () =>
    story((s) => {
      s.send({ _tag: 'RemoveAsked', id: 'shop' });
      expect(s.model.removing).toBeNull();
      expect(s.running).toEqual([
        { kind: 'command', name: 'remove', args: { id: 'shop' } },
      ]);
      s.resolve('remove', { _tag: 'Removed' });
    }));

  it('opens the app it adds, and asks again when the folder is refused', () =>
    story((s) => {
      s.send({ _tag: 'StartAsked' }).send({
        _tag: 'FolderChosen',
        folder: ' ',
      });
      expect(s.state).toEqual({ _tag: 'Choosing', refused: null });
      s.send({ _tag: 'FolderChosen', folder: ' /code/shop ' });
      expect(s.state).toEqual({ _tag: 'Adding', folder: '/code/shop' });
      s.send({ _tag: 'Refused', message: 'No package.json.' });
      expect(s.state).toEqual({
        _tag: 'Choosing',
        refused: 'No package.json.',
      });
    }));
});
