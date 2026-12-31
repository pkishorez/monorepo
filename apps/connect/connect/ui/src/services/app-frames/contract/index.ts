import { Context, Data } from 'effect';
import type { Effect, Scope } from 'effect';
import type { SafeArea } from '@kestack/connect-contracts/connect-ui/for-app-ui';

export class AppCrashed extends Data.TaggedError('AppCrashed')<{
  readonly message: string;
}> {}

export class AppNotDrawn extends Data.TaggedError('AppNotDrawn')<{
  readonly message: string;
}> {}

export class AppFrames extends Context.Service<
  AppFrames,
  {
    readonly show: (
      frame: Frame,
      into: HTMLElement,
      port: MessagePort,
    ) => Effect.Effect<
      { readonly untilCrash: Effect.Effect<never, AppCrashed> },
      AppCrashed | AppNotDrawn,
      Scope.Scope
    >;
  }
>()('ConnectUi/service/AppFrames') {}

export interface Frame {
  readonly id: string;
  readonly name: string;
  readonly code: Blob;
  readonly safeArea: SafeArea;
}
