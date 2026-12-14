import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Context, Effect, Layer } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { Host } from '../services/host/contract/index.ts';
import { fakeHost } from '../services/host/fake/index.ts';
import { HostContext } from '../shared/index.ts';
import { FileNotFound } from '@kestack/connect-host-contract';
import { FileImage, Link, useSaveFile } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  document.body.replaceChildren();
});

const hosted = () => {
  const { layer, host } = fakeHost();
  const service = Effect.runSync(
    Effect.scoped(Layer.build(layer).pipe(Effect.map(Context.get(Host)))),
  );
  return { host, service };
};

function SaveButton({ name }: { readonly name: string }) {
  const save = useSaveFile();
  return (
    <button type="button" onClick={() => save({ name, data: 'hello' })}>
      Save
    </button>
  );
}

const drawn = (page: React.ReactNode) => {
  const box = document.createElement('div');
  document.body.append(box);
  const root = createRoot(box);
  act(() => root.render(page));
  return box;
};

it('opens a link through the Hub, never as a popup of the frame', () => {
  const { host, service } = hosted();
  const box = drawn(
    <HostContext value={service}>
      <Link href="https://example.com/post">The post</Link>
    </HostContext>,
  );
  const link = box.querySelector('a')!;
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  const click = new MouseEvent('click', { bubbles: true, cancelable: true });
  act(() => link.dispatchEvent(click));
  expect(click.defaultPrevented).toBe(true);
  expect(host.opened).toEqual(['https://example.com/post']);
});

it.each([
  ['lesson.txt', 'lesson.txt'],
  ['A/B: part 1.txt', 'A-B: part 1.txt'],
  ['..', 'file'],
  [`${'x'.repeat(300)}.txt`, `${'x'.repeat(196)}.txt`],
])(
  'saves %s the page made through the Hub, as UTF-8 text named %s',
  async (name, named) => {
    const { host, service } = hosted();
    const box = drawn(
      <HostContext value={service}>
        <SaveButton name={name} />
      </HostContext>,
    );
    act(() => box.querySelector('button')!.click());
    await vi.waitFor(() => expect(host.saved).toHaveLength(1));
    const [saved] = host.saved;
    expect(saved?.name).toBe(named);
    expect(saved?.type).toBe('text/plain;charset=utf-8');
    expect(new TextDecoder().decode(saved?.bytes)).toBe('hello');
  },
);

it('shows one of the Plugin’s Files as a picture by the link the Hub gives, and the fallback when there is none', async () => {
  const asked: Array<string> = [];
  const { layer } = fakeHost({
    onFileLink: ({ computer, path }) => {
      asked.push(`${computer} ${path}`);
      return path === 'items/a/picture'
        ? Effect.succeed({
            url: 'https://connect.test/p/library/file/token',
            until: Date.now() + 3_600_000,
          })
        : Effect.fail(new FileNotFound({ path }));
    },
  });
  const service = Effect.runSync(
    Effect.scoped(Layer.build(layer).pipe(Effect.map(Context.get(Host)))),
  );
  const box = drawn(
    <HostContext value={service}>
      <FileImage
        computer="mac"
        file="/c/mac/files/items/a/picture"
        alt=""
        fallback={<span>A</span>}
      />
      <FileImage
        computer="mac"
        file="/c/mac/files/items/gone/picture"
        alt=""
        fallback={<span>G</span>}
      />
      <FileImage
        computer="mac"
        file="https://i.example.com/thumb.jpg"
        alt=""
        fallback={<span>T</span>}
      />
    </HostContext>,
  );
  await vi.waitFor(() =>
    expect(box.querySelector('img')?.getAttribute('src')).toBe(
      'https://connect.test/p/library/file/token',
    ),
  );
  expect(box.textContent).toBe('GT');
  expect(asked.toSorted()).toEqual([
    'mac items/a/picture',
    'mac items/gone/picture',
  ]);
});
