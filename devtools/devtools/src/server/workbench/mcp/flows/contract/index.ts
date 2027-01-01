import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import {
  InstanceRefused,
  WorkbenchUnreadable,
} from '../../../rpc/workbench/contract/index.js';

const failure = Schema.Union([InstanceRefused, WorkbenchUnreadable]);

const app = {
  folder: Schema.String.annotate({
    description:
      'The worktree, by the absolute path of any folder in it, such as the one you work in.',
  }),
  app: Schema.String.annotate({
    description:
      'An app of its workbench.ts with a fake way, such as connect/connect-ui. The one the user names, or else each app your changes touch, one call for each.',
  }),
};

const story = Schema.optionalKey(
  Schema.Array(Schema.String).annotate({
    description:
      'Instead of flows, when no flow shows it: step ids of your own, put together with flows_list.',
  }),
);

const ids =
  'Flows, or components with their states, by their id, its last part, or the id of a group for all in it';

export const FlowsTools = Toolkit.make(
  Tool.make('flows_build', {
    description:
      'Shows the user the flows and the component states: builds an app on its fakes from the code as it is now, with the flows you changed first in its list, and answers the links to open. Use it whenever the user asks to see or try either. First read your changes and what the user asked for, find the flows and the components they touch with flows_list, and pass those ids as changed. Play them with flows_test before you show them. Then tell the user how many changed and give every link it answers. DevTools serves the build until the worktree is deleted: a new build replaces it at the same links, and nothing has to be started or stopped.',
    parameters: Schema.Struct({
      ...app,
      changed: Schema.Array(Schema.String).annotate({
        description: `${ids}: those your work changed or added, also where only how it looks or behaves on the way did. They take the place of the ones flagged before.`,
      }),
    }),
    success: Schema.String,
    failure,
  }),
  Tool.make('flows_list', {
    description:
      'The flows of an app, in their groups: what a person does in it, and its components, each with the states it can be in and how it last went, those flagged as changed first. Nothing has to run. With story, what may come next in one of your own instead: [] for how it opens.',
    parameters: Schema.Struct({
      ...app,
      story: Schema.optionalKey(Schema.Array(Schema.String)),
    }),
    success: Schema.String,
    failure,
  }),
  Tool.make('flows_test', {
    description:
      'Plays flows, and components through each of their states, at once, on a phone and on a desktop, from the code as it is now, and answers ✓ or ✗ with why. The user sees the same marks beside each flow. Without flows, all of them, which can take minutes.',
    parameters: Schema.Struct({
      ...app,
      flows: Schema.optionalKey(
        Schema.Array(Schema.String).annotate({ description: `${ids}.` }),
      ),
      story,
    }),
    success: Schema.String,
    failure,
  }),
  Tool.make('flows_record', {
    description:
      'Records flows as videos to show the user, one file for each: what a person does, with a cursor, a title before each step and nothing else of DevTools. Takes about 5 seconds for each second of video, one after another. Answers the files, and which are still recording: then ask again, the same.',
    parameters: Schema.Struct({
      ...app,
      flows: Schema.optionalKey(
        Schema.Array(Schema.String).annotate({ description: `${ids}.` }),
      ),
      story,
      size: Schema.Literals(['phone', 'desktop']),
      sound: Schema.optionalKey(
        Schema.Boolean.annotate({
          description:
            'With its clicks and typing heard. Silent unless the user asks.',
        }),
      ),
    }),
    success: Schema.String,
    failure,
  }),
);
