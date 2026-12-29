import { Context, Data } from 'effect';
import type { Effect, Scope } from 'effect';

export class ConnectUiBroken extends Data.TaggedError('ConnectUiBroken')<{
  readonly message: string;
}> {}

export class ConnectUiPage extends Context.Service<
  ConnectUiPage,
  {
    readonly show: (
      code: Blob,
      port: MessagePort,
      into: HTMLElement,
    ) => Effect.Effect<
      { readonly broken: Effect.Effect<never, ConnectUiBroken> },
      ConnectUiBroken,
      Scope.Scope
    >;
  }
>()('CloudUi/service/ConnectUiPage') {}
