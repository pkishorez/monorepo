import {
  CopyIcon,
  ExternalLinkIcon,
  RefreshCwIcon,
  SquareIcon,
} from 'lucide-react';
import {
  MenuItem,
  MenuSeparator,
} from '@kestack/web-platform/ui/components/menu';
import { copyFolder } from './copy-folder.js';

export function AppMenuItems({
  app: { folder, url },
  onRebuild,
  onStop,
}: {
  readonly app: { readonly folder: string; readonly url: string };
  readonly onRebuild?: (() => void) | undefined;
  readonly onStop: () => void;
}) {
  return (
    <>
      <MenuItem render={<a href={url} target="_blank" rel="noreferrer" />}>
        <ExternalLinkIcon aria-hidden /> Open in a new tab
      </MenuItem>
      {onRebuild && (
        <MenuItem onClick={onRebuild}>
          <RefreshCwIcon aria-hidden /> Rebuild
        </MenuItem>
      )}
      <MenuItem onClick={() => copyFolder(folder)}>
        <CopyIcon aria-hidden /> Copy folder
      </MenuItem>
      <MenuSeparator />
      <MenuItem destructive onClick={onStop}>
        <SquareIcon aria-hidden /> Stop
      </MenuItem>
    </>
  );
}
