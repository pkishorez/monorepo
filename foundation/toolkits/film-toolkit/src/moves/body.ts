import type { Block } from '../blocks/index.ts';
import { clamp, type Clock, Track, type When } from '../time/index.ts';
import { type Contact, force, give } from './physics.ts';

export type Vec3 = readonly [number, number, number];

export interface Pose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  readonly swayX: number;
  readonly swayZ: number;
  readonly scale: number;
  readonly seen: number;
  readonly flat: number;
  readonly glow: number;
}

interface Ride {
  readonly on: Body;
  readonly from: number;
  until: number;
}

interface Hit {
  readonly at: number;
  readonly by: number;
}

const PLACE = ['x', 'y', 'z'] as const;

const weight = ({ size: [w, h, d] }: Block) => w * h * d;

export class Body {
  readonly name: string;
  readonly block: Block;
  readonly track: Track<Pose>;
  readonly #clock: Clock;
  readonly #rides: Ride[] = [];
  readonly #hits: Hit[] = [];

  constructor(name: string, block: Block, [x, y, z]: Vec3, clock: Clock) {
    this.name = name;
    this.block = block;
    this.#clock = clock;
    this.track = new Track<Pose>({
      x,
      y,
      z,
      turn: 0,
      swayX: 0,
      swayZ: 0,
      scale: 1,
      seen: 1,
      flat: 0,
      glow: 0,
    });
  }

  at(t: number): Pose {
    const own = this.track.at(t);
    const flat = this.#hits.reduce(
      (sum, hit) => sum + hit.by * give(t - hit.at),
      own.flat,
    );
    const ride = this.#rideAt(t);
    if (!ride) return { ...own, flat };
    const [then, now] = [ride.on.at(ride.from), ride.on.at(t)];
    const [awayX, awayZ] = [own.x - then.x, own.z - then.z];
    const turned = ((now.turn - then.turn) * Math.PI) / 180;
    const [sin, cos] = [Math.sin(turned), Math.cos(turned)];
    const tall = ride.on.block.size[1];
    const high = tall * (1 - now.flat);
    return {
      ...own,
      flat,
      x: now.x + awayX * cos + awayZ * sin + now.swayX * high,
      y: own.y + now.y - then.y + high - tall * (1 - then.flat),
      z: now.z - awayX * sin + awayZ * cos + now.swayZ * high,
      turn: own.turn + now.turn - then.turn,
    };
  }

  startAt(when: When, keys: readonly (keyof Pose)[] = PLACE) {
    return this.#clock.start(when, this.track.freeAt(keys));
  }

  did(what: string, start: number, end: number) {
    return this.#clock.did({ who: this.name, what, start, end });
  }

  get standsOn(): Body | undefined {
    const ride = this.#rides.at(-1);
    return ride?.until === Infinity ? ride.on : undefined;
  }

  standOn(on: Body | undefined, from: number) {
    if (on) this.#rides.push({ on, from, until: Infinity });
  }

  stepOff(t: number): Pose {
    const now = this.at(t);
    const ride = this.#rides.at(-1);
    if (ride?.until === Infinity) {
      ride.until = t;
      this.track.add({ start: t, end: t, value: { turn: () => now.turn } });
    }
    return now;
  }

  land(on: Body | undefined, lands: number, contacts: readonly Contact[]) {
    if (!this.standsOn) this.standOn(on, lands);
    for (const { at, speed } of contacts) {
      if (this.block.sound)
        this.#clock.sound(this.block.sound, lands + at, 0.6 * force(speed));
      if (on) on.#feel(lands + at, this, force(speed));
    }
  }

  #rideAt(t: number) {
    return this.#rides.findLast(({ from, until }) => t >= from && t < until);
  }

  #feel(at: number, what: Body, hard: number) {
    const heavy = clamp(Math.sqrt(weight(what.block) / weight(this.block)));
    this.#hits.push({ at, by: this.block.soft * heavy * hard });
    const ride = this.#rideAt(at);
    if (ride) ride.on.#feel(at, what, hard / 2);
  }
}
