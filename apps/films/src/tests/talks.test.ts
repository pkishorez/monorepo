import { describe, expect, it } from 'vitest';
import { keptFilm } from '../../films/library.ts';

describe.each(['what-is-an-effect', 'what-is-rpc-toolkit'])('%s', (name) => {
  const { blocks, camera, lines, seconds } = keptFilm(name).score;

  it('is a recorded conversation between two voices', () => {
    expect(lines.every(({ file }) => file)).toBe(true);
    expect(new Set(lines.map(({ voice }) => voice)).size).toBe(2);
  });

  it('never moves the camera', () => {
    expect(camera.track.at(seconds)).toEqual(camera.track.at(0));
  });

  it('never bounces, leans or squashes', () => {
    for (let t = 0; t < seconds; t += 0.1)
      for (const block of blocks) {
        const { flat, swayX, swayZ } = block.at(t);
        expect(Math.abs(flat) + Math.abs(swayX) + Math.abs(swayZ)).toBe(0);
      }
  });
});

it('gives each message the way to itself', () => {
  const { actions } = keptFilm('what-is-rpc-toolkit').score;
  const trips = actions.filter(({ what }) => what === 'travelTo');
  expect(trips.length).toBeGreaterThan(0);
  trips.slice(1).forEach((trip, i) => {
    expect(trip.start).toBeGreaterThanOrEqual(trips[i]!.end);
  });
});
