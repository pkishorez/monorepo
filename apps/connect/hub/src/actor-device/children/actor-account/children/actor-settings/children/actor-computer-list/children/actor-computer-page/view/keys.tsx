import { EllipsisIcon, PlusIcon } from 'lucide-react';
import type { Redacted } from 'effect';
import { useState } from 'react';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { KeyRow } from '../logic/shared/index.ts';
import {
  ConfirmSheet,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
  useOpened,
} from '../../../../../../../view/shared/index.ts';
import { KeyDialog } from './key-dialog.tsx';

export function Keys({
  name,
  keys,
  onSave,
  onRemove,
}: {
  readonly name: string;
  readonly keys: ReadonlyArray<KeyRow>;
  readonly onSave: (key: string, value: Redacted.Redacted<string>) => void;
  readonly onRemove: (key: string) => void;
}) {
  const editing = useOpened();
  const removing = useOpened();
  const [replacing, setReplacing] = useState<KeyRow | null>(null);
  const [removed, setRemoved] = useState<KeyRow | null>(null);
  return (
    <ListSection
      title="Keys"
      end={
        <Button
          variant="quiet"
          size="sm"
          onClick={() => {
            setReplacing(null);
            editing.onOpenChange(true);
          }}
        >
          <PlusIcon aria-hidden />
          Add
        </Button>
      }
    >
      {keys.length === 0 ? (
        <p className="text-caption text-pretty text-muted-foreground">
          No keys on {name}. An app that needs one, such as an OpenRouter key,
          asks for it by name.
        </p>
      ) : (
        <List className={INSET_LIST_CLASS} aria-label={`Keys on ${name}`}>
          {keys.map((key) => (
            <ListItem key={key.name} className={INSET_ITEM_CLASS}>
              <div className="flex items-center gap-1 pr-1">
                <div
                  className={cn(
                    rowClass({ lines: 2, press: false }),
                    'min-w-0 flex-1',
                  )}
                >
                  <ListText>
                    <ListTitle>{key.title}</ListTitle>
                    <ListCaption>
                      <span
                        className={cn(
                          'tabular-nums',
                          key.checked === 'bad' && 'text-failed-foreground',
                        )}
                      >
                        {key.busy ? 'Saving…' : key.caption}
                      </span>
                    </ListCaption>
                  </ListText>
                </div>
                <Menu>
                  <MenuTrigger
                    render={
                      <Button variant="ghost" size="icon" disabled={key.busy} />
                    }
                    aria-label={`More for the ${key.title} key`}
                  >
                    <EllipsisIcon aria-hidden />
                  </MenuTrigger>
                  <MenuContent side="bottom" align="end" className="w-44">
                    <MenuItem
                      onClick={() => {
                        setReplacing(key);
                        editing.onOpenChange(true);
                      }}
                    >
                      Replace…
                    </MenuItem>
                    <MenuItem
                      destructive
                      onClick={() => {
                        setRemoved(key);
                        removing.onOpenChange(true);
                      }}
                    >
                      Remove…
                    </MenuItem>
                  </MenuContent>
                </Menu>
              </div>
            </ListItem>
          ))}
        </List>
      )}
      <KeyDialog
        key={`${editing.round}/${replacing?.name ?? ''}`}
        opened={editing}
        computer={name}
        replacing={replacing}
        onSave={onSave}
      />
      <ConfirmSheet
        opened={removing}
        title={`Remove the ${removed?.title ?? ''} key?`}
        description={`It is deleted from ${name}. Apps that use it stop working until you add it again.`}
        action="Remove"
        onConfirm={() => removed !== null && onRemove(removed.name)}
      />
    </ListSection>
  );
}
