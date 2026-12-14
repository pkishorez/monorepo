import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Risk } from '@kestack/connect-plugin-contract/shared';
import { Target, type TargetTool, TargetAway } from '../contract/index.js';

const FakeTool = Schema.Struct({
  name: Schema.String,
  description: Schema.String,
  risk: Risk,
  query: Schema.Boolean,
});

const FakeCall = Schema.Struct({
  plugin: Schema.String,
  tool: Schema.String,
  input: Schema.String,
});

export const TargetState = Schema.Struct({
  tools: Schema.Array(FakeTool),
  calls: Schema.Array(FakeCall),
  away: Schema.Boolean,
});

export const FAKE_TOOLS: TargetState['tools'] = [
  {
    name: 'list_items',
    description: 'Lists the items',
    risk: 'safe',
    query: true,
  },
  {
    name: 'rename_item',
    description: 'Renames an item',
    risk: 'safe',
    query: false,
  },
  {
    name: 'make_item',
    description: 'Makes an item, which costs money',
    risk: 'warning',
    query: false,
  },
  {
    name: 'delete_items',
    description: 'Deletes items for good',
    risk: 'danger',
    query: false,
  },
];

const toolOf = (tool: TargetState['tools'][number]): TargetTool => ({
  name: tool.name,
  description: tool.description,
  inputSchema: { type: 'object', properties: {} },
  risk: tool.risk,
  query: tool.query,
});

export const target = Fake.make({
  name: 'target',
  state: TargetState,
  initial: { tools: FAKE_TOOLS, calls: [], away: false },
  controls: {
    TargetWentAway: Fake.control(TargetState, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, away: true })),
    ),
    TargetCameBack: Fake.control(TargetState, Schema.Struct({}), (_, state) =>
      SubscriptionRef.update(state, (now) => ({ ...now, away: false })),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Target,
      Target.of({
        tools: () =>
          Effect.flatMap(SubscriptionRef.get(state), (now) =>
            now.away
              ? Effect.fail(new TargetAway({ why: 'The Target is offline' }))
              : Effect.succeed(now.tools.map(toolOf)),
          ),
        call: (at, tool, args) =>
          Effect.flatMap(SubscriptionRef.get(state), (now) =>
            now.away
              ? Effect.fail(new TargetAway({ why: 'The Target is offline' }))
              : Effect.as(
                  SubscriptionRef.update(state, (was) => ({
                    ...was,
                    calls: [
                      ...was.calls,
                      {
                        plugin: at.plugin,
                        tool,
                        input: JSON.stringify(args),
                      },
                    ],
                  })),
                  {
                    content: [
                      {
                        type: 'text',
                        text: `${tool} done with ${JSON.stringify(args)}`,
                      },
                    ],
                  },
                ),
          ),
      }),
    ),
});

export type TargetState = typeof TargetState.Type;
