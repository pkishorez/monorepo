import { Context, type Effect, type Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type {
  Branches,
  FolderExists,
  FolderListing,
  FolderNotFound,
  FolderUnreadable,
  GitFailed,
  InvalidFolderName,
  OutsideHome,
  Project,
  ProjectNotFound,
  StartStep,
  SwitchNotConfirmed,
  Where,
  WhereBlocked,
} from '../../../../plugin.ts';

export class Projects extends Context.Service<Projects, ProjectsService>()(
  'Code/server/Projects',
) {}

export interface ProjectsService {
  readonly list: (
    after: Entity<Project> | null,
  ) => Stream.Stream<ReadonlyArray<Entity<Project>>>;
  readonly listFolder: (
    path: string,
    query?: string,
  ) => Effect.Effect<
    FolderListing,
    FolderNotFound | OutsideHome | FolderUnreadable
  >;
  readonly createFolder: (
    parent: string,
    name: string,
  ) => Effect.Effect<
    FolderListing,
    | FolderNotFound
    | OutsideHome
    | FolderUnreadable
    | FolderExists
    | InvalidFolderName
  >;
  readonly open: (
    path: string,
  ) => Effect.Effect<
    Entity<Project>,
    FolderNotFound | OutsideHome | FolderUnreadable
  >;
  readonly branches: (
    id: string,
  ) => Effect.Effect<Branches, ProjectNotFound | FolderNotFound>;
  readonly start: <A, E, R>(
    input: StartInput,
    report: Report,
    start: (prepared: Prepared) => Effect.Effect<A, E, R>,
  ) => Effect.Effect<
    A,
    | E
    | ProjectNotFound
    | FolderNotFound
    | WhereBlocked
    | SwitchNotConfirmed
    | GitFailed,
    R
  >;
  readonly nameBranch: (
    folder: string,
    branch: string,
    title: string,
  ) => Effect.Effect<string>;
}

export interface StartInput {
  readonly project: string;
  readonly where: Where;
  readonly session: string;
  readonly confirmed: boolean;
}

export interface Prepared {
  readonly folder: string;
  readonly branch: string | null;
  readonly unnamed: boolean;
}

export type Report = (
  step: Extract<StartStep, { _tag: 'Step' }>,
) => Effect.Effect<void>;
