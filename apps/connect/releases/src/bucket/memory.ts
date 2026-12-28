import type { Bucket, WritableBucket } from './bucket.ts';

export const memoryBucket = (
  now: () => Date = () => new Date(),
): Bucket & WritableBucket => {
  const objects = new Map<
    string,
    { readonly text: string; readonly uploaded: Date }
  >();
  return {
    get: (key) => {
      const object = objects.get(key);
      return Promise.resolve(
        object === undefined
          ? null
          : {
              body: new Response(object.text).body!,
              text: () => Promise.resolve(object.text),
              uploaded: object.uploaded,
            },
      );
    },
    head: (key) => Promise.resolve(objects.get(key) ?? null),
    put: (key, text) => {
      objects.set(key, { text, uploaded: now() });
      return Promise.resolve();
    },
  };
};
