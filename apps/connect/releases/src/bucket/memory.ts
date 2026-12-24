import type { Bucket, WritableBucket } from './bucket.ts';

export const memoryBucket = (): Bucket & WritableBucket => {
  const objects: { [key: string]: string } = {};
  return {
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
