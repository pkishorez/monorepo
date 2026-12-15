import { Story } from '@kestack/kabuki/fake';

import { answeredIn } from '../../../../replica/index.js';
import {
  binaryStories,
  codeStories,
  diffStories,
  failingStories as failingFileStories,
  slowStories as slowFileStories,
} from '../children/actor-file/stories/index.js';
import {
  failingStories as failingShotsStories,
  neverTakenStories as neverTakenShotsStories,
  notOnDiskStories,
  slowStories as slowShotsStories,
  takenStories,
} from '../children/actor-shots/stories/index.js';
import { Project } from '../index.js';
import type { Mode } from '../../../logic/shared/index.js';

const story = Story.for(Project);

const HUB = 'apps/connect/hub';
const CLOUD = 'apps/connect/cloud';
const PLUGINS = 'apps/connect/plugins';
const DEVICE = `${HUB}/src/actor-device`;
const BROKEN = `${DEVICE}/children/actor-account/view/view.tsx`;
const NETWORK = `${HUB}/src/services/network/real`;

interface Where {
  readonly props?:
    | {
        readonly mode: Mode;
        readonly package: string | null;
        readonly file: string | null;
        readonly shots: boolean;
      }
    | undefined;
}

const seesContents = story.send({ _tag: 'SideChosen', side: 'contents' });

const opensPackage = (path: string) => ({
  steps: [story.send({ _tag: 'ShownAlone', path })],
  expect: ({ props }: Where) => props?.package === path,
});

const opensFile = (path: string) => ({
  steps: [story.send({ _tag: 'Picked', path }), seesContents],
  expect: ({ props }: Where) => props?.file === path,
});

const chooses = (mode: Mode) => ({
  steps: [story.send({ _tag: 'ModeChosen', mode })],
  expect: ({ props }: Where) => props?.mode === mode,
});

const selects = (path: string) => ({
  steps: [story.send({ _tag: 'Picked', path })],
  expect: ({ model }: { readonly model: { readonly folder: string | null } }) =>
    model.folder === path,
});

const opensPictures = {
  steps: [story.send({ _tag: 'ShotsAsked' })],
  expect: ({ props }: Where) => props?.shots === true,
};

const answers = (of: 'project' | 'changes' | 'package') =>
  Story.control('projects', 'SetAnswer', { of, to: 'answers' });

const branches = story('opens the list of branches', {
  steps: [story.send({ _tag: 'PickingChosen', of: 'branch' })],
  expect: ({ model, data }) =>
    model.picking?.of === 'branch' && answeredIn(data?.branches) !== null,
  next: [
    story('searches for one that is not there', {
      steps: [story.send({ _tag: 'BranchSearched', query: 'billing' })],
      expect: ({ model }) => model.picking?.query === 'billing',
    }),
    story('chooses what to compare with', {
      steps: [story.send({ _tag: 'PickingChosen', of: 'base' })],
      expect: ({ model }) => model.picking?.of === 'base',
    }),
    story('chooses a branch that is not on this computer', {
      steps: [
        story.send({ _tag: 'BranchChosen', branch: 'feat/library-covers' }),
      ],
      expect: ({ props, model }) =>
        props?.branch === 'feat/library-covers' && model.picking === null,
      next: [
        story('opens the hub', {
          ...opensPackage(HUB),
          next: [
            story('opens its pictures', {
              ...opensPictures,
              next: [story.child('shots', notOnDiskStories)],
            }),
          ],
        }),
      ],
    }),
  ],
});

const searching = story('looks for something', {
  steps: [story.send({ _tag: 'OverChosen', over: 'Search' })],
  expect: ({ model }) => model.over === 'Search',
  next: [
    story('types part of a name', {
      steps: [story.send({ _tag: 'Searched', query: 'plug' })],
      expect: ({ model }) => model.query === 'plug',
    }),
    story('types a name nothing has', {
      steps: [story.send({ _tag: 'Searched', query: 'payroll' })],
      expect: ({ model }) => model.query === 'payroll',
    }),
  ],
});

