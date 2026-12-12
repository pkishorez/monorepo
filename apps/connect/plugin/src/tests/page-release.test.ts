import { describe, expect, it } from 'vitest';
import {
  builtKeysOf,
  builtText,
  exactText,
  nextWordingIn,
  versionRowOf,
} from '../ui/actor-page/children/actor-about/logic/shared/index.ts';

const BUILT = Date.UTC(2026, 11, 12, 10, 0, 5);

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const NEW = 'bbbbbbbbbbbb';
const OLD = 'aaaaaaaaaaaa';

const about = (
  given: {
    readonly release?: boolean;
    readonly builtAt?: number | null;
    readonly loaded?: string | null;
    readonly served?: string | null;
    readonly update?: 'offline' | 'current' | 'stuck';
    readonly updating?: ReadonlyArray<string>;
    readonly installed?: {
      readonly version: string;
      readonly newer?: string | null;
      readonly busy?: 'checking' | 'updating' | null;
    };
    readonly now?: number | null;
    readonly exact?: boolean;
  } = {},
) =>
  ({
    props: {
      title: 'Books',
      device: 'phone',
      names: [],
      served: given.served === undefined ? NEW : given.served,
      release:
        given.release === false
          ? null
          : {
              version: NEW,
              note: 'Sorts by date.',
              builtAt: given.builtAt === undefined ? BUILT : given.builtAt,
            },
      updating: given.updating ?? [],
    },
    model: {
      confirming: false,
      clearing: false,
      persisted: null,
      asking: false,
      refused: false,
      now: given.now === undefined ? BUILT + 2 * HOUR : given.now,
      exact: given.exact ?? false,
    },
    data: {
      loaded: {
        status: 'ready',
        value: {
          version: given.loaded === undefined ? NEW : given.loaded,
          update: given.update ?? 'current',
        },
      },
      kept: { status: 'initial', value: null },
      installed: {
        status: 'ready',
        value:
          given.installed === undefined
            ? null
            : {
                installedAt: BUILT,
                newer: null,
                busy: null,
                failed: null,
                ...given.installed,
              },
      },
    },
  }) as unknown as Parameters<typeof versionRowOf>[0];

describe('how long ago an app was built', () => {
  const ago = (age: number) => builtText(BUILT, BUILT + age);

  it('counts in the largest whole unit, one of it without an s', () => {
    expect(ago(40 * SECOND)).toBe('Built 40 seconds ago');
    expect(ago(SECOND)).toBe('Built 1 second ago');
    expect(ago(59 * SECOND + 999)).toBe('Built 59 seconds ago');
    expect(ago(MINUTE)).toBe('Built 1 minute ago');
    expect(ago(2 * HOUR + 59 * MINUTE)).toBe('Built 2 hours ago');
    expect(ago(3 * DAY)).toBe('Built 3 days ago');
    expect(ago(45 * DAY)).toBe('Built 1 month ago');
    expect(ago(800 * DAY)).toBe('Built 2 years ago');
  });

  it('says just now within the first second, or when this clock is behind', () => {
    expect(ago(0)).toBe('Built just now');
    expect(ago(999)).toBe('Built just now');
    expect(ago(-5 * MINUTE)).toBe('Built just now');
  });

  it('waits until the words next change', () => {
    const wait = (age: number) => nextWordingIn(BUILT, BUILT + age);
    expect(wait(40 * SECOND + 300)).toBe(700);
    expect(wait(0)).toBe(SECOND);
    expect(wait(5 * MINUTE + 10 * SECOND)).toBe(50 * SECOND);
    expect(wait(2 * HOUR + 15 * MINUTE)).toBe(45 * MINUTE);
    expect(wait(-2 * SECOND)).toBe(3 * SECOND);
    expect(wait(-DAY)).toBe(MINUTE);
    expect(wait(59 * MINUTE + 30 * SECOND)).toBe(30 * SECOND);
    expect(wait(362 * DAY)).toBe(3 * DAY);
  });

  it('says the exact date and time with seconds', () => {
    expect(exactText(BUILT, 'UTC')).toBe('Dec 12, 2026, 10:00:05 AM');
  });
});

const builtIn = (data: Parameters<typeof versionRowOf>[0]) =>
  versionRowOf(data).built;

