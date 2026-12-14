import { Layer, Stream } from 'effect';
import { fakeHost } from '@kestack/connect-plugin-ui/testing';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageShell, Plugin, type Session, Transports } from '../ui.ts';
import { BooksPlugin } from './books.ts';
import './media.ts';

vi.mock('../../../ui/src/store/tree/pool.ts', async () => ({
  poolHere: (await import('./pool.ts')).pool,
}));

const Page = Actor.define('FakePage', {}).build({});

const page = Plugin.ui(
  BooksPlugin,
  View.make(Page, () => <PageShell>A shelf</PageShell>),
  {
    shows: 'one',
    fake: { world: {} as never, Stories: () => null },
  },
);

const ADA: Session = {
  account: 'ada',
  computers: [
    { id: 'mac', name: 'Ada-MacBook', online: true, version: '1.2.0' },
  ],
  ui: '1.2.0',
};

afterEach(() => {
  document.body.replaceChildren();
});

const text = () => document.body.textContent ?? '';

describe('fake mode', () => {
  it('turns fake mode on from a press anywhere on its row under About', async () => {
    const root = document.createElement('div');
    document.body.append(root);
    const unmount = page.mount(root, {
      host: fakeHost({ storage: 'persistent' }).layer,
      transport: Transports.fake({
        session: Stream.concat(Stream.make(ADA), Stream.never),
        reach: Stream.concat(
          Stream.make({ _tag: 'Answers' } as const),
          Stream.never,
        ),
        protocol: () => Layer.empty as never,
      }),
      reload: vi.fn(),
    });
    await vi.waitFor(() => expect(text()).toContain('A shelf'));
    [...document.querySelectorAll('button')]
      .find((each) => each.textContent?.trim().startsWith('Books'))!
      .click();
    const tab = await vi.waitFor(() => {
      const found = [...document.querySelectorAll('[role=tab]')].find((each) =>
        each.textContent?.startsWith('About'),
      );
      expect(found).toBeDefined();
      return found as HTMLElement;
    });
    tab.click();
    await vi.waitFor(() => expect(text()).toContain('Saved on this'));
    const row = await vi.waitFor(() => {
      const found = [...document.querySelectorAll('label')].find((each) =>
        each.textContent?.startsWith('Fake mode'),
      );
      expect(found).toBeDefined();
      return found as HTMLLabelElement;
    });
    (row.querySelector('span') as HTMLElement).click();
    await vi.waitFor(() =>
      expect(sessionStorage.getItem('connect:fake:books')).toBe('on'),
    );
    unmount();
  });
});
