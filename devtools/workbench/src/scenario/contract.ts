import { Schema } from 'effect';
import { BrowserKind } from '../browser-kind.ts';

const Program = Schema.Struct({
  name: Schema.String,
  address: Schema.NullOr(Schema.String),
});

const Joined = Schema.Struct({
  name: Schema.String,
  engine: Schema.Literals(['chromium', 'webkit']),
  endpoint: Schema.String,
});

const Picture = Schema.Struct({
  file: Schema.String,
  browser: Schema.NullOr(Schema.String),
});

export const ScenarioCall = Schema.Union([
  Schema.TaggedStruct('Start', { what: Schema.Array(Schema.String) }),
  Schema.TaggedStruct('Stop', { what: Schema.String }),
  Schema.TaggedStruct('OpenBrowser', {
    on: Schema.String,
    kind: BrowserKind,
  }),
  Schema.TaggedStruct('ReadLog', { name: Schema.String }),
  Schema.TaggedStruct('FindData', { name: Schema.String }),
  Schema.TaggedStruct('BeginStep', { name: Schema.String }),
  Schema.TaggedStruct('EndStep', {
    problem: Schema.NullOr(Schema.String),
    pictures: Schema.Array(Picture),
  }),
]);

export interface ScenarioAnswers {
  readonly Start: ReadonlyArray<typeof Program.Type>;
  readonly Stop: null;
  readonly OpenBrowser: typeof Joined.Type;
  readonly ReadLog: string;
  readonly FindData: string;
  readonly BeginStep: null;
  readonly EndStep: null;
}

export type ScenarioCall = typeof ScenarioCall.Type;
export type Program = typeof Program.Type;
export type Joined = typeof Joined.Type;
