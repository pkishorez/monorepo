import { View } from '@kestack/kabuki/react';
import { Router } from '@kestack/kabuki/routing';
import {
  Branches,
  ChangedFiles,
  Commits,
  Fetched,
  KnownFakeApps,
  PullRequests,
  Uncommitted,
} from '../../../replica/index.js';
import { reviewOf, routes } from '../../../routes.js';
import { ProjectShape } from './shape.js';
import { baseOf, branchOf, compareSourceOf } from './shared/index.js';
import { Body } from './view/index.js';

const NOWHERE = { branch: null, commit: null };

export const Project = ProjectShape.build({
  init: () => ({
    model: {
      tab: 'pullRequests',
      filter: 'waiting',
      text: '',
      remote: false,
      hideMerged: false,
      base: NOWHERE,
      head: NOWHERE,
      side: 'head',
    },
  }),
  on: {
    TabChosen: ({ tab }, self) => ({ model: { tab, base: baseOf(self) } }),
    FilterChosen: ({ filter }) => ({ model: { filter } }),
    TextChanged: ({ text }) => ({ model: { text } }),
    RefreshAsked: (_, { props, model }) => ({
      command: [
        Fetched.refresh({ project: props.id }),
        PullRequests.refresh({ filter: model.filter, project: props.id }),
        Uncommitted.refresh({ project: props.id }),
        Branches.refresh({ project: props.id, remote: model.remote }),
      ],
    }),
    RemoteShown: ({ shown }) => ({ model: { remote: shown } }),
    MergedHidden: ({ hidden }) => ({ model: { hideMerged: hidden } }),
    SideChosen: ({ side }) => ({ model: { side } }),
    BranchChosen: ({ side, branch }, self) => ({
      model: { base: baseOf(self), [side]: { branch, commit: null }, side },
    }),
    CommitChosen: ({ side, commit }, { model }) => ({
      model: { [side]: { ...model[side], commit } },
    }),
    Swapped: (_, self) => ({
      model: {
        base: self.model.head,
        head: baseOf(self),
      },
    }),
    OneCommitAsked: (_, { model }) =>
      model.head.commit === null
        ? {}
        : {
            model: {
              base: {
                branch: model.head.branch,
                commit: `${model.head.commit}^`,
              },
            },
          },
    CompareAsked: ({ base, head }) => ({
      model: {
        tab: 'compare',
        base: { branch: base, commit: null },
        head: { branch: head, commit: null },
        side: 'head',
      },
    }),
    ReviewAsked: ({ source }, { props }) => ({
      command: Router.push(reviewOf(props.id, source)),
    }),
    ReviewClosed: (_, { props }) => ({
      command: Router.push(routes.Project({ id: props.id })),
    }),
  },
  data: {
    known: KnownFakeApps.read(() => ({})),
    fetched: Fetched.read(({ props }) => ({ project: props.id })),
    pullRequests: PullRequests.read(({ props, model }) => ({
      filter: model.filter,
      project: props.id,
    })),
    open: PullRequests.read(({ props }) => ({
      filter: 'all',
      project: props.id,
    })),
    uncommitted: Uncommitted.read(({ props }) => ({ project: props.id })),
    branches: Branches.read(({ props, model }) => ({
      project: props.id,
      remote: model.remote,
    })),
    refs: Branches.read(({ props }) => ({ project: props.id, remote: true })),
    commits: Commits.read((self) => ({
      project: self.props.id,
      branch: branchOf(self, self.model.side),
    })),
    compared: ChangedFiles.read((self) => ({
      project: self.props.id,
      source: compareSourceOf(self),
    })),
  },
});

export const ProjectView = View.make(Project, (self) => <Body {...self} />);
