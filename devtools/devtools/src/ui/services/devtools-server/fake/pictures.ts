import type { AskedShots } from '../../../../server/rpc/contract/index.js';
import type { AppShots } from '../contract/index.js';

type Pictured = AppShots['scenes'][number];
type Shot = Pictured['mobile'];

const SIZES = { mobile: [390, 844], desktop: [1440, 900] } as const;

const drawn = (name: string, size: keyof typeof SIZES) => {
  const [width, height] = SIZES[size];
  const row = (at: number) =>
    `<rect x="24" y="${at}" width="${width - 48}" height="72" rx="16" fill="#e4e4e7"/>`;
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#fafafa"/><text x="24" y="72" font-family="system-ui" font-size="28" font-weight="600" fill="#18181b">${name}</text>${[112, 200, 288, 376].map(row).join('')}</svg>`,
  )}`;
};

const taken = (name: string, size: keyof typeof SIZES): Shot => ({
  _tag: 'Taken',
  url: drawn(name, size),
});

const waiting = (shot: Shot): Shot => ({
  _tag: 'Waiting',
  before: shot._tag === 'Taken' ? shot.url : null,
});

const SCENES = [
  { id: 'opens-the-shop', name: 'Opens the shop', depth: 0 },
  { id: 'opens-the-shop/searches', name: 'searches', depth: 1 },
  { id: 'opens-the-shop/adds-a-mug', name: 'adds a mug', depth: 1 },
  { id: 'opens-the-shop/adds-a-mug/pays', name: 'pays', depth: 2 },
  {
    id: 'opens-the-shop-while-offline',
    name: 'Opens the shop while offline',
    depth: 0,
  },
  {
    id: 'opens-the-shop-while-offline/comes-back-online',
    name: 'comes back online',
    depth: 1,
  },
  {
    id: 'Cart:with-a-mug',
    name: 'With a mug',
    depth: 0,
    kind: 'isolated' as const,
  },
  {
    id: 'Cart:with-a-mug/empties-it',
    name: 'empties it',
    depth: 1,
    kind: 'isolated' as const,
  },
];

const ABSENT: Shot = { _tag: 'Absent' };

export const NO_SHOTS: AppShots = {
  taking: false,
  refused: null,
  scenes: SCENES.map((scene) => ({
    ...scene,
    mobile: ABSENT,
    desktop: ABSENT,
  })),
};

const isAsked = (id: string, { scene, alone }: AskedShots) =>
  scene === null || id === scene || (!alone && id.startsWith(`${scene}/`));

export const asked = ({ scenes }: AppShots, wanted: AskedShots): AppShots => ({
  taking: true,
  refused: null,
  scenes: scenes.map((each, at) => {
    if (!isAsked(each.id, wanted)) return each;
    return at === 0 && wanted.scene === null
      ? {
          ...each,
          mobile: taken(each.name, 'mobile'),
          desktop: taken(each.name, 'desktop'),
        }
      : {
          ...each,
          mobile: waiting(each.mobile),
          desktop: waiting(each.desktop),
        };
  }),
});

const settledWith =
  (settle: (scene: Pictured, size: keyof typeof SIZES) => Shot) =>
  (shots: AppShots): AppShots => ({
    ...shots,
    taking: false,
    scenes: shots.scenes.map((scene) => ({
      ...scene,
      mobile:
        scene.mobile._tag === 'Waiting'
          ? settle(scene, 'mobile')
          : scene.mobile,
      desktop:
        scene.desktop._tag === 'Waiting'
          ? settle(scene, 'desktop')
          : scene.desktop,
    })),
  });

export const finished = settledWith(({ name }, size) => taken(name, size));

export const ended = settledWith(() => ABSENT);

export const partly = settledWith(({ name }, size) =>
  name === 'pays'
    ? { _tag: 'Missed', reason: 'The cart was still empty after 5 seconds.' }
    : taken(name, size),
);
