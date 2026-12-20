import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PullRequestFilterSchema } from '../../../../server/rpc/contract/index.js';
import { KnownFakeApps, PullRequests } from '../../../replica/index.js';
import { DevtoolsServer } from '../../../services/devtools-server/contract/index.js';

export const ProjectsShape = Actor.define('Projects', {
  description:
    'Home: the pull requests of every Project, newest first, and the git repositories DevTools keeps as Projects, adding one from its top folder and removing one',
  requires: [DevtoolsServer, KnownFakeApps, PullRequests],
  data: { known: KnownFakeApps.data, pullRequests: PullRequests.data },
  model: {
    filter: PullRequestFilterSchema,
    opened: Schema.Number,
    highlighted: Schema.NullOr(Schema.String),
    hidden: Schema.Boolean,
  },
  state: {
    Idle: {},
    Choosing: { refused: Schema.NullOr(Schema.String) },
    Adding: { folder: Schema.String },
  },
  message: {
    AddAsked: Schema.Struct({}).annotate({
      title: 'Add a project',
      description: 'Opens the folders of this computer, at the home folder',
    }),
    Dismissed: Schema.Struct({}).annotate({
      title: 'Close',
      description: 'Closes the folders without adding a Project',
    }),
    FolderOpened: {
      folder: Schema.String.annotate({ examples: ['~/code/kestack'] }),
    },
    HiddenShown: { shown: Schema.Boolean },
    FilterChosen: Schema.Struct({ filter: PullRequestFilterSchema }).annotate({
      title: 'Show pull requests',
      description:
        'Shows the pull requests waiting on me, assigned to me, mine, or all open ones',
    }),
    Added: { id: Schema.String.annotate({ examples: ['kestack'] }) },
    Refused: {
      message: Schema.String.annotate({
        examples: ['~/code is not the top folder of a git repository.'],
      }),
    },
    RemoveAsked: Schema.Struct({
      id: Schema.String.annotate({ examples: ['kestack'] }),
    }).annotate({
      title: 'Remove',
      description:
        'Forgets a Project; the Fake Apps added from it stay, and its folder is left as it is',
    }),
    Removed: {},
  },
});
