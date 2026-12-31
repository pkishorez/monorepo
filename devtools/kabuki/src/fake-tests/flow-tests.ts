import { afterAll, beforeAll, describe, it } from 'vitest';
import { Flow } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import { openFakeApp } from './open-fake-app.ts';
import type { Size } from './open-fake-app.ts';

const BUILD = 120_000;
const FLOW = { timeout: 60_000 };

/**
 * A test of each Flow of a world on a phone and on a desktop, in Chrome, its
 * groups nested as they are written: `vitest -t "<group>"` plays one group.
 */
export const flowTests = (
  folder: string,
  world: Pick<FakeWorld, 'flows'>,
  {
    sizes = ['phone', 'desktop'],
  }: {
    /** The screens it is played on, both when left out. */
    readonly sizes?: ReadonlyArray<Size>;
  } = {},
): void => {
  const { flows } = Flow.list(world);
  let app: Awaited<ReturnType<typeof openFakeApp>> | undefined;
  beforeAll(async () => {
    app = await openFakeApp(folder);
  }, BUILD);
  afterAll(() => app?.close());

  const within = (parent: string | null) => {
    for (const { id, name, kind } of flows.filter(
      (one) => one.parent === parent,
    )) {
      if (kind === 'group') {
        describe(name, () => within(id));
        continue;
      }
      for (const size of sizes)
        it.concurrent(`${name}, on a ${size}`, FLOW, async ({ expect }) => {
          const { problem, errors } = await app!.play({ flow: id, size });
          expect({ problem, errors }).toEqual({ problem: null, errors: [] });
        });
    }
  };
  within(null);

  it('opens by itself', async ({ expect }) => {
    expect(await app!.opensByItself()).toBeNull();
  });
};
