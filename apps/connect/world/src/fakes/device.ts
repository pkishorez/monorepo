import { Schema } from 'effect';
import { Fake, Scene } from '@kestack/kabuki/fake';
import { COMPUTERS } from './computers.ts';

const Kept = Schema.Struct({
  files: Schema.Array(Schema.Struct({ id: Schema.String })),
  held: Schema.Boolean,
  breaks: Schema.Boolean,
  isFull: Schema.Boolean,
});

const Address = Schema.Struct({
  history: Schema.Array(Schema.String),
  at: Schema.Int,
});

const Page = Schema.Struct({ reloads: Schema.Int });

const HOSTS = [
  'cloud.test',
  ...Object.values(COMPUTERS).map(({ address }) => address),
];

const does = (
  description: string,
  steps: () => ReturnType<typeof Scene.control>[],
) => Fake.steps(Schema.Struct({}).annotate({ description }), steps);

const downloads = (control: string, description: string) =>
  does(description, () => [Scene.control('downloads', control, {})]);

const everyLine = (control: string) => () =>
  HOSTS.map((host) => Scene.control('net', control, { host }));

export const device = Fake.group({
  name: 'This device',
  state: Schema.Struct({
    keeps: Schema.Array(Schema.String),
    isFull: Schema.Boolean,
    reloads: Schema.Int,
    address: Schema.String,
  }),
  now: (fakes) => {
    const { files, isFull } = Schema.decodeUnknownSync(Kept)(
      fakes['downloads'],
    );
    const { history, at } = Schema.decodeUnknownSync(Address)(fakes['address']);
    return {
      address: history[at] ?? '/',
      keeps: files.map(({ id }) => id),
      isFull,
      reloads: Schema.decodeUnknownSync(Page)(fakes['page']).reloads,
    };
  },
  controls: {
    GoOffline: does('Takes this device off the internet.', everyLine('Cut')),
    ComeBack: does(
      'Gives this device the internet back.',
      everyLine('Restore'),
    ),
    HoldDownloads: downloads(
      'HoldDownloads',
      'Stops every download here half way, as a slow network does.',
    ),
    LetDownloadsGo: downloads(
      'LetDownloadsGo',
      'Lets the downloads held here finish.',
    ),
    BreakDownloads: downloads(
      'BreakDownloads',
      'Makes every download here break off.',
    ),
    MendDownloads: downloads(
      'MendDownloads',
      'Lets downloads finish here again.',
    ),
    FillUp: downloads('FillDevice', 'Leaves no room here for another file.'),
    MakeRoom: downloads('EmptyDevice', 'Makes room here for files again.'),
    RefuseToDelete: downloads(
      'BreakRemoving',
      'Makes this device refuse to delete files.',
    ),
    PressBack: does('Presses Back on the phone.', () => [
      Scene.control('address', 'PressBack', {}),
    ]),
    PressForward: does('Presses Forward in the browser.', () => [
      Scene.control('address', 'PressForward', {}),
    ]),
    OpenLink: Fake.steps(
      Schema.Struct({ address: Schema.String }).annotate({
        description:
          'Follows a link to a place in Connect, before Connect is open.',
      }),
      ({ address }) => [Scene.control('address', 'OpenLink', { address })],
    ),
    ShowHomeBar: does(
      'Covers the bottom of the screen with a home bar.',
      () => [
        Scene.control('screenEdges', 'CoverEdges', {
          top: 0,
          right: 0,
          bottom: 34,
          left: 0,
        }),
      ],
    ),
  },
});
