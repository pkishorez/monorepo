import { Effect, Exit, Scope } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { Transports } from '@kestack/connect-plugin/ui';
import page from '../../index.tsx';
import { serverOn } from '../../../fake.ts';

vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
}));

vi.stubGlobal('Uint8Array', new TextEncoder().encode('').constructor);

Element.prototype.scrollIntoView = () => {};

Element.prototype.scrollTo = () => {};

Object.defineProperty(Element.prototype, 'getAnimations', {
  configurable: true,
  value: () => [],
});

let scope = Effect.runSync(Scope.make());

afterEach(async () => {
  await Effect.runPromise(Scope.close(scope, Exit.void));
  scope = Effect.runSync(Scope.make());
  document.body.innerHTML = '';
});

const LINK = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

const OVER_THE_WATCH = '[role="dialog"]:not([data-slot="watch-page"])';

const mounted = async () => {
  const ada = await Effect.runPromise(Scope.provide(serverOn('ada'), scope));
  const root = document.createElement('div');
  document.body.append(root);
  const unmount = page.mount(root, {
    transport: Transports.fake({
      computers: [{ id: 'ada', name: 'Ada-MacBook', online: true }],
      protocol: () => ada.protocol,
    }),
  });
  return { ada, unmount };
};

const says = (...texts: ReadonlyArray<string>) =>
  vi.waitFor(
    () => {
      for (const text of texts)
        expect(document.body.textContent).toContain(text);
    },
    { timeout: 5_000 },
  );

const buttonOf = (name: string) =>
  [...document.querySelectorAll('button')].find(
    (button) =>
      button.closest('[inert]') === null &&
      (button.getAttribute('aria-label')?.startsWith(name) ||
        button.textContent?.trim().startsWith(name)),
  );

const touch = (on: Element, type: string, x: number) =>
  on.dispatchEvent(
    Object.assign(
      new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: 20,
      }),
      { pointerId: 1, pointerType: 'touch', isPrimary: true },
    ),
  );

const swipe = async (
  on: Element | null | undefined,
  from: number,
  to: number,
) => {
  expect(on).toBeDefined();
  if (on === null || on === undefined) return;
  touch(on, 'pointerdown', from);
  for (let step = 1; step <= 10; step += 1) {
    await new Promise((next) => setTimeout(next, 16));
    touch(on, 'pointermove', from + ((to - from) * step) / 10);
  }
  touch(on, 'pointerup', to);
};

const press = (name: string) => {
  const found = buttonOf(name);
  expect(found, name).toBeDefined();
  found?.click();
};

const item = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
    (each) => each.textContent?.trim() === name,
  );

const movesTo = (folder: string) =>
  vi.waitFor(() => {
    const dialog = document.querySelector(OVER_THE_WATCH);
    const chip = [...(dialog?.querySelectorAll('button') ?? [])].find((each) =>
      each.textContent?.startsWith(folder),
    );
    expect(chip).toBeDefined();
    chip?.click();
  });

it('offers the link it is opened with, saves it, and drops it from the address', async () => {
  history.replaceState(null, '', `/?add=${encodeURIComponent(LINK)}&tab=1`);
  const { ada, unmount } = await mounted();
  await says('A talk worth watching', 'Add to Library', 'Get it ready');
  const field = document.querySelector<HTMLInputElement>('input[type="url"]');
  expect(field?.value).toBe(LINK);
  press('Save');
  await vi.waitFor(() => expect(location.search).toBe('?tab=1'), {
    timeout: 5_000,
  });
  await says('Added to Up next');
  const { items } = await Effect.runPromise(ada.client.list_items({}));
  expect(items.map(({ url }) => url)).toContain(LINK);
  unmount();
}, 20_000);

