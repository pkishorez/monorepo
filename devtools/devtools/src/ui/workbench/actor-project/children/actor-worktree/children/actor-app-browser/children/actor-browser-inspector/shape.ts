import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { WorkbenchBrowsers } from '../../../../../../../replica/index.js';

export const BrowserInspectorShape = Actor.define('BrowserInspector', {
  description:
    'The Inspector of the Kabuki Session one browser of a web app holds, beside its page',
  requires: Replica.requires(WorkbenchBrowsers),
  props: {
    project: Schema.String,
    worktree: Schema.String,
    instance: Schema.String,
    browser: Schema.String,
  },
  data: { browsers: WorkbenchBrowsers.data },
});
