import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { expect, it, vi } from 'vitest';
import { readWhenNetworkIsBack } from '../effects.ts';
import type { ConnectionsShape } from '../shape.ts';

it('reads Cloud again each time the network comes back', async () => {
  const sent = vi.fn();
  const send = (message: unknown) => Effect.sync(() => sent(message));
  const reading = Effect.runFork(
    readWhenNetworkIsBack({ send } as unknown as SelfOf<
      typeof ConnectionsShape
    >),
  );
  expect(sent).not.toHaveBeenCalled();
  for (const times of [1, 2]) {
    dispatchEvent(new Event('online'));
    await vi.waitFor(() => expect(sent).toHaveBeenCalledTimes(times));
    await new Promise((resume) => setTimeout(resume));
  }
  expect(sent).toHaveBeenCalledWith({ _tag: 'CloudOutdated' });
  reading.interruptUnsafe();
});
