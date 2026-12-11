import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type Computer,
  PageShell,
  Plugin,
  type Session,
  Transports,
} from '../ui/index.ts';
import { workingOf } from '../ui/working.ts';
import { BooksPlugin } from './books.ts';
import { freshPool } from './pool.ts';

vi.mock('../ui/store/tree/pool.ts', async () => ({
  poolHere: (await import('./pool.ts')).pool,
}));

const Page = Actor.define('WorkingPage', {}).build({});

const page = Plugin.ui(
  BooksPlugin,
  View.make(Page, () => <PageShell title="Books">A shelf</PageShell>),
);

beforeEach(() => {
  freshPool();
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as never;
});

afterEach(() => {
  document.body.replaceChildren();
});

const at = (
  id: string,
  status?: Computer['status'],
  online = true,
): Computer => ({
  id,
  name: id,
  online,
  ...(status === undefined ? {} : { status }),
});

const READY = { _tag: 'Ready' } as const;

const STARTING = { _tag: 'Starting', line: null } as const;

const STOPPED = { _tag: 'Stopped' } as const;

const failed = (why: string) => ({ _tag: 'Failed', why }) as const;

const of = (...computers: ReadonlyArray<Computer>): Session => ({
  account: 'ada',
  computers,
});

describe('workingOf', () => {
  it('works while one Computer is ready, is offline, or never said, or it is stopped everywhere', () => {
    expect(workingOf(of())).toBe('works');
    expect(workingOf(of(at('mac', failed('x')), at('nas', READY)))).toBe(
      'works',
    );
    expect(workingOf(of(at('mac', failed('x')), at('nas', READY, false)))).toBe(
      'works',
    );
    expect(workingOf(of(at('mac')))).toBe('works');
    expect(workingOf(of(at('mac', STOPPED)))).toBe('works');
  });

  it('is broken when it failed on every Computer that should run it', () => {
    expect(workingOf(of(at('mac', failed('x'))))).toBe('broken');
    expect(workingOf(of(at('mac', failed('x')), at('nas', STOPPED)))).toBe(
      'broken',
    );
  });

  it('is settling while one still starts', () => {
    expect(workingOf(of(at('mac', failed('x')), at('nas', STARTING)))).toBe(
      'settling',
    );
  });
});

describe('an app no Computer can run', () => {
  const seen = (root: HTMLElement, check: (text: string) => boolean) =>
    vi.waitFor(() => expect(check(root.textContent ?? '')).toBe(true), {
      timeout: 5_000,
    });

  const reloadOf = (root: HTMLElement) =>
    [...root.querySelectorAll('button')].find((button) =>
      button.textContent?.startsWith('Reload'),
    )!;

  it('says why on each Computer, reloads them, stays while they start, and opens once one is ready', async () => {
    const session = Effect.runSync(
      SubscriptionRef.make(
        of(
          at('mac', failed('Install git.\nInstall node.')),
          at('nas', failed('exited with 3')),
        ),
      ),
    );
    const reloaded: Array<string> = [];
    const root = document.createElement('div');
    document.body.append(root);
    const unmount = page.mount(root, {
      transport: Transports.fake({
        session: Stream.concat(SubscriptionRef.changes(session), Stream.never),
        protocol: () => Layer.empty as never,
        reload: (computer) =>
          Effect.suspend(() => {
            reloaded.push(computer);
            return computer === 'nas'
              ? Effect.fail('Update Connect on nas to reload from here.')
              : Effect.void;
          }),
      }),
    });
    await seen(
      root,
      (text) =>
        text.includes('Books isn’t working') &&
        text.includes('Install git.\nInstall node.') &&
        text.includes('exited with 3') &&
        !text.includes('A shelf'),
    );
    reloadOf(root).click();
    await seen(root, (text) =>
      text.includes('Update Connect on nas to reload from here.'),
    );
    expect(reloaded).toEqual(['mac', 'nas']);
    Effect.runSync(
      SubscriptionRef.set(
        session,
        of(at('mac', STARTING), at('nas', failed('exited with 3'))),
      ),
    );
    await seen(
      root,
      (text) => text.includes('Starting') && text.includes('isn’t working'),
    );
    Effect.runSync(
      SubscriptionRef.set(
        session,
        of(at('mac', READY), at('nas', failed('exited with 3'))),
      ),
    );
    await seen(
      root,
      (text) => text.includes('A shelf') && !text.includes('isn’t working'),
    );
    unmount();
  });
});
