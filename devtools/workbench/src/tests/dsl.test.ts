import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Definition, app, workbench } from '../index.ts';

const cloud = app({
  run: { folder: 'cloud', command: 'pnpm dev', serves: true },
});
const launcher = app({
  run: {
    folder: 'launcher',
    build: 'pnpm build',
    command: 'tsx src/main.ts --env local --foreground',
    serves: true,
  },
  takes: { CLOUD_URL: cloud.url, MODE: 'local' },
  instances: { many: { state: 'KESTACK_HOME' } },
});

const decode = Schema.decodeUnknownSync(Definition);

describe('workbench', () => {
  it('names each app a reference takes', () => {
    expect(workbench({ cloud, launcher })).toEqual({
      apps: {
        cloud: {
          run: { folder: 'cloud', command: 'pnpm dev', serves: true },
          takes: {},
          instances: { _tag: 'One' },
        },
        launcher: {
          run: {
            folder: 'launcher',
            build: 'pnpm build',
            command: 'tsx src/main.ts --env local --foreground',
            serves: true,
          },
          takes: {
            CLOUD_URL: { _tag: 'Reference', app: 'cloud', of: 'url' },
            MODE: 'local',
          },
          instances: { _tag: 'Many', state: 'KESTACK_HOME' },
        },
      },
    });
  });

  it('is plain JSON that decodes as its Definition', () => {
    const written = workbench({ cloud, launcher });
    expect(decode(JSON.parse(JSON.stringify(written)))).toEqual(written);
  });

  it('refuses a reference to an app it does not hold', () => {
    expect(() => workbench({ launcher })).toThrow(/CLOUD_URL takes an app/);
  });

  it('gives no url to an app with many instances, or one that serves nothing', () => {
    const worker = app({ run: { folder: 'worker', command: 'pnpm dev' } });
    // @ts-expect-error an app with many instances has no url
    expect(launcher.url).toBeUndefined();
    // @ts-expect-error an app that serves nothing has no port
    expect(worker.port).toBeUndefined();
  });
});

describe('Definition', () => {
  const one = {
    run: { folder: 'one', command: 'pnpm dev', serves: true },
    takes: {},
    instances: { _tag: 'One' },
  };

  it.each([
    ['missing', 'is not an app of this workbench'],
    ['many', 'has many instances, so it has no url'],
    ['quiet', 'serves nothing, so it has no url'],
  ])('refuses a reference to %s', (target, problem) => {
    expect(() =>
      decode({
        apps: {
          many: { ...one, instances: { _tag: 'Many' } },
          quiet: { ...one, run: { ...one.run, serves: false } },
          taker: {
            ...one,
            takes: { URL: { _tag: 'Reference', app: target, of: 'url' } },
          },
        },
      }),
    ).toThrow(problem);
  });
});
