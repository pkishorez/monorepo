import { appear, type AppearOptions, vanish } from './appear.ts';
import type { Block } from '../blocks/index.ts';
import type { Clock } from '../time/index.ts';
import { Body, type Pose } from './body.ts';
import { drop, type DropOptions } from './drop.ts';
import { glow, type GlowOptions } from './glow.ts';
import { leapTo, type LeapOptions } from './leap-to.ts';
import { leave, type LeaveOptions } from './leave.ts';
import { placeAt, type Spot, supportAt } from './places.ts';
import { press, type PressOptions } from './press.ts';
import { rise, type RiseOptions, sink } from './rise.ts';
import { travelTo, type TravelOptions } from './travel-to.ts';
import { turnTo, type TurnOptions } from './turn-to.ts';

export class PlacedBlock {
  readonly name: string;
  readonly block: Block;
  readonly body: Body;
  readonly own: unknown;

  constructor(name: string, block: Block, spot: Spot, clock: Clock) {
    this.name = name;
    this.block = block;
    this.body = new Body(name, block, placeAt(spot, block, 0), clock);
    this.body.standOn(supportAt(spot), 0);
    this.own = block.moves?.({
      startAt: (when) => clock.start(when),
      did: (what, start, end) => this.body.did(what, start, end),
    });
  }

  at(t: number): Pose {
    return this.body.at(t);
  }

  appear(options?: AppearOptions) {
    return appear(this.body, options);
  }

  vanish(options?: AppearOptions) {
    return vanish(this.body, options);
  }

  rise(options?: RiseOptions) {
    return rise(this.body, options);
  }

  sink(options?: RiseOptions) {
    return sink(this.body, options);
  }

  drop(options?: DropOptions) {
    return drop(this.body, options);
  }

  leapTo(spot: Spot, options?: LeapOptions) {
    return leapTo(this.body, spot, options);
  }

  travelTo(spot: Spot, options?: TravelOptions) {
    return travelTo(this.body, spot, options);
  }

  turnTo(degrees: number, options?: TurnOptions) {
    return turnTo(this.body, degrees, options);
  }

  press(options?: PressOptions) {
    return press(this.body, options);
  }

  glow(bright = 1, options?: GlowOptions) {
    return glow(this.body, bright, options);
  }

  leave(options?: LeaveOptions) {
    return leave(this.body, options);
  }

  pose(free: (t: number, now: Pose) => Partial<Pose>) {
    this.body.track.free(free);
  }
}
