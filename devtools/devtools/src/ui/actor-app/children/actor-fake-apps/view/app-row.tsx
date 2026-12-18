import { CopyIcon, EllipsisIcon, PlayIcon, XIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Router } from '@kestack/kabuki/react/routing';
import {
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { routes } from '../../../../routes.js';
import {
  AppMenuItems,
  copyFolder,
  shortFolder,
} from '../../../view/shared/index.js';
import type { recentOf, runningOf } from '../logic/shared/index.js';

const WHOLE_ROW =
  'text-left outline-none after:absolute after:inset-0 after:rounded-control focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring';

export function RunningRow({
  app,
  stopping,
  onStop,
}: {
  readonly app: ReturnType<typeof runningOf>[number];
  readonly stopping: boolean;
  readonly onStop: () => void;
}) {
  return (
    <Row
      name={app.name}
      caption={stopping ? 'Stopping…' : shortFolder(app.folder)}
      disabled={stopping}
      items={<AppMenuItems app={app} onStop={onStop} />}
    >
      <Router.Link to={routes.FakeApp({ id: app.id })} className={WHOLE_ROW}>
        <ListTitle>{app.name}</ListTitle>
      </Router.Link>
    </Row>
  );
}

export function RecentRow({
  app: { name, folder },
  disabled,
  onStart,
  onForget,
}: {
  readonly app: ReturnType<typeof recentOf>[number];
  readonly disabled: boolean;
  readonly onStart: () => void;
  readonly onForget: () => void;
}) {
  return (
    <Row
      name={name}
      caption={shortFolder(folder)}
      disabled={false}
      items={
        <>
          <MenuItem disabled={disabled} onClick={onStart}>
            <PlayIcon aria-hidden /> Start
          </MenuItem>
          <MenuItem onClick={() => copyFolder(folder)}>
            <CopyIcon aria-hidden /> Copy folder
          </MenuItem>
          <MenuSeparator />
          <MenuItem onClick={onForget}>
            <XIcon aria-hidden /> Remove from Recent
          </MenuItem>
        </>
      }
    >
      <button
        type="button"
        aria-label={`Start ${name}`}
        disabled={disabled}
        onClick={onStart}
        className={WHOLE_ROW}
      >
        <ListTitle>{name}</ListTitle>
      </button>
    </Row>
  );
}

function Row({
  name,
  caption,
  disabled,
  items,
  children,
}: {
  readonly name: string;
  readonly caption: string;
  readonly disabled: boolean;
  readonly items: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <ListItem>
      <ContextMenu label={name} disabled={disabled} items={items}>
        <div className={rowClass({ lines: 2 })}>
          <ListText>
            {children}
            <ListCaption>{caption}</ListCaption>
          </ListText>
          {!disabled && (
            <MenuTrigger
              aria-label={`More for ${name}`}
              render={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="relative z-1 -mr-2"
                />
              }
            >
              <EllipsisIcon aria-hidden />
            </MenuTrigger>
          )}
        </div>
      </ContextMenu>
    </ListItem>
  );
}
