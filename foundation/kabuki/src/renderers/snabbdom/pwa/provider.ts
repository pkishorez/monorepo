import type { VNode } from 'snabbdom';
import {
  PwaStatus,
  pwaActions,
  pwaVersion,
  startPwa,
} from '../../../shared/pwa/page/index.ts';
import type { PwaService, PwaVersion } from '../../../shared/pwa/page/index.ts';
import { keyFor, part, partOf } from '../view/index.ts';
import type { Drawn, Part, Self } from '../view/index.ts';
import { readRef } from './service.ts';

interface Started {
  now: PwaService | null;
  readonly heard: Set<() => void>;
  readonly follow: (changed: () => void) => () => void;
}

const PWA = keyFor<Started>('the PWA');

const UNSUPPORTED = PwaStatus.Unsupported();

const notStarted = (): Started => {
  const heard = new Set<() => void>();
  return {
    now: null,
    heard,
    follow: (changed) => {
      heard.add(changed);
      return () => void heard.delete(changed);
    },
  };
};

const drawProvider = (part: Part, node: VNode): Drawn => {
  const started = part.keep('pwa', notStarted);
  part.provide(PWA, started);
  part.once('start', () =>
    startPwa((pwa) => {
      started.now = pwa;
      for (const changed of started.heard) changed();
    }),
  );
  return node;
};

/**
 * Registers the service worker once the tree is on the page (never on a
 * server) and gives `readPwa` its status.
 *
 * Put it around the app once: `pwaProvider(App())`.
 */
export const pwaProvider = (node: VNode): VNode =>
  part('kabuki-pwa', drawProvider, [node]);

/**
 * The PWA's status with `checkForUpdate` and `applyUpdate`, and the `version`
 * this page runs.
 *
 * `status` is `Unsupported` on a server and until `pwaProvider` has started;
 * `version` is known from the first draw.
 */
export const readPwa = (
  self: Self,
): {
  readonly status: PwaStatus;
  readonly version: PwaVersion;
  readonly checkForUpdate: () => Promise<void>;
  readonly applyUpdate: () => Promise<void>;
} => {
  const part = partOf(self);
  const started = part.find(PWA);
  const pwa = started?.now ?? null;
  if (started) part.watch(started.follow, () => started.now !== pwa);
  return {
    status: readRef(part, pwa?.status, UNSUPPORTED),
    version: part.keep('pwa version', pwaVersion),
    ...pwaActions(pwa),
  };
};
