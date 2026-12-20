import type { InstanceOf } from '@kestack/kabuki/types';
import type { ProjectsShape } from '../shape.js';

type Read = InstanceOf<typeof ProjectsShape>['data']['known']['value'];
type Project = ReturnType<typeof projectsOf>[number];

interface Seen {
  readonly data?: { readonly known?: { readonly value: Read } };
}

const NONE = [] as const;

export const readOf = ({ data }: Seen): Read =>
  data?.known?.value ?? { _tag: 'Pending' };

const knownOf = (seen: Seen) => {
  const read = readOf(seen);
  return read._tag === 'Pending' ? undefined : (read.value ?? undefined);
};

export const projectsOf = (seen: Seen) => knownOf(seen)?.projects ?? NONE;

const counted = (count: number, one: string) =>
  `${count} ${count === 1 ? one : `${one}s`}`;

export const captionOf = (seen: Seen, project: Project) => {
  if (!project.found) return 'Folder not found';
  const apps = (knownOf(seen)?.kept ?? NONE).filter(
    ({ where }) => where.repository === project.folder,
  ).length;
  return [
    project.path,
    counted(project.worktrees, 'worktree'),
    counted(apps, 'Fake App'),
  ].join(' · ');
};
