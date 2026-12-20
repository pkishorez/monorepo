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

  it('adds the app picked, opens its page, and says why one was refused', () =>
    story((s) => {
      s.send({ _tag: 'StartAsked' });
      expect(s.state).toEqual({ _tag: 'Choosing', refused: null });
      expect(s.children.addApp).toEqual([
        {
          key: '1',
          input: { project: null },
          props: { adding: null, refused: null },
        },
      ]);
      s.childEmit('addApp', '1', { _tag: 'Picked', folder: '/code/shop' });
      expect(s.state).toEqual({ _tag: 'Adding', folder: '/code/shop' });
      expect(s.children.addApp?.[0]?.props.adding).toBe('/code/shop');
      s.resolve('add', { _tag: 'Refused', message: 'No package.json.' });
      expect(s.state).toEqual({
        _tag: 'Choosing',
        refused: 'No package.json.',
      });
      s.childEmit('addApp', '1', {
        _tag: 'Picked',
        folder: '/code/shop',
      }).resolve('add', { _tag: 'Added', id: 'shop' });
      expect(s.state).toEqual({ _tag: 'Idle' });
      expect(s.running).toMatchObject([{ kind: 'command' }]);
      s.expectRunning(s.running[0]!.name);
    }));

  it('opens a fresh Add an app each time it is asked', () =>
    story((s) => {
      s.send({ _tag: 'StartAsked' })
        .send({ _tag: 'Dismissed' })
        .send({ _tag: 'StartAsked' });
      expect(s.children.addApp?.map(({ key }) => key)).toEqual(['2']);
    }));
});
