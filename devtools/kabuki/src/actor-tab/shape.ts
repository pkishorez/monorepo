import { Schema } from 'effect';
import type { Layer } from 'effect';
import type { Rpc, RpcGroup } from 'effect/rpc';
import { Actor } from '@kestack/kabuki';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import type { SessionKind } from '../server/rpc/contract/index.ts';
import { Refusal } from '../server/rpc/contract/index.ts';
import { DialAsked } from '../server/rpc/session/contract/index.ts';
import type { KabukiSessionRpcs } from '../server/rpc/session/contract/index.ts';

export interface Served {
  readonly app: AppRuntime;
  readonly kind: SessionKind;
  readonly isOnFakes: boolean;
  readonly answers: Layer.Layer<
    Rpc.ToHandler<RpcGroup.Rpcs<typeof KabukiSessionRpcs>>
  >;
}

export const Served = Schema.declare(
  (value: unknown): value is Served =>
    typeof value === 'object' &&
    value !== null &&
    'app' in value &&
    'kind' in value &&
    'answers' in value,
  {
    title: 'Served',
    description:
      'The app this page or program runs, and its answers to DevTools',
  },
);

export const Asked = Schema.Struct({
  url: Schema.optionalKey(Schema.String),
  token: Schema.optionalKey(Schema.String),
  name: Schema.optionalKey(Schema.String),
  environment: Schema.optionalKey(Schema.String),
});
export type Asked = typeof Asked.Type;

const Version = Schema.Literals(['PageOlder', 'PageNewer']);

const Name = Schema.String.annotate({ examples: ['diary', 'brave-otter'] });

const Url = Schema.String.annotate({
  examples: ['/__devtools', 'http://localhost:14400'],
});

export const TabShape = Actor.define('Tab', {
  description:
    'This page’s or program’s line to DevTools: where it dials, under which name, and what came of it',
  model: {
    served: Schema.NullOr(Served),
    name: Schema.String,
    url: Schema.String,
    token: Schema.NullOr(Schema.String),
    environment: Schema.String,
    attempt: Schema.Number,
  },
  state: {
    Off: {},
    Choosing: { asked: Asked, page: Schema.String, isBuild: Schema.Boolean },
    SwitchedOff: {},
    Looking: { takeOver: Schema.Boolean, wait: Schema.Number },
    Connected: { devtools: Schema.NullOr(Schema.String) },
    Unreachable: { takeOver: Schema.Boolean, wait: Schema.Number },
    Refused: { why: Version },
    Taken: {},
    TakenOver: {},
  },
  message: {
    Attached: {
      served: Served,
      asked: Asked,
      page: Schema.String,
      isBuild: Schema.Boolean,
    },
    Detached: {},
    Chosen: {
      name: Name,
      url: Url,
      token: Schema.NullOr(Schema.String),
      environment: Schema.String,
    },
    Unswitched: {},
    Held: { devtools: Schema.NullOr(Schema.String) },
    Closed: { opened: Schema.Boolean },
    Refused: { why: Refusal },
    Waited: {},
    TookOver: Schema.Struct({}).annotate({
      title: 'Take the name over',
      description:
        'Dials DevTools under this tab’s name, and stops the other tab that holds it',
    }),
    Renamed: Schema.Struct({ name: Name }).annotate({
      title: 'Use a new name',
      description: 'Dials DevTools under this name, kept for this tab',
    }),
    Retried: Schema.Struct({}).annotate({
      title: 'Retry',
      description: 'Dials DevTools again now, without waiting',
    }),
    Moved: DialAsked.annotate({
      title: 'Change URL',
      description:
        'Dials DevTools at this URL, with this token, and keeps both for this app; with no URL, dials the default',
    }),
  },
});