it('opens a video, shortens it, reads what it holds, and files it when done', async () => {
  const { ada, unmount } = await mounted();
  await says('A talk worth watching');
  press('Open “A talk worth watching”');
  await says('Trim and sum up', 'Done');
  expect(document.querySelector('video')?.src).toContain('items/talk');
  press('Trim and sum up');
  await says('Long pauses get shorter.', 'today we look at how');
  await vi.waitFor(() => expect(buttonOf('Playing: Short')).toBeDefined());
  buttonOf('Playing: Short')?.click();
  await vi.waitFor(() => expect(item('What was cut')).toBeDefined());
  item('What was cut')?.click();
  await says('sponsor read for a VPN');
  press('Close');
  press('Done');
  await vi.waitFor(() => expect(buttonOf('Move to folder')).toBeDefined());
  expect(document.querySelector(OVER_THE_WATCH)).toBeNull();
  expect(buttonOf('Put in Up next')).toBeDefined();
  press('Move to folder');
  await says('Move to a folder', 'Trips');
  await movesTo('Trips');
  await says('Moved to Trips');
  await vi.waitFor(async () => {
    const talk = await Effect.runPromise(ada.client.item_info({ id: 'talk' }));
    expect(talk).toMatchObject({ next: false, folder: 'Trips' });
  });
  unmount();
}, 20_000);

it('opens an item’s actions when its row is held, and asks before it deletes', async () => {
  const { ada, unmount } = await mounted();
  await says('A talk worth watching');
  const row = buttonOf('Open “A talk worth watching”');
  if (row === undefined) throw new Error('No row');
  touch(row, 'pointerdown', 40);
  await says('Open the web page');
  touch(row, 'pointerup', 40);
  row.click();
  expect(buttonOf('Back to the library')).toBeUndefined();
  item('Delete')?.click();
  await says(
    'Delete this for good?',
    '“A talk worth watching” is deleted from Ada-MacBook, with its file.',
  );
  press('Delete');
  await vi.waitFor(async () => {
    const { items } = await Effect.runPromise(ada.client.list_items({}));
    expect(items.map(({ id }) => id)).not.toContain('talk');
  });
  unmount();
}, 20_000);

it('finishes a row swiped left to right, and leaves one swiped the other way', async () => {
  const { ada, unmount } = await mounted();
  await says('A talk worth watching');
  await swipe(buttonOf('Open “A talk worth watching”'), 320, 20);
  expect(buttonOf('Move to folder')).toBeUndefined();
  await swipe(buttonOf('Open “A talk worth watching”'), 20, 320);
  await says('Done', 'Move to folder');
  await vi.waitFor(async () => {
    const talk = await Effect.runPromise(ada.client.item_info({ id: 'talk' }));
    expect(talk).toMatchObject({ next: false, folder: null });
  });
  unmount();
}, 20_000);

it('goes back from a page swiped left to right, to the folder it was opened from', async () => {
  const { unmount } = await mounted();
  await says('A talk worth watching');
  press('Vault');
  await vi.waitFor(() => expect(buttonOf('Trips')).toBeDefined());
  press('Trips');
  await vi.waitFor(() => expect(buttonOf('Back to the Vault')).toBeDefined());
  const kept = [...document.querySelectorAll('[aria-label="Kept"] button')].at(
    0,
  );
  (kept as HTMLButtonElement).click();
  await vi.waitFor(() => expect(buttonOf('Back to the library')).toBeDefined());
  await swipe(buttonOf('Put in Up next'), 20, 700);
  await vi.waitFor(() => expect(buttonOf('Back to the Vault')).toBeDefined());
  expect(buttonOf('Back to the library')).toBeUndefined();
  await swipe(document.querySelector('[aria-label="Kept"]'), 20, 700);
  await vi.waitFor(() => expect(buttonOf('Trips')).toBeDefined());
  expect(buttonOf('Back to the Vault')).toBeUndefined();
  unmount();
}, 20_000);

it('shows a bookmark’s own page first, with its summary and text in a drawer', async () => {
  const { unmount } = await mounted();
  await says('A talk worth watching');
  press('Vault');
  await vi.waitFor(() => expect(buttonOf('Trips')).toBeDefined());
  press('Trips');
  await vi.waitFor(() => expect(buttonOf('Open “On quiet')).toBeDefined());
  press('Open “On quiet');
  await vi.waitFor(() =>
    expect(document.querySelector('iframe')?.src).toBe(
      'https://essays.example.com/on-quiet',
    ),
  );
  expect(document.querySelector('iframe')?.getAttribute('sandbox')).toContain(
    'allow-same-origin',
  );
  expect(buttonOf('Put in Up next')).toBeDefined();
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  press('Summary');
  await vi.waitFor(() =>
    expect(
      [...document.querySelectorAll('[role="dialog"] [role="tab"]')].map(
        (tab) => tab.textContent,
      ),
    ).toEqual(['SummarySummary', 'TextText']),
  );
  unmount();
}, 20_000);