const folding = story('folds every folder at once', {
  steps: [story.send({ _tag: 'EverythingToggled', path: '' })],
  expect: ({ model }) => Object.values(model.folds).at(-1)?.length === 0,
  next: [
    story('opens one folder and every folder in it', {
      steps: [story.send({ _tag: 'EverythingToggled', path: 'apps' })],
      expect: ({ model }) =>
        Object.values(model.folds).at(-1)?.includes(PLUGINS) === true,
    }),
  ],
});

const changed = story('sees only what changed', {
  ...chooses('changes'),
  next: [
    story('opens a file that changed', {
      ...opensFile(`${DEVICE}/logic/updates.ts`),
      next: [
        story.child('file', diffStories),
        story('goes to the next one', {
          steps: [story.send({ _tag: 'Stepped', by: 1 })],
          expect: ({ props }) =>
            props?.file != null && props.file !== `${DEVICE}/logic/updates.ts`,
        }),
      ],
    }),
    story('opens a file that was deleted', {
      ...opensFile(`${NETWORK}/ping.ts`),
      next: [story.child('file', diffStories)],
    }),
    story('shows only the hub', {
      steps: [story.send({ _tag: 'ShownAlone', path: HUB })],
      expect: ({ model }) => model.focus === HUB,
    }),
  ],
});

const connections = story('explores the connections', {
  ...chooses('explore'),
  next: [
    story('selects a package, and its neighbours are marked', {
      ...selects('platform/web-platform'),
      next: [
        story('looks at its picture', {
          steps: [seesContents],
          expect: ({ model }) => model.side === 'contents',
          next: [story('moves on to a neighbour', selects(HUB))],
        }),
      ],
    }),
    story('selects a folder', {
      ...selects(PLUGINS),
      next: [
        story('looks at the picture of the folder', {
          steps: [seesContents],
          expect: ({ model }) => model.side === 'contents',
        }),
      ],
    }),
    story('lists every problem', {
      steps: [story.send({ _tag: 'OverChosen', over: 'Problems' })],
      expect: ({ model }) => model.over === 'Problems',
    }),
  ],
});

const hub = story('opens the hub', {
  ...opensPackage(HUB),
  next: [
    story('shows only one folder of it', {
      steps: [story.send({ _tag: 'ShownAlone', path: `${DEVICE}/children` })],
      expect: ({ model }) => model.focus === `${DEVICE}/children`,
      next: [
        story('goes back out to the apps', {
          steps: [story.send({ _tag: 'CrumbChosen', path: 'apps' })],
          expect: ({ model, props }) =>
            model.focus === 'apps' && props?.package === null,
        }),
      ],
    }),
    story('opens a file', {
      steps: [story.send({ _tag: 'RowTapped', path: `${HUB}/package.json` })],
      expect: ({ props, model }) =>
        props?.file === `${HUB}/package.json` && model.side === 'opened',
      next: [
        story.child('file', codeStories),
        story('opens a file that is a picture', {
          ...opensFile(`${HUB}/public/icon.png`),
          next: [story.child('file', binaryStories)],
        }),
      ],
    }),
    story('opens its pictures', {
      ...opensPictures,
      next: [story.child('shots', takenStories)],
    }),
  ],
});

const broken = story('opens the hub to explore it', {
  ...opensPackage(HUB),
  next: [
    story('selects a file that breaks a rule', {
      steps: [story.send({ _tag: 'ConnectionsAsked', path: BROKEN })],
      expect: ({ props, model }) =>
        props?.mode === 'explore' && model.side === 'contents',
      next: [
        story('looks at the tree around it', {
          steps: [
            story.send({ _tag: 'Picked', path: BROKEN }),
            story.send({ _tag: 'SideChosen', side: 'tree' }),
          ],
          expect: ({ model }) => model.side === 'tree',
        }),
        story('selects a file nothing connects to', {
          steps: [
            story.send({ _tag: 'Picked', path: `${HUB}/src/styles.css` }),
          ],
          expect: ({ props }) => props?.file === `${HUB}/src/styles.css`,
        }),
      ],
    }),
  ],
});

