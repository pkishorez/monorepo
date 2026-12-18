import type { InstanceOf } from '@kestack/kabuki/types';
import { fakeAppAt } from '../../../../logic/shared/index.js';
import type { AppShots } from '../../../../../services/devtools-server/contract/index.js';
import type { FakeAppShape } from './shape.js';

type FakeApp = InstanceOf<typeof FakeAppShape>;
type Data = FakeApp['data'];

interface Seen {
  readonly props?: FakeApp['props'];
  readonly data?: {
    readonly [K in keyof Data]?: { readonly value: Data[K]['value'] };
  };
}

export type PicturedStory = AppShots['stories'][number];

const NONE = [] as const;

export const appOf = ({ data, props }: Seen) => {
  const read = data?.known?.value;
  return read === undefined || read._tag === 'Pending'
    ? undefined
    : read.value?.running.find(({ id }) => id === props?.id);
};

export const statusOf = (
  seen: Seen,
): 'finding' | 'running' | 'gone' | 'unreachable' => {
  const read = seen.data?.known?.value;
  if (read === undefined || read._tag === 'Pending') return 'finding';
  if (appOf(seen) !== undefined) return 'running';
  return read._tag === 'Failure' ? 'unreachable' : 'gone';
};

export const isStale = ({ data }: Seen) =>
  data?.known?.value._tag === 'Failure';

export const tabsOf = ({ data, props }: Seen) => {
  const read = data?.open?.value;
  const tabs =
    (read === undefined || read._tag === 'Pending'
      ? undefined
      : read.value?.tabs) ?? NONE;
  return tabs.filter(({ url }) => fakeAppAt(url) === props?.id);
};

export const pathIn = (url: string) =>
  new URL(url).pathname.replace(/^\/fakes\/[^/]+/, '') || '/';

export const shotsOf = ({ data }: Seen): AppShots | undefined => {
  const read = data?.shots?.value;
  return read === undefined || read._tag === 'Pending'
    ? undefined
    : (read.value ?? undefined);
};

const shotsIn = (stories: ReadonlyArray<PicturedStory>) =>
  stories.flatMap(({ mobile, desktop }) => [mobile, desktop]);

export const waitingIn = (stories: ReadonlyArray<PicturedStory>) =>
  shotsIn(stories).filter(({ _tag }) => _tag === 'Waiting').length;

export const progressOf = (stories: ReadonlyArray<PicturedStory>) => {
  const all = shotsIn(stories);
  const of = (tag: PicturedStory['mobile']['_tag']) =>
    all.filter(({ _tag }) => _tag === tag).length;
  return { taken: of('Taken'), missed: of('Missed'), of: all.length };
};

const isAfter = (story: PicturedStory, { id }: PicturedStory) =>
  story.id.startsWith(`${id}/`);

export const openingsOf = ({ stories }: AppShots) =>
  stories
    .filter(({ depth }) => depth === 0)
    .map((opening) => ({
      opening,
      stories: stories.filter(
        (story) => story === opening || isAfter(story, opening),
      ),
    }));

export interface Branch {
  readonly after: PicturedStory | null;
  readonly stories: ReadonlyArray<PicturedStory>;
}

export const branchesOf = (
  stories: ReadonlyArray<PicturedStory>,
): ReadonlyArray<Branch> => {
  const nextOf = (story: PicturedStory) =>
    stories.filter(
      (one) => one.depth === story.depth + 1 && isAfter(one, story),
    );
  const follow = (story: PicturedStory): ReadonlyArray<Branch> => {
    const next = nextOf(story);
    const [own, ...apart] = next.reduce<ReadonlyArray<Branch>>(
      ([first, ...others], one) => {
        const branches = follow(one);
        const turnsOff = next.length > 1 && nextOf(one).length > 0;
        return turnsOff
          ? [
              first!,
              ...others,
              { ...branches[0]!, after: story },
              ...branches.slice(1),
            ]
          : [
              {
                ...first!,
                stories: [...first!.stories, ...branches[0]!.stories],
              },
              ...others,
              ...branches.slice(1),
            ];
      },
      [{ after: null, stories: [story] }],
    );
    return [own!, ...apart];
  };
  return stories.filter(({ depth }) => depth === 0).flatMap(follow);
};
