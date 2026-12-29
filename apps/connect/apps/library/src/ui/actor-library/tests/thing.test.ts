import { describe, expect, it } from 'vitest';
import {
  isThingOpen,
  isThingThere,
  problemWithThing,
} from '../shared/index.ts';

type Seen = Parameters<typeof isThingOpen>[0];

const THING = { collection: 'Videos', id: 'zoo', computerId: 'ada-mini' };

const mini = { computerId: 'ada-mini', name: 'Ada-Mini', reachable: true };

const seen = ({
  videos = ['zoo'],
  opened = null as string | null,
  isVideoOpen = true,
  thing = THING as typeof THING | null,
} = {}): Seen =>
  ({
    model: {
      problem: null,
      isVideoOpen,
      opened:
        opened === null ? null : { computerId: 'ada-mini', videoId: opened },
    },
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

describe('a video opened from a chat', () => {
  it('opens once it is there, and says so when it is gone', () => {
    expect(isThingThere(seen())).toBe(true);
    expect(isThingThere(seen({ thing: null }))).toBe(false);
    expect(isThingThere(seen({ videos: [] }))).toBe(false);
    expect(problemWithThing(seen())).toBeNull();
    expect(problemWithThing(seen({ videos: [] }))).toBe(
      'This video isn’t there any more',
    );
  });

  it('goes back to the chat only from that video', () => {
    expect(isThingOpen(seen({ opened: 'zoo' }))).toBe(true);
    expect(isThingOpen(seen({ opened: 'zoo', isVideoOpen: false }))).toBe(
      false,
    );
    expect(isThingOpen(seen({ opened: 'another' }))).toBe(false);
    expect(isThingOpen(seen({ opened: 'zoo', thing: null }))).toBe(false);
  });
});