const crowded = story('opens the cloud', {
  ...opensPackage(CLOUD),
  next: [
    story('sees the few closest of very many connections', {
      steps: [
        story.send({
          _tag: 'ConnectionsAsked',
          path: `${CLOUD}/src/worker.ts`,
        }),
      ],
      expect: ({ props }) => props?.file === `${CLOUD}/src/worker.ts`,
      next: [
        story('sees all of them', {
          steps: [story.send({ _tag: 'Widened', towards: 'uses' })],
          expect: ({ model }) => model.widened === 'uses',
        }),
      ],
    }),
  ],
});

export const monorepoStories = [
  story('sees every Package of the monorepo', {
    expect: ({ data }) => answeredIn(data?.analysis) !== null,
    next: [searching, folding, branches],
  }),
  story('looks around', {
    expect: ({ data }) => answeredIn(data?.changes) !== null,
    next: [changed, connections],
  }),
  story('goes into a package', {
    expect: ({ data }) => answeredIn(data?.analysis) !== null,
    next: [hub, broken, crowded],
  }),
];

export const singleStories = [
  story('sees the one Package it holds', {
    expect: ({ data }) => answeredIn(data?.analysis)?.only != null,
    next: [
      story('asks what changed, and it is not in git', {
        ...chooses('changes'),
        expect: ({ data }) => data?.changes?.value._tag === 'Failure',
      }),
    ],
  }),
];

export const missingStories = [
  story('finds the folder is gone', {
    expect: ({ data }) => data?.analysis?.value._tag === 'Failure',
  }),
];

export const unchangedStories = [
  story('finds nothing changed', {
    ...chooses('changes'),
    expect: ({ data }) => answeredIn(data?.changes)?.files.length === 0,
  }),
];

export const neverTakenStories = [
  story('opens the hub', {
    ...opensPackage(HUB),
    next: [
      story('opens its pictures', {
        ...opensPictures,
        next: [story.child('shots', neverTakenShotsStories)],
      }),
    ],
  }),
];

export const slowStories = [
  story('waits for its Packages', {
    expect: ({ data }) => answeredIn(data?.analysis) === null,
    next: [
      story('its Packages come in', {
        steps: [answers('project')],
        expect: ({ data }) => answeredIn(data?.analysis) !== null,
        next: [
          story('waits for what changed', {
            ...chooses('changes'),
            expect: ({ data }) => answeredIn(data?.changes) === null,
          }),
          story('opens a file', {
            ...opensFile('README.md'),
            next: [story.child('file', slowFileStories)],
          }),
          story('waits for the hub', {
            ...opensPackage(HUB),
            next: [
              story('the hub comes in, and its pictures do not', {
                steps: [answers('package'), story.send({ _tag: 'ShotsAsked' })],
                expect: ({ data }) => answeredIn(data?.contents) !== null,
                next: [story.child('shots', slowShotsStories)],
              }),
            ],
          }),
        ],
      }),
    ],
  }),
];

export const failingStories = [
  story('cannot read the project', {
    expect: ({ data }) => data?.analysis?.value._tag === 'Failure',
    next: [
      story('tries again', {
        steps: [answers('project'), story.send({ _tag: 'Retried' })],
        expect: ({ data }) => answeredIn(data?.analysis) !== null,
        next: [
          story('asks what changed, and it cannot be read', {
            ...chooses('changes'),
            expect: ({ data }) => data?.changes?.value._tag === 'Failure',
          }),
          story('opens a file', {
            ...opensFile('README.md'),
            next: [story.child('file', failingFileStories)],
          }),
          story('cannot read the hub', {
            ...opensPackage(HUB),
            expect: ({ data }) => data?.contents?.value._tag === 'Failure',
            next: [
              story('tries the hub again, and its pictures cannot be read', {
                steps: [
                  answers('package'),
                  story.send({ _tag: 'Retried' }),
                  story.send({ _tag: 'ShotsAsked' }),
                ],
                expect: ({ data }) => answeredIn(data?.contents) !== null,
                next: [story.child('shots', failingShotsStories)],
              }),
            ],
          }),
        ],
      }),
    ],
  }),
];
