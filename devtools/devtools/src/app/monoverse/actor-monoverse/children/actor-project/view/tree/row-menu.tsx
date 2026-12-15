import {
  MenuItem,
  MenuSeparator,
} from '@kestack/web-platform/ui/components/menu';
import {
  ArrowRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  CopyIcon,
  WaypointsIcon,
} from 'lucide-react';

import type { TreeNode } from '../../logic/shared/index.js';

export interface RowActions {
  readonly tap: (path: string) => void;
  readonly select: (path: string) => void;
  readonly toggle: (path: string) => void;
  readonly toggleEverything: (path: string) => void;
  readonly showAlone: (path: string) => void;
  readonly connections: (path: string) => void;
  readonly copy: (path: string) => void;
}

export const aloneLabel = ({ kind }: TreeNode): string =>
  kind === 'package' ? 'Open this package' : 'Show only this folder';

export function RowMenu({
  node,
  open,
  actions,
}: {
  readonly node: TreeNode;
  readonly open: boolean;
  readonly actions: RowActions;
}) {
  const { path, kind } = node;
  return (
    <>
      {kind === 'folder' ? (
        <MenuItem onClick={() => actions.toggleEverything(path)}>
          {open ? <ChevronsDownUpIcon /> : <ChevronsUpDownIcon />}
          {open ? 'Fold everything in it' : 'Open everything in it'}
        </MenuItem>
      ) : null}
      {kind === 'file' ? null : (
        <MenuItem onClick={() => actions.showAlone(path)}>
          <ArrowRightIcon />
          {aloneLabel(node)}
        </MenuItem>
      )}
      <MenuItem onClick={() => actions.connections(path)}>
        <WaypointsIcon />
        See its connections
      </MenuItem>
      <MenuSeparator />
      <MenuItem onClick={() => actions.copy(path)}>
        <CopyIcon />
        Copy path
      </MenuItem>
    </>
  );
}
