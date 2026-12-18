import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';

import {
  FakeAppRefused,
  ShotSizeSchema,
  ShotsError,
} from '../../rpc/contract/index.js';

const Folder = Schema.String.annotate({
  description:
    'The app’s folder, or any folder inside it, as an absolute path: your current folder, when you work on that app.',
});

export const KabukiTools = Toolkit.make(
  Tool.make('kabuki_start_fake_app', {
    description:
      'Runs a Kabuki app in fake mode: builds it with its package.json’s build:fake script and serves it here, so it needs no dev server. Answers its URL once it runs, or why the build failed. One already running stays as it was built: after changing its code, stop it and start it again.',
    parameters: Schema.Struct({ folder: Folder }),
    success: Schema.String,
    failure: FakeAppRefused,
  }),
  Tool.make('kabuki_stop_fake_app', {
    description: 'Stops the Fake App of a folder and deletes its build.',
    parameters: Schema.Struct({ folder: Folder }),
    success: Schema.String,
    failure: FakeAppRefused,
  }),
  Tool.make('kabuki_get_fake_apps', {
    description:
      'The Fake Apps running now: each with its URL, its folder and when it was built.',
    success: Schema.String,
  }),
  Tool.make('kabuki_get_fake_app_stories', {
    description:
      'The Stories of a running Fake App, as a tree: each its name and its id, which kabuki_take_shots takes.',
    parameters: Schema.Struct({ folder: Folder }),
    success: Schema.String,
    failure: ShotsError,
  }),
  Tool.make('kabuki_take_shots', {
    description:
      'Plays the Stories of a running Fake App and saves a picture of each as <saveTo>/<size>/<story>.png. Answers where they are, when the app was built, and each Story that gave none, with why.',
    parameters: Schema.Struct({
      folder: Folder,
      story: Schema.optionalKey(
        Schema.String.annotate({
          description:
            'Only this Story and the ones after it, by its id or one part of it.',
        }),
      ),
      sizes: Schema.optionalKey(
        Schema.Array(ShotSizeSchema).annotate({
          description: 'mobile, desktop, or both when absent.',
        }),
      ),
      scale: Schema.optionalKey(
        Schema.Literals([1, 2]).annotate({
          description:
            'How sharp: 2 has twice the pixels each way. When absent, 2 for mobile and 1 for desktop.',
        }),
      ),
      tabs: Schema.optionalKey(
        Schema.Int.check(Schema.isGreaterThan(0)).annotate({
          description: 'How many tabs take pictures at once.',
        }),
      ),
      saveTo: Schema.optionalKey(
        Schema.String.annotate({
          description:
            'The folder the pictures go in, as an absolute path: .shots in the app’s folder when absent.',
        }),
      ),
    }),
    success: Schema.String,
    failure: ShotsError,
  }),
);
