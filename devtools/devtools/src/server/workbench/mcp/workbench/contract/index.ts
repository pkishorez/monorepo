import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import {
  InstanceRefused,
  NotAProject,
  WorkbenchUnreadable,
} from '../../../rpc/workbench/contract/index.js';

const Text = Schema.String;

const failure = Schema.Union([InstanceRefused, WorkbenchUnreadable]);

const folder = Schema.String.annotate({
  description:
    'The worktree, by the absolute path of any folder in it, such as the one you work in.',
});

const what = Schema.String.annotate({
  description:
    'What: all, a group such as connect, an app such as connect/cloud, or one Instance by its name, such as connect-launcher-1.',
});

const instance = Schema.String.annotate({
  description: 'An Instance by its name, such as connect-cloud.',
});

export const WorkbenchTools = Toolkit.make(
  Tool.make('workbench_projects', {
    description:
      'The projects added, each with its git worktrees by absolute path, and which have no workbench.ts at their root. A Workbench is the workbench.ts of one worktree.',
    success: Text,
  }).annotate(Tool.Readonly, true),
  Tool.make('workbench_add_project', {
    description:
      'Adds the git project that holds folder, any folder in any of its worktrees; answers it as workbench_projects does.',
    parameters: Schema.Struct({ folder: Schema.String }),
    success: Text,
    failure: NotAProject,
  }),
  Tool.make('workbench_apps', {
    description:
      'The apps of one worktree’s Workbench: the ways each can run, its Instances with their status and address, and what each still needs. The addresses open in a browser on this computer.',
    parameters: Schema.Struct({ folder }),
    success: Text,
    failure,
  }).annotate(Tool.Readonly, true),
  Tool.make('workbench_start', {
    description:
      'Builds and starts apps, each always built first; one that runs is stopped, built and started again, so this is how a change to its code takes effect. Starts only what is asked, never what it needs: workbench_apps says what that is. An app with many Instances gets one more, and all or a group starts only what is not running. Answers once each runs or failed, which can take minutes. Running means its program is alive: read workbench_log for when it is ready, and for how to sign in.',
    parameters: Schema.Struct({
      folder,
      what,
      way: Schema.optionalKey(
        Schema.String.annotate({
          description:
            'Which way to run an app that has several, such as fake or google for auth. The one it ran last, unless given.',
        }),
      ),
      take_over: Schema.optionalKey(
        Schema.Boolean.annotate({
          description:
            'Stops the Instance of another worktree that holds the same fixed address. Only when the user agrees.',
        }),
      ),
    }),
    success: Text,
    failure,
  }),
  Tool.make('workbench_stop', {
    description:
      'Stops apps, with everything they started. Their data and logs stay.',
    parameters: Schema.Struct({ folder, what }),
    success: Text,
    failure,
  }),
  Tool.make('workbench_log', {
    description:
      'What an Instance printed in its latest run, its build included: the last 200 lines, or everything after a place given back by an earlier call.',
    parameters: Schema.Struct({
      folder,
      instance,
      after: Schema.optionalKey(
        Schema.Int.annotate({
          description: 'The place an earlier call ended with.',
        }),
      ),
      wait_seconds: Schema.optionalKey(
        Schema.Int.annotate({
          description:
            'With after: how long to wait for something new, 60 at most.',
        }),
      ),
    }),
    success: Text,
    failure: InstanceRefused,
  }).annotate(Tool.Readonly, true),
  Tool.make('workbench_delete', {
    description:
      'Stops an Instance and deletes the data it kept in this worktree, such as its database and its sign-ins, for good.',
    parameters: Schema.Struct({ folder, instance }),
    success: Text,
    failure,
  }).annotate(Tool.Destructive, true),
);
