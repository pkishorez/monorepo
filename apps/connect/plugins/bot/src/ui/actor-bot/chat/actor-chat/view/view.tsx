import { useEffect, useRef } from 'react';
import {
  EllipsisIcon,
  PencilIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
} from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogClose,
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
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { TITLE_MAX } from '@kestack/connect-plugin-bot/api';
import { COARSE, ToolsPicker } from '../../../view/shared/index.ts';
import {
  checkedAtOf,
  type ChatShape,
  isGone,
  isLoading,
  isRunning,
  isWritable,
  messagesOf,
  pickedOf,
  placeOf,
  problemOf,
  reasonOf,
  sentOf,
  subtitleOf,
  titleOf,
  toolLineOf,
  toolPlaceOf,
  webOf,
} from '../logic/shared/index.ts';
import { Composer } from './composer.tsx';
import { Thread } from './thread.tsx';

type BodyProps = ViewPropsOf<typeof ChatShape>;

function Banner(self: BodyProps) {
  const place = placeOf(self);
  const at = checkedAtOf(self) ?? place.savedAt;
  const age =
    at === null ? null : (
      <>
        {' '}
        <b>
          <Freshness at={at} />
        </b>
      </>
    );
  switch (place.block) {
    case null:
      return null;
    case 'Offline':
      return (
        <StaleBanner>
          You’re offline. Showing what this phone saved{age}.
        </StaleBanner>
      );
    case 'Away':
      return (
        <StaleBanner>
          {place.computerName} is offline. This is the chat as it was{age}.
        </StaleBanner>
      );
    case 'NotRunning':
      return (
        <StaleBanner variant={place.failed ? 'failed' : 'stale'}>
          Bot isn’t running on {place.computerName}. {place.status}. This is the
          chat as this phone saved it{age}.
        </StaleBanner>
      );
  }
}

function RenameForm(self: BodyProps) {
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!matchMedia(COARSE).matches) field.current?.select();
  }, []);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const title = String(
          new FormData(event.currentTarget).get('title') ?? '',
        );
        self.send({ _tag: 'Renamed', title });
      }}
      className="flex flex-col gap-4 pt-2"
    >
      <Input
        ref={field}
        name="title"
        aria-label="Title"
        defaultValue={titleOf(self)}
        maxLength={TITLE_MAX}
        autoComplete="off"
        enterKeyHint="done"
        required
      />
      {self.model.problem !== null && (
        <p role="alert" className="text-caption text-failed-foreground">
          {self.model.problem}
        </p>
      )}
      <DialogActions>
        <DialogClose render={<Button variant="secondary" />}>
          Cancel
        </DialogClose>
        <Button type="submit" disabled={self.model.saving}>
          {self.model.saving && <Spinner aria-hidden />}
          Rename
        </Button>
      </DialogActions>
    </form>
  );
}

export function Body(self: BodyProps) {
  const { model, send } = self;
  const place = placeOf(self);
  const writable = isWritable(self);
  const title = titleOf(self);
  const sheet = model.sheet;
  const close = (open: boolean) => {
    if (!open) send({ _tag: 'SheetClosed' });
  };
  const problem = problemOf(self);

  return (
    <Page
      scroll={false}
      title={title}
      subtitle={subtitleOf(self)}
      end={
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Change tools"
            disabled={!writable}
            onClick={() => send({ _tag: 'SheetOpened', sheet: 'tools' })}
          >
            <SlidersHorizontalIcon aria-hidden />
          </Button>
          <Menu
            onAction={(value) => {
              if (value === 'rename' || value === 'delete')
                send({ _tag: 'SheetOpened', sheet: value });
            }}
          >
            <MenuTrigger
              disabled={!writable}
              render={
                <Button variant="ghost" size="icon" aria-label="Chat actions" />
              }
            >
              <EllipsisIcon aria-hidden />
            </MenuTrigger>
            <MenuContent>
              <MenuItem value="rename">
                <PencilIcon aria-hidden />
                Rename
              </MenuItem>
              <MenuItem value="delete" destructive>
                <Trash2Icon aria-hidden />
                Delete chat
              </MenuItem>
            </MenuContent>
          </Menu>
        </>
      }
      dock={
        <>
          {problem !== null && sheet === 'none' && (
            <div className="mx-auto flex w-full max-w-3xl items-center gap-2 px-4 @3xl/page:px-8">
              <p
                role="alert"
                className="min-w-0 flex-1 text-caption text-pretty text-failed-foreground"
              >
                {problem}
              </p>
              {model.problem !== null && (
                <Button
                  variant="ghost"
                  size="xs"
                  flush="end"
                  onClick={() => send({ _tag: 'ProblemDismissed' })}
                  className="shrink-0"
                >
                  Dismiss
                </Button>
              )}
            </div>
          )}
          <Composer
            running={isRunning(self)}
            sending={model.sending.length > 0}
            stopping={model.stopping}
            reason={isGone(self) ? 'This chat is gone.' : reasonOf(self)}
            delivered={model.delivered}
            onSend={(id, text) => send({ _tag: 'Sent', id, text })}
            onStop={() => send({ _tag: 'Stopped' })}
          />
        </>
      }
    >
      {place.block !== null && (
        <div className="mx-auto w-full max-w-3xl px-4 py-1 @3xl/page:px-8">
          <Banner {...self} />
        </div>
      )}
      {isGone(self) ? (
        <div className="flex min-h-0 flex-1 items-center justify-center p-6">
          <p className="max-w-xs text-center text-body text-balance text-muted-foreground">
            This chat isn’t on {place.computerName} any more.
          </p>
        </div>
      ) : (
        <Thread
          messages={messagesOf(self)}
          loading={isLoading(self)}
          computerName={place.computerName}
          sent={sentOf(self)}
          lineOf={toolLineOf}
          placeOf={(tool) => toolPlaceOf(self, tool)}
        />
      )}
      <Drawer open={sheet === 'tools'} onOpenChange={close}>
        <DrawerContent>
          <DrawerTitle>Tools for this chat</DrawerTitle>
          <DrawerDescription>
            Claude can use these in this chat, from your next message on.
          </DrawerDescription>
          <div className="pt-4">
            <ToolsPicker
              mcps={model.mcps}
              listed={model.listed}
              unlisted={model.unlisted}
              picked={pickedOf(self)}
              web={webOf(self)}
              busy={model.saving}
              ready={writable}
              submit="Save tools"
              problem={model.problem}
              onSubmit={({ mcps, web }) =>
                send({ _tag: 'ToolsPicked', mcps: [...mcps], web })
              }
            />
          </div>
        </DrawerContent>
      </Drawer>
      <Dialog open={sheet === 'rename'} onOpenChange={close}>
        <DialogContent>
          <DialogTitle>Rename chat</DialogTitle>
          {sheet === 'rename' && <RenameForm {...self} />}
        </DialogContent>
      </Dialog>
      <Dialog open={sheet === 'delete'} onOpenChange={close}>
        <DialogContent>
          <DialogTitle>Delete “{title}”?</DialogTitle>
          <DialogDescription>
            Its messages go from {place.computerName} for good.
          </DialogDescription>
          {model.problem !== null && (
            <p role="alert" className="text-caption text-failed-foreground">
              {model.problem}
            </p>
          )}
          <DialogActions>
            <DialogClose render={<Button variant="secondary" />}>
              Keep it
            </DialogClose>
            <Button
              variant="destructive"
              disabled={model.saving}
              onClick={() => send({ _tag: 'DeleteAsked' })}
            >
              {model.saving && <Spinner aria-hidden />}
              Delete chat
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </Page>
  );
}
