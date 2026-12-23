import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Found,
  Getting,
  Settings,
  Step,
  Tool,
  VideoFacts,
  VideoRow,
} from '../../../rpc/library/contract/index.ts';
import { Shelf } from '../../../services/shelf/contract/index.ts';
import { Steps } from '../../../services/steps/contract/index.ts';

const Lost = Schema.Struct({
  tool: Tool,
  state: Schema.Literals(['Missing', 'SignedOut']),
});

const FoundNow = Schema.Struct({
  title: Schema.optionalKey(Found.fields.title),
  channel: Schema.optionalKey(Found.fields.channel),
  seconds: Schema.optionalKey(Found.fields.seconds),
  language: Schema.optionalKey(Found.fields.language),
  picture: Schema.optionalKey(Found.fields.picture),
  original: Schema.optionalKey(Found.fields.original),
  transcript: Schema.optionalKey(Found.fields.transcript),
  cutsFound: Schema.optionalKey(Found.fields.cutsFound),
  short: Schema.optionalKey(Found.fields.short),
  summary: Schema.optionalKey(Found.fields.summary),
});

export const ItemShape = Actor.define('Item', {
  description:
    'One video of the Library: every step it still needs, one after another, and the row that tells of it',
  requires: [Shelf, Steps],
  input: { row: VideoRow, isKept: Schema.Boolean },
  props: { turn: Schema.Boolean },
  model: { facts: VideoFacts, kept: Schema.NullOr(VideoRow) },
  state: {
    Waiting: { step: Step },
    Working: { step: Step, progress: Schema.Finite, getting: Getting },
    Stopping: { step: Step, next: Schema.Literals(['Settle', 'Remove']) },
    Failed: { step: Step, why: Schema.String },
    Ready: {},
    Removing: {},
  },
  message: {
    Started: {},
    Progressed: { progress: Schema.Finite, getting: Getting },
    StepDone: { found: FoundNow },
    StepFailed: { why: Schema.String },
    StepStopped: {},
    ToolLost: Lost.fields,
    RowKept: { row: VideoRow },
    SettingsChosen: { settings: Settings },
    RetryAsked: {},
    DeleteAsked: {},
    Removed: {},
  },
  emits: {
    Needed: { step: Schema.NullOr(Step), working: Schema.Boolean },
    ToolLost: Lost.fields,
    Gone: {},
  },
  operations: {
    saved: { args: {}, result: Schema.Void },
    changeSettings: { args: { settings: Settings }, result: Schema.Void },
    retry: { args: {}, result: Schema.Void },
    remove: { args: {}, result: Schema.Void },
  },
});
