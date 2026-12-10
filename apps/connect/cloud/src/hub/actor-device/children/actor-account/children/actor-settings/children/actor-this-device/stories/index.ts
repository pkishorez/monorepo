import { Schema } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import type { World } from '@kestack/kabuki/fake/types';
import type { Instance } from '@kestack/kabuki/types';
import {
  checkingStories as versionChecking,
  stories as versionStories,
} from '../children/actor-version/stories/index.ts';
import { ThisDevice } from '../index.ts';

const story = Story.for(ThisDevice);

type Seen = Instance<typeof ThisDevice>;

type Persistence = 'kept' | 'evictable' | 'refused' | 'unknown';

const Reloads = Schema.Struct({ reloads: Schema.Finite });

const reloadsOf = (world: World) =>
  Schema.decodeUnknownSync(Reloads)(world['storage']).reloads;

const keptOf = (device: Seen) => device.data?.kept?.value ?? null;

const persistence = (expected: Persistence) => (device: Seen) =>
  keptOf(device)?.persistence === expected;

const listings = (device: Seen) =>
  (keptOf(device)?.databases ?? []).filter(({ name }) => name === 'listing')
    .length;

const measured = (device: Seen) =>
  (keptOf(device)?.estimate ?? null) !== null &&
  listings(device) > 0 &&
  (device.data?.doors?.value ?? []).every(({ url }) => url !== null);

const browser = (answer: 'grants' | 'refuses' | 'unsupported') =>
  Story.control('storage', 'SetBrowser', { browser: answer });

const clearing = (answer: 'works' | 'fails') =>
  Story.control('storage', 'SetClearing', { clearing: answer });

const keep = story.send({ _tag: 'PersistChosen' });

const clear = story.send({ _tag: 'ClearChosen' });

export const stories = [
  story('measures what Connect keeps on this device', {
    expect: (device) => measured(device) && persistence('evictable')(device),
    next: [
      story('asks the browser to keep it', {
        steps: [keep],
        expect: (device) =>
          persistence('kept')(device) && !device.model.persisting,
      }),
      story('the browser refuses to keep anything', {
        steps: [browser('refuses'), keep],
        expect: persistence('refused'),
        next: [
          story('the browser can’t say whether it keeps anything', {
            steps: [browser('unsupported')],
            expect: (device) =>
              persistence('unknown')(device) &&
              keptOf(device)?.estimate === null,
          }),
        ],
      }),
      story('clears Connect’s data on this device', {
        steps: [clear],
        expect: (device, world) =>
          !device.model.clearing &&
          device.model.failed === null &&
          reloadsOf(world) === 1,
        next: [
          story('the browser won’t delete a database, so clearing fails', {
            steps: [clearing('fails'), clear],
            expect: (device, world) =>
              device.model.failed ===
                'Couldn’t clear it. The browser would not delete a database.' &&
              reloadsOf(world) === 1,
          }),
        ],
      }),
    ],
  }),
  story('shows the build of Connect it runs', {
    expect: (device) => device.children.version._tag === 'Seen',
    next: [story.child('version', versionStories)],
  }),
];

export const checkingStories = [
  story('waits for Cloud to say which build is live', {
    expect: (device) => device.children.version._tag === 'Checking',
    next: [story.child('version', versionChecking)],
  }),
];
