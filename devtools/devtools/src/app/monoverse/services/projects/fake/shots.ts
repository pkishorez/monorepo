import type {
  Looked,
  Run,
  ShotSize,
  StoryShots,
} from '../../../server/rpc/shots/contract/index.js';

interface Told {
  readonly id: string;
  readonly name: string;
  readonly depth: number;
  readonly hue: number;
  readonly steps: ReadonlyArray<string>;
  readonly failure?: string;
}

const told: ReadonlyArray<Told> = [
  {
    id: 'opens-connect-for-the-first-time',
    name: 'Opens Connect for the first time',
    depth: 0,
    hue: 250,
    steps: [],
  },
  {
    id: 'opens-connect-for-the-first-time/chooses-google',
    name: 'chooses Google',
    depth: 1,
    hue: 250,
    steps: ['send GoogleChosen to Device'],
  },
  {
    id: 'opens-connect-for-the-first-time/chooses-google/gives-up',
    name: 'gives up',
    depth: 2,
    hue: 250,
    steps: ['send GoogleChosen to Device', 'accounts: Cancel'],
  },
  {
    id: 'opens-connect-for-the-first-time/chooses-google/signs-in-as-ada',
    name: 'signs in as Ada',
    depth: 2,
    hue: 150,
    steps: ['send GoogleChosen to Device', 'accounts: SignInAs'],
  },
  {
    id: 'opens-connect-while-offline',
    name: 'Opens Connect while offline',
    depth: 0,
    hue: 60,
    steps: ['network: SetNetwork'],
  },
  {
    id: 'opens-connect-while-offline/the-network-comes-back',
    name: 'the network comes back',
    depth: 1,
    hue: 60,
    steps: ['network: SetNetwork', 'network: SetNetwork'],
    failure: 'Device was still Offline after 1 second',
  },
  {
    id: 'opens-connect-signed-in-as-ada',
    name: 'Opens Connect signed in as Ada',
    depth: 0,
    hue: 150,
    steps: ['accounts: SignInAs'],
  },
  {
    id: 'opens-connect-signed-in-as-ada/opens-a-computer',
    name: 'opens a computer',
    depth: 1,
    hue: 150,
    steps: ['accounts: SignInAs', 'send ComputerOpened to Account'],
  },
];

const frame: Readonly<Record<ShotSize, readonly [number, number]>> = {
  mobile: [390, 844],
  desktop: [1440, 900],
};

const draw = ({ name, hue }: Told, size: ShotSize, take: number) => {
  const [width, height] = frame[size];
  const pad = size === 'mobile' ? 24 : 72;
  const wide = width - pad * 2;
  const ink = (light: number, chroma = 0.02) =>
    `oklch(${light} ${chroma} ${hue})`;
  const row = (at: number) =>
    `<rect x="${pad}" y="${at}" width="${wide}" height="64" rx="14" fill="${ink(0.26)}"/><circle cx="${pad + 32}" cy="${at + 32}" r="14" fill="${ink(0.62, 0.14)}"/><rect x="${pad + 60}" y="${at + 18}" width="${wide * 0.4}" height="10" rx="5" fill="${ink(0.8)}"/><rect x="${pad + 60}" y="${at + 38}" width="${wide * 0.26}" height="8" rx="4" fill="${ink(0.5)}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${ink(0.18)}"/><text x="${pad}" y="110" font-family="system-ui" font-size="26" font-weight="600" fill="${ink(0.97)}">Connect</text><text x="${pad}" y="142" font-family="system-ui" font-size="16" fill="${ink(0.68)}">${name}</text>${[190, 268, 346].map(row).join('')}<rect x="${pad}" y="${height - 96}" width="${wide}" height="52" rx="14" fill="${ink(0.62, 0.14 + take * 0.01)}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

const runOf = ({ name, steps, failure }: Told): Run => ({
  steps: [
    ...steps.map((label) => ({ story: name, label, ok: true, reason: null })),
    {
      story: name,
      label: 'expect',
      ok: failure === undefined,
      reason: failure ?? null,
    },
  ],
  failure: failure ?? null,
});

const shotsOf = (story: Told): StoryShots => ({
  id: story.id,
  name: story.name,
  depth: story.depth,
  runs: { mobile: runOf(story), desktop: runOf(story) },
  pictures: {
    mobile: draw(story, 'mobile', 0),
    desktop: draw(story, 'desktop', 0),
  },
});

export const none: Looked = { onDisk: true, url: null, stories: [] };
export const notOnDisk: Looked = { onDisk: false, url: null, stories: [] };

export const taken: Looked = {
  onDisk: true,
  url: 'http://localhost:14600',
  stories: told.map(shotsOf),
};

export const storiesUnder = (story: string | null) =>
  told.filter(
    ({ id }) => story === null || id === story || id.startsWith(`${story}/`),
  );

export const eventsOf = (story: Told) =>
  (['mobile', 'desktop'] as const).map((size) =>
    story.failure === undefined
      ? {
          _tag: 'Taken' as const,
          story: story.id,
          size,
          picture: draw(story, size, 1),
          run: runOf(story),
        }
      : {
          _tag: 'Missed' as const,
          story: story.id,
          size,
          run: runOf(story),
        },
  );
