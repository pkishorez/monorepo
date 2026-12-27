import { Context } from 'effect';
import type { Effect, Scope } from 'effect';
import type { SafeArea } from '@kestack/connect-contracts/connect-ui/for-app-ui';

export class AppFrames extends Context.Service<
  AppFrames,
  {
    readonly show: (
      frame: Frame,
      into: HTMLElement,
      port: MessagePort,
    ) => Effect.Effect<void, never, Scope.Scope>;
  }
>()('ConnectUi/service/AppFrames') {}

export interface Frame {
  readonly id: string;
  readonly name: string;
  readonly code: Blob;
  readonly safeArea: SafeArea;
}
