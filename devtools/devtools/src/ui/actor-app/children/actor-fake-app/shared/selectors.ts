import type { InstanceOf } from '@kestack/kabuki/types';
import { fakeAppAt } from '../../../shared/index.js';
import type { AppShots } from '../../../../services/devtools-server/contract/index.js';
import type { FakeAppShape } from '../shape.js';

type FakeApp = InstanceOf<typeof FakeAppShape>;
type Data = FakeApp['data'];

interface Seen {
  readonly props?: FakeApp['props'];
  readonly data?: {
    readonly [K in keyof Data]?: { readonly value: Data[K]['value'] };
  };
}

export type PicturedScene = AppShots['scenes'][number];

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

const shotsIn = (scenes: ReadonlyArray<PicturedScene>) =>
  scenes.flatMap(({ mobile, desktop }) => [mobile, desktop]);

export const waitingIn = (scenes: ReadonlyArray<PicturedScene>) =>
  shotsIn(scenes).filter(({ _tag }) => _tag === 'Waiting').length;

export const progressOf = (scenes: ReadonlyArray<PicturedScene>) => {
  const all = shotsIn(scenes);
  const of = (tag: PicturedScene['mobile']['_tag']) =>
    all.filter(({ _tag }) => _tag === tag).length;
  return { taken: of('Taken'), missed: of('Missed'), of: all.length };
};

const isAfter = (scene: PicturedScene, { id }: PicturedScene) =>
  scene.id.startsWith(`${id}/`);

export const openingsOf = ({ scenes }: AppShots, kind: 'app' | 'isolated') =>
  scenes
    .filter((scene) => scene.depth === 0 && (scene.kind ?? 'app') === kind)
    .map((opening) => ({
      opening,
      scenes: scenes.filter(
        (scene) => scene === opening || isAfter(scene, opening),
      ),
    }));

export interface Branch {
  readonly after: PicturedScene | null;
  readonly scenes: ReadonlyArray<PicturedScene>;
}

export const branchesOf = (
  scenes: ReadonlyArray<PicturedScene>,
): ReadonlyArray<Branch> => {
  const nextOf = (scene: PicturedScene) =>
    scenes.filter(
      (one) => one.depth === scene.depth + 1 && isAfter(one, scene),
    );
  const follow = (scene: PicturedScene): ReadonlyArray<Branch> => {
    const next = nextOf(scene);
    const [own, ...apart] = next.reduce<ReadonlyArray<Branch>>(
      ([first, ...others], one) => {
        const branches = follow(one);
        const turnsOff = next.length > 1 && nextOf(one).length > 0;
        return turnsOff
          ? [
              first!,
              ...others,
              { ...branches[0]!, after: scene },
              ...branches.slice(1),
            ]
          : [
              {
                ...first!,
                scenes: [...first!.scenes, ...branches[0]!.scenes],
              },
              ...others,
              ...branches.slice(1),
            ];
      },
      [{ after: null, scenes: [scene] }],
    );
    return [own!, ...apart];
  };
  return scenes.filter(({ depth }) => depth === 0).flatMap(follow);
};
