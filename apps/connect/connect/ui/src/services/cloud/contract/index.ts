import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type {
  AppAbout,
  Apps,
  Computer,
  Favourite,
  Release,
  WhichFavourite,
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
    readonly computers: {
      readonly get: Answer<ReadonlyArray<Computer>>;
      readonly start: (computerId: string) => Answer<void>;
      readonly stop: (computerId: string) => Answer<void>;
      readonly makePrimary: (computerId: string) => Answer<void>;
      readonly remove: (computerId: string) => Answer<void>;
    };
    readonly apps: {
      readonly get: Answer<Apps>;
      readonly add: (which: OneApp) => Answer<void>;
      readonly update: (appId: string) => Answer<void>;
      readonly remove: (which: OneApp) => Answer<void>;
    };
    readonly localApps: {
      readonly add: (app: NewLocalApp) => Answer<void>;
    };
    readonly favourites: {
      readonly get: Answer<ReadonlyArray<Favourite>>;
      readonly save: (favourite: Favourite) => Answer<void>;
      readonly move: (which: WhichFavourite, to: number) => Answer<void>;
      readonly remove: (which: WhichFavourite) => Answer<void>;
    };
    readonly release: {
      readonly get: Answer<Release>;
      readonly update: Answer<void>;
    };
  }
>()('ConnectUi/service/Cloud') {}

export interface NewLocalApp {
  readonly computerId: string;
  readonly folder: string;
  readonly app: AppAbout;
}