describe('when an app was built, in About', () => {
  it('says how long ago, and names the button for what a tap does', () => {
    expect(builtIn(about())).toEqual({
      text: 'Built 2 hours ago',
      label: 'Built 2 hours ago. Show the exact time',
      iso: '2026-12-12T10:00:05.000Z',
    });
  });

  it('switches to the exact time, and stops counting while it shows', () => {
    const exact = about({ exact: true });
    expect(builtIn(exact)?.text).toBe(`Built ${exactText(BUILT)}`);
    expect(builtIn(exact)?.label).toMatch(/\. Show how long ago$/);
    expect(builtKeysOf(exact)).toEqual([]);
    expect(builtKeysOf(about())).toEqual([String(BUILT)]);
  });

  it('shows nothing before the time is known, or for a release with no build time', () => {
    expect(builtIn(about({ now: null }))).toBeNull();
    expect(builtIn(about({ builtAt: null }))).toBeNull();
    expect(builtKeysOf(about({ builtAt: null }))).toEqual([]);
    expect(builtIn(about({ builtAt: Number.MAX_VALUE }))).toBeNull();
  });
});

describe('the release in About', () => {
  it('shows the Version it runs, its note and when it was built, up to date', () => {
    expect(versionRowOf(about())).toEqual({
      title: 'Version',
      release: NEW,
      note: 'Sorts by date.',
      caption: 'Up to date',
      built: {
        text: 'Built 2 hours ago',
        label: 'Built 2 hours ago. Show the exact time',
        iso: '2026-12-12T10:00:05.000Z',
      },
      busy: false,
      action: null,
    });
  });

  it('says an update is on its way in place of Up to date, and keeps the new note for the new Version', () => {
    expect(
      versionRowOf(about({ loaded: OLD, served: OLD, updating: ['Studio'] })),
    ).toEqual({
      title: 'Version',
      release: OLD,
      note: null,
      caption: `Updating to ${NEW}…`,
      built: null,
      busy: true,
      action: null,
    });
    expect(versionRowOf(about({ loaded: OLD }))).toMatchObject({
      caption: `Updating to ${NEW}…`,
      busy: true,
    });
    expect(versionRowOf(about({ loaded: OLD, update: 'stuck' }))).toMatchObject(
      { caption: `${NEW} opens next time`, busy: false },
    );
  });

  it('names the Computers still updating once the page itself runs the new Version', () => {
    expect(versionRowOf(about({ updating: ['Studio'] })).caption).toBe(
      'Updating on Studio…',
    );
    expect(versionRowOf(about({ updating: ['Studio', 'Pi'] })).caption).toBe(
      'Updating on 2 Computers…',
    );
  });

  it('says Offline first, and nothing for an older Version no Computer is updating', () => {
    expect(
      versionRowOf(about({ update: 'offline', updating: ['Studio'] })).caption,
    ).toBe('Offline');
    expect(versionRowOf(about({ loaded: OLD, served: OLD }))).toMatchObject({
      release: OLD,
      caption: null,
      note: null,
      built: null,
    });
  });

  it('keeps what a page this phone downloaded says and offers, and says when an update is on its way', () => {
    expect(versionRowOf(about({ installed: { version: NEW } }))).toMatchObject({
      release: NEW,
      caption: expect.stringMatching(/^Installed /),
      action: 'check',
      note: 'Sorts by date.',
    });
    expect(
      versionRowOf(
        about({ installed: { version: OLD }, updating: ['Studio'] }),
      ),
    ).toMatchObject({
      caption: `Updating to ${NEW}…`,
      busy: false,
      action: 'check',
      note: null,
    });
    expect(
      versionRowOf(about({ installed: { version: OLD, newer: NEW } })),
    ).toMatchObject({ caption: `Version ${NEW} is ready`, action: 'update' });
  });

  it('shows a local app or an old row as it did', () => {
    expect(versionRowOf(about({ release: false }))).toEqual({
      title: `Version ${NEW}`,
      release: null,
      note: null,
      caption: 'Up to date',
      built: null,
      busy: false,
      action: null,
    });
    expect(versionRowOf(about({ loaded: null, served: null }))).toMatchObject({
      title: 'Version unknown',
      release: null,
    });
  });
});
