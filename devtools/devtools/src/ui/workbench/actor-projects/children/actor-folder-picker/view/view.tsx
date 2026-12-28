import { CheckIcon, FolderGit2Icon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { FolderPicker } from '@kestack/web-platform/ui/blocks/folder-picker';
import type { FolderPickerProps } from '@kestack/web-platform/ui/blocks/folder-picker';
import { DialogTitle } from '@kestack/web-platform/ui/components/dialog';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { foldersRead, listedFolders } from '../shared/index.js';
import type { ListedProject } from '../shared/index.js';
import type { FolderPickerShape } from '../shape.js';

type Self = ViewPropsOf<typeof FolderPickerShape>;

const projectEnd = (
  { name, path, isAdded }: ListedProject,
  { state }: Pick<Self, 'state'>,
) => {
  if (state._tag === 'Adding' && state.folder === path)
    return <Spinner aria-label={`Adding ${name}`} />;
  if (!isAdded) return 'Add';
  return (
    <span className="flex items-center gap-1 text-muted-foreground">
      <CheckIcon aria-hidden /> Added
    </span>
  );
};

const rows = (self: Self): FolderPickerProps['rows'] => {
  const read = foldersRead(self);
  if (read._tag === 'Pending') return null;
  if (read._tag === 'Failure' && read.value === null)
    return { problem: read.error.message };
  const { projects, folders } = listedFolders(self);
  return {
    picks: projects.map((project) => ({
      ...project,
      icon: <FolderGit2Icon />,
      label: `${project.name}, ${project.caption}${project.isAdded ? ', added' : ''}`,
      end: projectEnd(project, self),
    })),
    folders: folders.map(({ isRepository, ...folder }) => ({
      ...folder,
      ...(isRepository ? { icon: <FolderGit2Icon /> } : {}),
    })),
  };
};

export function Body(self: Self) {
  const { root, state, model, send } = self;
  const read = foldersRead(self);
  const list = read._tag === 'Pending' ? null : read.value;
  return (
    <div {...root} className="flex min-h-0 flex-col gap-2">
      <DialogTitle>Add a project</DialogTitle>
      <FolderPicker
        top="Computer"
        path={list?.path ?? model.path}
        home={list?.home ?? null}
        picksName="With a workbench.ts"
        rows={rows(self)}
        problem={state._tag === 'Choosing' ? state.refused : null}
        onEnter={(path) => send({ _tag: 'FolderEntered', path })}
        onPick={(folder) => send({ _tag: 'ProjectPicked', folder })}
      />
    </div>
  );
}
