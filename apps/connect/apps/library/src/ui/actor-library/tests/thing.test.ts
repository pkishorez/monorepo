import { describe, expect, it } from 'vitest';
import { isThingThere, problemWithThing } from '../shared/index.ts';

type Seen = Parameters<typeof isThingThere>[0];

const THING = { collection: 'Videos', id: 'zoo', computerId: 'ada-mini' };

const mini = { computerId: 'ada-mini', name: 'Ada-Mini', reachable: true };

const seen = ({
  videos = ['zoo'],
  thing = THING as typeof THING | null,
} = {}): Seen =>
  ({
    data: {
      thing: { status: 'ready', value: thing },
      computers: { status: 'ready', value: { all: [mini], chosen: null } },
      videos: {
        status: 'ready',
        value: [
          {
            ...mini,
            read: {
              _tag: 'Success',
              value: videos.map((videoId) => ({ videoId })),
              fetching: false,
              stale: false,
            },
          },
        ],
      },
    },
  }) as unknown as Seen;

describe('the video the address names', () => {
  it('opens once it is there, and says so when it is gone', () => {
    expect(isThingThere(seen())).toBe(true);
    expect(isThingThere(seen({ thing: null }))).toBe(false);
    expect(isThingThere(seen({ videos: [] }))).toBe(false);
    expect(problemWithThing(seen())).toBeNull();
    expect(problemWithThing(seen({ videos: [] }))).toBe(
      'This video isn’t there any more',
    );
  });
});
