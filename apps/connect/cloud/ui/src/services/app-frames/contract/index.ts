import { Context } from 'effect';
import type { Effect, Scope } from 'effect';

export class AppFrames extends Context.Service<
  AppFrames,
  {
    readonly show: (
      frame: Frame,
      into: HTMLElement,
      port: MessagePort,
    ) => Effect.Effect<void, never, Scope.Scope>;
  }
>()('CloudUi/service/AppFrames') {}

export interface Frame {
  readonly id: string;
  readonly name: string;
  readonly version: string;
}
