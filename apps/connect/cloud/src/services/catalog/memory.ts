import { Effect } from 'effect';
import type { AppManifest } from '@kestack/connect-contracts/cloud/for-connect-server';
import type { AppsBucket, AppsShelf } from './catalog.ts';

export const memoryBucket = (given: {
  readonly [key: string]: string;
}): AppsBucket & AppsShelf => {
  const objects: { [key: string]: string } = { ...given };
  return {
    list: ({ prefix }) =>
      Promise.resolve({
        objects: Object.keys(objects)
          .filter((key) => key.startsWith(prefix))
          .map((key) => ({ key })),
        truncated: false,
      }),
    get: (key) => {
      const text = objects[key];
      return Promise.resolve(
        text === undefined
          ? null
          : {
              body: new Response(text).body!,
              text: () => Promise.resolve(text),
            },
      );
    },
    put: (key, text) => {
      objects[key] = text;
      return Promise.resolve();
    },
  };
};

const sha256 = (text: string) =>
  Effect.map(
    Effect.promise(() =>
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)),
    ),
    (digest) =>
      [...new Uint8Array(digest)]
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join(''),
  );

export const packApp = ({
  manifest,
  files,
}: {
  readonly manifest: Omit<AppManifest, 'sha256'>;
  readonly files: { readonly 'server.mjs': string; readonly 'ui.mjs': string };
}) =>
  Effect.gen(function* () {
    const folder = `apps/${manifest.id}/${manifest.version}/`;
    const full: AppManifest = {
      ...manifest,
      sha256: {
        'server.mjs': yield* sha256(files['server.mjs']),
        'ui.mjs': yield* sha256(files['ui.mjs']),
      },
    };
    return {
      [`${folder}app.json`]: JSON.stringify(full),
      [`${folder}server.mjs`]: files['server.mjs'],
      [`${folder}ui.mjs`]: files['ui.mjs'],
    };
  });
