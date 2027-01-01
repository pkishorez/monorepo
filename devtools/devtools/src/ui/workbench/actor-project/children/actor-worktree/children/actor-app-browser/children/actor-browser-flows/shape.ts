import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { WorkbenchBrowsers } from '../../../../../../../replica/index.js';

export const BrowserFlowsShape = Actor.define('BrowserFlows', {
  description:
    'The flows of the app one browser of a web app shows, beside its page',
  requires: Replica.requires(WorkbenchBrowsers),
  props: {
    project: Schema.String,
    worktree: Schema.String,
    instance: Schema.String,
    browser: Schema.String,
  },
  data: { browsers: WorkbenchBrowsers.data },
});
