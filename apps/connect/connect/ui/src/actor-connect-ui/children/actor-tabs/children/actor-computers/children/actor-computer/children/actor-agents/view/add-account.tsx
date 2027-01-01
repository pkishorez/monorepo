import type { ReactNode } from 'react';
import { KeyRoundIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListChevron,
  ListGlyph,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { AccountMark } from '../../../../../../../view/shared/index.ts';
import type { mainToAdd, providersThere } from '../shared/index.ts';

const MOST_SHOWN = 40;

export function AddAccount({
  isOpen,
  computer,
  choices,
  onClose,
  onAdd,
  onAnother,
}: {
  readonly isOpen: boolean;
  readonly computer: string;
  readonly choices: ReturnType<typeof mainToAdd>;
  readonly onClose: () => void;
  readonly onAdd: (provider: string) => void;
  readonly onAnother: () => void;
}) {
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent>
        <DrawerTitle>Add an account</DrawerTitle>
        <DrawerDescription>
          It works on {computer}. You sign in next.
        </DrawerDescription>
        <List aria-label="Accounts to add" navigable>
          {choices.map(({ provider, name }) => (
            <Row
              key={provider}
              mark={
                <AccountMark provider={provider} name={name} size="small" />
              }
              name={name}
              onPress={() => onAdd(provider)}
            />
          ))}
          <Row
            mark={
              <ListGlyph>
                <KeyRoundIcon aria-hidden />
              </ListGlyph>
            }
            name="Another provider"
            line="With an API key"
            onPress={onAnother}
          />
        </List>
      </DrawerContent>
    </Drawer>
  );
}

export function AddAnother({
  isOpen,
  searched,
  providers,
  onSearch,
  onClose,
  onAdd,
}: {
  readonly isOpen: boolean;
  readonly searched: string;
  readonly onSearch: (text: string) => void;
  readonly providers: ReturnType<typeof providersThere>;
  readonly onClose: () => void;
  readonly onAdd: (provider: string) => void;
}) {
  return (
    <Dialog
      phone="top"
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogTitle>Another provider</DialogTitle>
        <DialogDescription>You need an API key from it.</DialogDescription>
        <Providers
          searched={searched}
          providers={providers}
          onSearch={onSearch}
          onAdd={onAdd}
        />
      </DialogContent>
    </Dialog>
  );
}

function Providers({
  searched,
  providers: { found, problem },
  onSearch,
  onAdd,
}: {
  readonly searched: string;
  readonly providers: ReturnType<typeof providersThere>;
  readonly onSearch: (text: string) => void;
  readonly onAdd: (provider: string) => void;
}) {
  if (problem !== null)
    return (
      <p role="alert" className="text-label text-destructive">
        {problem}
      </p>
    );
  return (
    <>
      <Input
        type="search"
        aria-label="Search providers"
        placeholder="Search providers"
        value={searched}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => onSearch(event.currentTarget.value)}
      />
      <div className="h-[min(20rem,40dvh)] overflow-y-auto overscroll-contain">
        {found === null && (
          <div aria-hidden className="flex flex-col gap-3 py-2">
            {[0, 1, 2, 3].map((key) => (
              <Skeleton key={key} className="h-9 w-full" />
            ))}
          </div>
        )}
        {found?.length === 0 && (
          <p className="py-3 text-label text-muted-foreground">
            No provider is called that.
          </p>
        )}
        <List aria-label="Providers" navigable>
          {found?.slice(0, MOST_SHOWN).map(({ id, name }) => (
            <Row
              key={id}
              mark={<AccountMark provider={id} name={name} size="small" />}
              name={name}
              onPress={() => onAdd(id)}
            />
          ))}
        </List>
        {found !== null && found.length > MOST_SHOWN && (
          <p className="py-3 text-label text-muted-foreground">
            {found.length - MOST_SHOWN} more. Search to find them.
          </p>
        )}
      </div>
    </>
  );
}

function Row({
  mark,
  name,
  line,
  onPress,
}: {
  readonly mark: ReactNode;
  readonly name: string;
  readonly line?: string;
  readonly onPress: () => void;
}) {
  return (
    <ListItem divider="glyph">
      <button
        type="button"
        {...ROW_DATA}
        className={rowClass({ lines: line === undefined ? 1 : 2 })}
        onClick={onPress}
      >
        {mark}
        <ListText>
          <ListTitle>{name}</ListTitle>
          {line !== undefined && <ListCaption>{line}</ListCaption>}
        </ListText>
        <ListChevron />
      </button>
    </ListItem>
  );
}
