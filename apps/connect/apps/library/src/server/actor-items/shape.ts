import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Step,
  Tool,
  ToolState,
  VideoRow,
} from '../rpc/library/contract/index.ts';
import { Programs } from '../services/programs/contract/index.ts';
import { Shelf } from '../services/shelf/contract/index.ts';

const VideoId = Schema.String.annotate({ examples: ['one', 'two'] });

const Tools = Schema.Record(Tool, ToolState);

const ToolNow = Schema.Struct({
  tool: Tool,
  state: ToolState,
  checking: Schema.Boolean,
});

const ItemHere = Schema.Struct({
  videoId: VideoId,
  row: VideoRow,
  isKept: Schema.Boolean,
  step: Schema.NullOr(Step),
  working: Schema.Boolean,
});

export const Refused = Schema.TaggedStruct('Refused', { why: Schema.String });

export const ItemsShape = Actor.define('Items', {
  description:
    'Every video of the Library, whose turn it is to work, and what this Computer has to work with',
  requires: [Programs, Shelf],
  model: {
    items: Schema.Array(ItemHere),
    tools: Tools,
    checking: Schema.Array(Tool),
  },
  state: { Recovering: {}, Open: {} },
  message: {
    Recovered: { rows: Schema.Array(VideoRow) },
    Added: { row: VideoRow },
    ItemNeeded: {
      videoId: VideoId,
      step: Schema.NullOr(Step),
      working: Schema.Boolean,
    },
    ItemLostTool: { videoId: VideoId, tool: Tool, state: ToolState },
    ItemGone: { videoId: VideoId },
    ToolChecked: { tool: Tool, state: ToolState },
    ToolsAsked: {},
  },
  operations: {
    add: { args: { row: VideoRow }, result: Schema.Void, error: Refused },
    tools: { args: {}, stream: Schema.Array(ToolNow) },
    checkTools: { args: {}, result: Schema.Void },
  },
});
