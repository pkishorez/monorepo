import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';

import {
  ReadAnalysis,
  ReadBranches,
  ReadChanges,
  ReadPackage,
  keeping,
} from '../../../replica/index.js';
import { File, FileView } from './children/actor-file/index.js';
import { Shots, ShotsView } from './children/actor-shots/index.js';
import {
  ProjectShape,
  analysisArgs,
  branchesArgs,
  changesArgs,
  fileInput,
  fileProps,
  init,
  packageArgs,
  shotsInput,
  shotsKey,
  showsFile,
  showsShots,
  updates,
} from './logic/index.js';
import { Body } from './view/index.js';

export const Project = ProjectShape.build({
  init,
  on: updates,
  data: {
    analysis: keeping(ReadAnalysis, analysisArgs),
    contents: keeping(ReadPackage, packageArgs),
    branches: keeping(ReadBranches, branchesArgs),
    changes: keeping(ReadChanges, changesArgs),
  },
  children: {
    file: Actor.child(File, {
      while: showsFile,
      input: fileInput,
      props: fileProps,
      emits: {
        Left: () => ({ _tag: 'SideChosen', side: 'tree' }),
        Stepped: ({ by }) => ({ _tag: 'Stepped', by }),
      },
    }),
    shots: Actor.child(Shots, {
      while: showsShots,
      key: shotsKey,
      input: shotsInput,
      emits: { Left: () => ({ _tag: 'ShotsLeft' }) },
    }),
  },
});

export const ProjectView = View.make(Project, (self) => (
  <Body
    {...self}
    file={
      self.children.file === undefined ? null : (
        <FileView instance={self.children.file} />
      )
    }
    shots={
      self.children.shots === undefined ? null : (
        <ShotsView instance={self.children.shots} />
      )
    }
  />
));
