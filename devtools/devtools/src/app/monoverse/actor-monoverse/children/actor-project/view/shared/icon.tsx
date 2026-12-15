import { FileIcon, FolderIcon, PackageIcon } from 'lucide-react';

import type { TreeNode } from '../../logic/shared/index.js';

const icons = { folder: FolderIcon, file: FileIcon, package: PackageIcon };

export function NodeIcon({ kind }: { readonly kind: TreeNode['kind'] }) {
  const Icon = icons[kind];
  return (
    <Icon
      aria-hidden
      strokeWidth={1.75}
      className="size-4 shrink-0 text-muted-foreground"
    />
  );
}
