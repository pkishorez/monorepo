import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type {
  Apps,
  Computer,
  Release,
} from '@kestack/connect-contracts/cloud-server/for-connect-ui';

export class CloudUnreachable extends Data.TaggedError('CloudUnreachable')<{
  readonly message: string;
}> {}

export class CloudRefused extends Data.TaggedError('CloudRefused')<{
  readonly message: string;
}> {}

type Answer<A> = Effect.Effect<A, CloudRefused | CloudUnreachable>;

interface OneApp {
  readonly computerId: string;
  readonly appId: string;
}

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly computers: Answer<ReadonlyArray<Computer>>;
    readonly apps: Answer<Apps>;
    readonly release: Answer<Release>;
    readonly update: Answer<void>;
    readonly addApp: (which: OneApp) => Answer<void>;
    readonly removeApp: (which: OneApp) => Answer<void>;
    readonly startApp: (which: OneApp) => Answer<void>;
    readonly stopApp: (which: OneApp) => Answer<void>;
    readonly stopComputer: (computerId: string) => Answer<void>;
    readonly startComputer: (computerId: string) => Answer<void>;
    readonly removeComputer: (computerId: string) => Answer<void>;
  }
>()('ConnectUi/service/Cloud') {}
