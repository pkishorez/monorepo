import { Actor } from '@kestack/kabuki';
import type { InstanceOf } from '@kestack/kabuki/types';
import { TOOLS } from '../rpc/library/contract/index.ts';
import type { ToolState, VideoRow } from '../rpc/library/contract/index.ts';
import { Item } from './children/actor-item/index.ts';
import { check, lookAgain, operations, recover } from './effects.ts';
import { ItemsShape } from './shape.ts';
import { stepOf, toolsAsked, turns } from './shared/index.ts';

type ItemHere = InstanceOf<typeof ItemsShape>['model']['items'][number];

const itemOf = (row: VideoRow, isKept: boolean): ItemHere => ({
  videoId: row.videoId,
  row,
  isKept,
  step: stepOf(row),
  working: false,
});

const changed = (
  items: ReadonlyArray<ItemHere>,
  videoId: string,
  to: Partial<ItemHere>,
) =>
  items.map((item) => (item.videoId === videoId ? { ...item, ...to } : item));

const askedAgain = (state: ToolState): ToolState =>
  state === 'Ready' ? state : 'Checking';

export const Items = ItemsShape.build({
  init: () => ({
    model: {
      items: [],
      tools: {
        'yt-dlp': 'Checking',
        ffmpeg: 'Checking',
        'Claude Code': 'Checking',
      },
    },
    state: { _tag: 'Recovering' },
  }),
  operations,
  on: {
    ToolChecked: ({ tool, state }, { model }) => ({
      model: { tools: { ...model.tools, [tool]: state } },
    }),
    ToolsAsked: (_, { model }) => ({
      model: {
        tools: {
          'yt-dlp': askedAgain(model.tools['yt-dlp']),
          ffmpeg: askedAgain(model.tools.ffmpeg),
          'Claude Code': askedAgain(model.tools['Claude Code']),
        },
      },
    }),
  },
  workers: {
    check: {
      each: ({ model }) =>
        TOOLS.filter((tool) => model.tools[tool] === 'Checking'),
      run: check,
    },
    lookAgain: {
      each: ({ model }) => toolsAsked(model.items, model.tools),
      run: lookAgain,
    },
  },
  states: {
    Recovering: {
      on: {
        Recovered: ({ rows }) => ({
          model: {
            items: rows
              .toSorted((one, other) =>
                one.addedAt.localeCompare(other.addedAt),
              )
              .map((row) => itemOf(row, true)),
          },
          state: { _tag: 'Open' },
        }),
      },
      workers: { recover: { run: recover } },
    },
    Open: {
      on: {
        Added: ({ row }, { model }) =>
          model.items.some(
            (item) =>
              item.videoId === row.videoId ||
              item.row.youtubeId === row.youtubeId,
          )
            ? {}
            : { model: { items: [...model.items, itemOf(row, false)] } },
        ItemNeeded: ({ videoId, step, working }, { model }) => ({
          model: { items: changed(model.items, videoId, { step, working }) },
        }),
        ItemLostTool: ({ videoId, tool, state }, { model }) => ({
          model: {
            items: changed(model.items, videoId, { working: false }),
            tools: { ...model.tools, [tool]: state },
          },
        }),
        ItemGone: ({ videoId }, { model }) => ({
          model: {
            items: model.items.filter((item) => item.videoId !== videoId),
          },
        }),
      },
      children: {
        items: Actor.child(Item, {
          each: ({ model }) => model.items,
          key: ({ videoId }) => videoId,
          input: ({ row: { row, isKept } }) => ({ row, isKept }),
          props: ({ model, row }) => ({
            turn: turns(model.items, model.tools).includes(row.videoId),
          }),
          emits: {
            Needed: ({ step, working }, videoId) => ({
              _tag: 'ItemNeeded',
              videoId,
              step,
              working,
            }),
            ToolLost: ({ tool, state }, videoId) => ({
              _tag: 'ItemLostTool',
              videoId,
              tool,
              state,
            }),
            Gone: (_, videoId) => ({ _tag: 'ItemGone', videoId }),
          },
        }),
      },
    },
  },
});
