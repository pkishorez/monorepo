import 'fake-indexeddb/auto';
import { Effect, Layer } from 'effect';
import { expect, it } from 'vitest';
import { databasesLayer } from '../index.ts';

const make = (name: string) =>
  new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onsuccess = () => {
      request.result.close();
      resolve();
    };
    request.onerror = () => reject(request.error);
  });

const names = async () =>
  (await indexedDB.databases()).map(({ name }) => name).sort();

it('deletes the Listings an older Connect kept, and leaves what is kept now', async () => {
  await make('connect:replica/listing·ada');
  await make('connect:device');
  await make('replica/connect/account/ada/listing/@1');
  await Effect.runPromise(
    Effect.scoped(
      Effect.andThen(
        Layer.build(databasesLayer),
        Effect.promise(() =>
          expect
            .poll(names)
            .toEqual([
              'connect:device',
              'replica/connect/account/ada/listing/@1',
            ]),
        ),
      ),
    ),
  );
});
