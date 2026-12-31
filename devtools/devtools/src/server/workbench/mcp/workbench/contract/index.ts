import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import {
  BrowserKind,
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

const after = Schema.optionalKey(
  Schema.Int.annotate({ description: 'The place an earlier call ended with.' }),
);

const what = Schema.String.annotate({
  description:
    'What: all, a group such as connect, an app such as connect/cloud, or one Instance by its name, such as connect-launcher-1.',
});

const rebuild = Schema.optionalKey(
  Schema.Boolean.annotate({
    description:
      'Builds even when no code changed. Only when what was built looks wrong, such as after a build by hand.',
  }),
);

const instance = Schema.String.annotate({
  description: 'An Instance by its name, such as connect-cloud.',
});

const browser = Schema.String.annotate({
  description:
    'A browser by its name, as workbench_apps lists it, such as browser-1.ui.connect.main.shop.',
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
      'The apps of one worktree’s Workbench: the ways each can run, its Instances with their status and address, the browsers open on each, the other Kabuki Sessions in each, such as the program itself, and what each still needs. The addresses open in a browser on this computer.',
    parameters: Schema.Struct({ folder }),
    success: Text,
    failure,
  }).annotate(Tool.Readonly, true),
  Tool.make('workbench_start', {
    description:
      'Starts apps, each built first unless no code of the worktree changed since its last build; one that runs is stopped and started again, so this is how a change to its code takes effect. Starts only what is asked, never what it needs: workbench_apps says what that is. An app with many Instances gets one more, and all or a group starts only what is not running. Open browsers on it are reloaded, so they show the new build. Answers once each failed or answers at its address, which can take minutes.',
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
      rebuild,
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
      after,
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
  Tool.make('workbench_browser_open', {
    description:
      'Opens one more browser on a running web app, each signed in on its own: use two to be two people. It has no window; the user watches it in DevTools. Answers its name, which is also its Kabuki Session: the kabuki_* tools read and drive the app inside by that name. The user may use the same browser at the same time.',
    parameters: Schema.Struct({
      folder,
      instance,
      kind: Schema.optionalKey(
        BrowserKind.annotate({
          description:
            'Chrome of a computer, the default, or Safari of an iPhone, 393 by 659 with touch: use it for what an iPhone may do in its own way.',
        }),
      ),
    }),
    success: Text,
    failure,
  }),
  Tool.make('workbench_browser_close', {
    description:
      'Closes a browser. Its sign-in and what it stored stay, for the next one opened with the same number.',
    parameters: Schema.Struct({ browser }),
    success: Text,
    failure: InstanceRefused,
  }),
  Tool.make('workbench_browser_screenshot', {
    description:
      'What a browser shows now, as a picture, and the file it is kept in until its Instance is deleted.',
    parameters: Schema.Struct({
      browser,
      phone: Schema.optionalKey(
        Schema.Boolean.annotate({
          description:
            'Takes it at the size of a phone, 390 by 844, then goes back to 1280 by 800. Safari is always a phone’s.',
        }),
      ),
    }),
    success: Text,
    failure: InstanceRefused,
  }).annotate(Tool.Readonly, true),
  Tool.make('workbench_browser_log', {
    description:
      'What the pages in a browser said since it opened: each address gone to, the console, errors nobody caught, and requests that failed. The last 200 lines, or everything after a place given back by an earlier call.',
    parameters: Schema.Struct({ browser, after }),
    success: Text,
    failure: InstanceRefused,
  }).annotate(Tool.Readonly, true),
  Tool.make('workbench_browser_run', {
    description:
      'Runs Playwright code on the page of a browser: the body of an async function that is given page, such as: await page.getByRole("button", { name: "Save" }).click(); return page.url(). Answers what it returns, as JSON. Await every step: one still going when the code returns is cut off. A size set with page.setViewportSize lasts only until it returns. 60 seconds at most.',
    parameters: Schema.Struct({ browser, code: Schema.String }),
    success: Text,
    failure: InstanceRefused,
  }),
  Tool.make('workbench_record', {
    description:
      'Records one flow of a running app on fakes as a video to show the user: what a person does, with a cursor and nothing of DevTools. Takes about 5 seconds for each second of video. Answers the file, or that it is still recording: then ask again, the same.',
    parameters: Schema.Struct({
      folder,
      instance,
      flow: Schema.optionalKey(
        Schema.String.annotate({
          description:
            'A flow by its id or last part. Without one, the refusal lists them.',
        }),
      ),
      story: Schema.optionalKey(
        Schema.Array(Schema.String).annotate({
          description:
            'When no flow shows it: step ids of your own, put together with kabuki_flows on a browser open on the app.',
        }),
      ),
      size: Schema.Literals(['phone', 'desktop']),
      sound: Schema.optionalKey(
        Schema.Boolean.annotate({
          description:
            'With its clicks and typing heard. Silent unless the user asks.',
        }),
      ),
    }),
    success: Text,
    failure: InstanceRefused,
  }),
  Tool.make('workbench_scenarios', {
    description:
      'The Scenarios of one worktree by their group of apps and their section, each a walkthrough of the real apps written in code, and how each went the last time: its steps, how long each took, what failed, and a picture of every browser after each step, as a file to look at.',
    parameters: Schema.Struct({ folder }),
    success: Text,
    failure,
  }).annotate(Tool.Readonly, true),
  Tool.make('workbench_scenario_play', {
    description:
      'Plays Scenarios on the running apps of this worktree, uncommitted changes included, and answers how each went. An app they use is started when it is not up, and started again only when code changed, with its data kept. Several play at the same time, each as people of its own. What they started or opened goes once they end, however they end. While they use an app or a browser, stopping, restarting or deleting it is refused.',
    parameters: Schema.Struct({
      folder,
      scenarios: Schema.optionalKey(
        Schema.Array(Schema.String).annotate({
          description:
            'Which, as workbench_scenarios names them, such as add-an-app, or a group or section for all of its, such as connect/updates. All of them, unless given.',
        }),
      ),
      rebuild,
      clean: Schema.optionalKey(
        Schema.Boolean.annotate({
          description:
            'Plays them one after another, each with its setups played for it alone, to prove that none needs another. It is much slower.',
        }),
      ),
      keepOpen: Schema.optionalKey(
        Schema.Boolean.annotate({
          description:
            'Leaves every app, Instance and browser they opened running, to look at why one fails. Stop and delete them yourself afterwards. Unless given, all of it stops and goes once they are done.',
        }),
      ),
    }),
    success: Text,
    failure,
  }),
  Tool.make('workbench_scenario_stop', {
    description:
      'Stops the Scenarios that play, and forgets those waiting. What they started stops too; apps a person started go on running.',
    success: Text,
  }),
);
