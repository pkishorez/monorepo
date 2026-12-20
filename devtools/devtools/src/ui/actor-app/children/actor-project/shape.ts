import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import {
  PullRequestFilterSchema,
  SourceSchema,
} from '../../../../server/rpc/contract/index.js';
import {
  Branches,
  ChangedFiles,
  Commits,
  Fetched,
  KnownFakeApps,
  PullRequests,
  Uncommitted,
} from '../../../replica/index.js';

export const TabSchema = Schema.Literals([
  'pullRequests',
  'uncommitted',
  'compare',
  'branches',
]);

export const SideSchema = Schema.Literals(['base', 'head']);

const Point = Schema.Struct({
  branch: Schema.NullOr(Schema.String),
  commit: Schema.NullOr(Schema.String),
});

const BRANCH = Schema.String.annotate({
  examples: ['main', 'feat/connect-v2'],
});

export const ProjectShape = Actor.define('Project', {
  description:
    'One Project: its pull requests, the uncommitted changes of its worktrees, two points compared, and how its branches grew from each other; each opens a review',
  requires: [
    Navigation,
    KnownFakeApps,
    PullRequests,
    Fetched,
    Uncommitted,
    Branches,
    Commits,
    ChangedFiles,
  ],
  props: { id: Schema.String },
  data: {
    known: KnownFakeApps.data,
    fetched: Fetched.data,
    pullRequests: PullRequests.data,
    open: PullRequests.data,
    uncommitted: Uncommitted.data,
    branches: Branches.data,
    refs: Branches.data,
    commits: Commits.data,
    compared: ChangedFiles.data,
  },
  model: {
    tab: TabSchema,
    filter: PullRequestFilterSchema,
    text: Schema.String,
    remote: Schema.Boolean,
    hideMerged: Schema.Boolean,
    base: Point,
    head: Point,
    side: SideSchema,
  },
  message: {
    TabChosen: Schema.Struct({ tab: TabSchema }).annotate({
      title: 'Open a tab',
      description:
        'Shows pull requests, uncommitted changes, a comparison, or branches',
    }),
    FilterChosen: Schema.Struct({ filter: PullRequestFilterSchema }).annotate({
      title: 'Show pull requests',
      description:
        'Shows the pull requests waiting on me, assigned to me, mine, or all open ones',
    }),
    TextChanged: Schema.Struct({ text: Schema.String }).annotate({
      title: 'Filter pull requests',
      description:
        'Shows the pull requests whose title, number or branch has the text',
    }),
    RefreshAsked: Schema.Struct({}).annotate({
      title: 'Fetch',
      description: 'Fetches from origin, and reads every tab again',
    }),
    RemoteShown: Schema.Struct({ shown: Schema.Boolean }).annotate({
      title: 'Show remote branches',
      description: 'Shows the branches on origin beside the local ones',
    }),
    MergedHidden: Schema.Struct({ hidden: Schema.Boolean }).annotate({
      title: 'Hide merged branches',
      description: 'Hides the branches the default branch already holds',
    }),
    SideChosen: Schema.Struct({ side: SideSchema }).annotate({
      title: 'Pick a side',
      description: 'Shows the commits of Base or Head, to narrow it to one',
    }),
    BranchChosen: Schema.Struct({ side: SideSchema, branch: BRANCH }).annotate({
      title: 'Choose a branch',
      description: 'Compares from or to the tip of a branch, local or remote',
    }),
    CommitChosen: Schema.Struct({
      side: SideSchema,
      commit: Schema.NullOr(Schema.String),
    }).annotate({
      title: 'Choose a commit',
      description:
        'Narrows a side to one commit on its branch, or back to its tip',
    }),
    Swapped: Schema.Struct({}).annotate({
      title: 'Swap',
      description: 'Swaps Base and Head',
    }),
    OneCommitAsked: Schema.Struct({}).annotate({
      title: 'One commit',
      description: 'Compares the commit Head is at with its parent',
    }),
    CompareAsked: Schema.Struct({ base: BRANCH, head: BRANCH }).annotate({
      title: 'Compare',
      description: 'Compares a branch with the branch it grew from',
    }),
    ReviewAsked: Schema.Struct({ source: SourceSchema }).annotate({
      title: 'Review',
      description:
        'Opens the review of a pull request, a worktree’s changes, or two points compared',
    }),
    ReviewClosed: Schema.Struct({}).annotate({
      title: 'Close the review',
      description: 'Goes back to the Project',
    }),
  },
});
