import { Story } from '@kestack/kabuki/fake';
import type { Instance } from '@kestack/kabuki/types';
import { Version } from '../index.ts';
import { type Standing, versionRowsOf } from '../logic/shared/index.ts';

const story = Story.for(Version);

type Seen = Instance<typeof Version>;

const standing = (expected: Standing) => (version: Seen) =>
  version._tag === 'Seen' && versionRowsOf(version.state).standing === expected;

const showsLive = (shown: boolean) => (version: Seen) =>
  version._tag === 'Seen' &&
  (versionRowsOf(version.state).live !== null) === shown;

const both =
  (...checks: ReadonlyArray<(version: Seen) => boolean>) =>
  (version: Seen) =>
    checks.every((check) => check(version));

const newerBuild = Story.control('versions', 'PutOutNewerBuild', {});

const cloudAlone = Story.control('versions', 'DeployCloudAlone', {});

const downloaded = Story.control('versions', 'FinishDownload', {});

const reloaded = Story.control('versions', 'FinishReload', {});

const doesNotTake = Story.control('versions', 'UpdateDoesNotTake', {});

const versionCheck = (cloud: 'answering' | 'unreachable') =>
  Story.control('versions', 'SetCloud', { cloud });

export const stories = [
  story('is up to date', {
    expect: both(standing('current'), showsLive(false)),
    next: [
      story('Cloud puts out a newer build', {
        steps: [newerBuild],
        expect: both(standing('downloading'), showsLive(true)),
        next: [
          story(
            'the installed app finishes downloading it, and reloads into it by itself',
            {
              steps: [downloaded],
              expect: standing('reloading'),
              next: [
                story('the page comes back on the newer build', {
                  steps: [reloaded],
                  expect: both(standing('current'), showsLive(false)),
                }),
                story('the newer build does not take over', {
                  steps: [doesNotTake],
                  expect: both(standing('next'), showsLive(true)),
                }),
              ],
            },
          ),
        ],
      }),
      story('Cloud deploys a change that leaves the app as it is', {
        steps: [cloudAlone],
        expect: both(standing('current'), showsLive(false)),
      }),
      story('Cloud stops answering the version check', {
        steps: [versionCheck('unreachable')],
        expect: standing('unchecked'),
        next: [
          story('Cloud answers again', {
            steps: [versionCheck('answering')],
            expect: standing('current'),
          }),
        ],
      }),
    ],
  }),
];

export const checkingStories = [
  story('Cloud answers the version check', {
    steps: [versionCheck('answering')],
    expect: standing('current'),
  }),
];
