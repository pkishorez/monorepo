import { AlchemyContext, Stage } from 'alchemy';
import { Effect } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type Address, where } from '../stage.ts';

const at = (stage: string, address: Address) =>
  Effect.runSync(
    where(address).pipe(
      Effect.provideService(Stage, stage),
      Effect.provideService(AlchemyContext, { dev: false } as never),
    ),
  );

const shop = { host: 'shop', zone: 'example.com' };
const tested = { ...shop, testZone: 'example.dev' };

describe('where a deployed Stage serves', () => {
  beforeEach(() => vi.stubEnv('ALLOW_DEPLOY', 'true'));
  afterEach(() => vi.unstubAllEnvs());

  it('keeps only prod on the zone, and the rest on the test zone', () => {
    expect(at('prod', tested).domain()).toBe('shop.example.com');
    expect(at('staging', tested).domain()).toBe('shop.example.dev');
    expect(at('staging', tested).domain('api')).toBe('api-shop.example.dev');
    expect(at('pr12', tested).domain('api')).toBe('pr12-api-shop.example.dev');
  });

  it('names every Stage but prod on the zone when there is no test zone', () => {
    expect(at('prod', shop).url()).toBe('https://shop.example.com');
    expect(at('staging', shop).url()).toBe('https://staging-shop.example.com');
    expect(at('pr12', shop).url()).toBe('https://pr12-shop.example.com');
  });

  it('gives no domain to a Stage of your own', () => {
    expect(at('ada', tested).domain()).toBeUndefined();
  });
});
