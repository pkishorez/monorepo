import { once } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { FlowSites } from '../../flow-sites/contract/index.js';
import { Wifi } from '../contract/index.js';
import { wifiLayer } from '../real/index.js';

const whyNot = (port: number) =>
  Effect.runPromise(
    Effect.flatMap(Wifi, ({ address }) => Effect.flip(address)).pipe(
      Effect.map(({ message }) => message),
      Effect.provide(
        wifiLayer({
          port,
          dataFolder: mkdtempSync(join(tmpdir(), 'wifi-')),
          routes: Layer.empty,
        }).pipe(
          Layer.provide(Layer.mock(FlowSites)({ list: Effect.succeed([]) })),
        ),
      ),
    ),
  );

afterEach(() => vi.unstubAllEnvs());

it('says that its port is taken, or that openssl is missing', async () => {
  const other = createServer().listen(0, '0.0.0.0');
  await once(other, 'listening');
  const { port } = other.address() as AddressInfo;
  expect(await whyNot(port)).toContain(`port ${port}`);
  vi.stubEnv('PATH', '/nowhere');
  expect(await whyNot(port)).toContain('openssl');
  other.close();
});
