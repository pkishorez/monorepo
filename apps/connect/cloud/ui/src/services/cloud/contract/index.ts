import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type {
  Catalog,
  Choice,
  Chosen,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';

export class CloudUnreachable extends Data.TaggedError('CloudUnreachable')<{
  readonly message: string;
}> {}

export class ChoiceRefused extends Data.TaggedError('ChoiceRefused')<{
  readonly message: string;
}> {}

export class Cloud extends Context.Service<
  Cloud,
  {
    readonly computers: Effect.Effect<
      ReadonlyArray<Computer>,
      CloudUnreachable
    >;
    readonly catalog: Effect.Effect<Catalog, CloudUnreachable>;
    readonly chosen: Effect.Effect<Chosen, CloudUnreachable>;
    readonly choose: (
      choice: Choice,
    ) => Effect.Effect<void, ChoiceRefused | CloudUnreachable>;
  }
>()('App/service/Cloud') {}

export type Status =
  | { readonly _tag: 'Online'; readonly address: string; readonly key: string }
  | { readonly _tag: 'Offline'; readonly why: string };

export interface Computer {
  readonly computerId: string;
  readonly name: string;
  readonly status: Status;
}

export type {
  AppManifest,
  Catalog,
  Choice,
  Chosen,
  ChosenApp,
} from '@kestack/connect-contracts/cloud-server/for-cloud-ui';
