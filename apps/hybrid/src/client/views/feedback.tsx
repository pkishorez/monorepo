import type { ReactNode } from 'react';
import { HeartIcon, PlusIcon, SendIcon } from 'lucide-react';
import { View } from '@kestack/kabuki/react';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { SwipeRow } from '@kestack/web-platform/ui/blocks/swipe-row';
import {
  BUTTON_VARIANTS,
  Button,
} from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@kestack/web-platform/ui/components/dialog';
import { Label } from '@kestack/web-platform/ui/components/field';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import { toast } from '@kestack/web-platform/ui/components/toast';
import { feedback } from '@kestack/web-platform/ui/foundations';
import { Pages } from '../../pages/index.ts';
import { Card, Hint, Screen, Section } from './shared/index.ts';

function Pressing() {
  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {BUTTON_VARIANTS.map(({ name, title }) => (
          <Button key={name} variant={name}>
            {title}
          </Button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Button size="icon" aria-label="Add">
          <PlusIcon aria-hidden="true" />
        </Button>
        <Button size="icon" variant="secondary" aria-label="Like">
          <HeartIcon aria-hidden="true" />
        </Button>
        <Button size="icon" variant="ghost" aria-label="Send">
          <SendIcon aria-hidden="true" />
        </Button>
        <Button variant="secondary" disabled>
          Off: it shakes
        </Button>
      </div>
      <Button variant="secondary" className="w-full">
        A wide button
      </Button>
      <Hint>
        It moves the moment you touch it, and springs back when you let go. The
        smaller it is, the more it moves.
      </Hint>
    </Card>
  );
}

function Rows() {
  return (
    <Card className="overflow-hidden p-0 sm:p-0">
      <List aria-label="Rows" className="mx-0 @3xl/page:mx-0">
        {['Ada’s MacBook', 'Studio'].map((name) => (
          <ListItem key={name}>
            <button type="button" {...ROW_DATA} className={rowClass()}>
              <ListText>
                <ListTitle>{name}</ListTitle>
                <ListCaption>It sinks a little</ListCaption>
              </ListText>
              <ListChevron />
            </button>
          </ListItem>
        ))}
      </List>
    </Card>
  );
}

function Changing() {
  return (
    <Card className="space-y-5">
      <SwitchRow
        title="Wi-Fi"
        caption="Press anywhere on the row"
        className="-mx-2 rounded-control px-2"
      />
      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <Label>
          <Checkbox /> Milk
        </Label>
        <Label>
          <Checkbox /> Eggs
        </Label>
        <Label>
          <Checkbox /> Bread
        </Label>
      </div>
      <RadioGroup
        aria-label="Size"
        defaultValue="small"
        className="flex-row gap-6"
      >
        <Label>
          <Radio value="small" /> Small
        </Label>
        <Label>
          <Radio value="large" /> Large
        </Label>
      </RadioGroup>
      <Hint>
        A box and its words sink as one, with one light tap for every new value.
      </Hint>
    </Card>
  );
}

function Moving({
  notes,
  onSwiped,
  onRestore,
}: {
  readonly notes: ReadonlyArray<string>;
  readonly onSwiped: (note: string) => void;
  readonly onRestore: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {notes.map((note) => (
          <SwipeRow
            key={note}
            onSwipe={() => onSwiped(note)}
            className="rounded-2xl bg-card"
          >
            <p className="flex min-h-14 items-center px-4 text-control select-none">
              {note}
            </p>
          </SwipeRow>
        ))}
        {notes.length < 3 && (
          <Button variant="quiet" size="sm" onClick={onRestore}>
            Put them back
          </Button>
        )}
      </div>
      <ContextMenu
        label="A held note"
        items={
          <>
            <MenuItem value="rename">Rename</MenuItem>
            <MenuItem value="share">Share</MenuItem>
          </>
        }
      >
        <p className="flex min-h-14 items-center rounded-2xl bg-card px-4 text-control shadow-card select-none">
          Hold me
        </p>
      </ContextMenu>
      <Hint>
        Swipe a note left. When Delete pops you feel a light tap, and letting go
        deletes it. Pull it back, and it stays.
      </Hint>
    </div>
  );
}

function Opening() {
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Menu>
          <MenuTrigger render={<Button variant="secondary" />}>
            Actions
          </MenuTrigger>
          <MenuContent>
            <MenuItem>Rename</MenuItem>
            <MenuItem>Share</MenuItem>
          </MenuContent>
        </Menu>
        <Select defaultValue="day">
          <SelectTrigger aria-label="How often" className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="day">Every day</SelectItem>
            <SelectItem value="week">Every week</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Hint>
        The page dims behind anything that opens. You feel a firm tap as it
        opens, and a light one for the option you pick.
      </Hint>
    </Card>
  );
}

function Outcome({
  title,
  about,
  children,
}: {
  readonly title: string;
  readonly about: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-control font-medium">{title}</p>
        <p className="text-caption text-pretty text-muted-foreground">
          {about}
        </p>
      </div>
      {children}
    </div>
  );
}

function Outcomes() {
  return (
    <Card className="divide-y divide-border p-0 sm:p-0">
      <Outcome title="Sent" about="One firm tap, a light pop">
        <Button size="sm" onClick={() => feedback('sent')}>
          Send
        </Button>
      </Outcome>
      <Outcome title="Done" about="Two quick taps, two notes going up">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            toast.success('Update installed');
          }}
        >
          Finish
        </Button>
      </Outcome>
      <Outcome title="A message" about="One light tap, no sound">
        <Button
          size="sm"
          variant="secondary"
          haptic="light"
          onClick={() => {
            toast('Ada-MacBook is back');
          }}
        >
          Show
        </Button>
      </Outcome>
      <Outcome title="Needs you" about="Two even taps, a low knock">
        <Dialog onOpenChange={(open) => open && feedback('ask')}>
          <DialogTrigger render={<Button size="sm" variant="destructive" />}>
            Remove
          </DialogTrigger>
          <DialogContent className="max-w-sm">
            <DialogTitle>Remove this computer?</DialogTitle>
            <DialogDescription>
              Its chats stay on it. You can add it again later.
            </DialogDescription>
            <DialogActions>
              <DialogClose render={<Button variant="secondary" />}>
                Cancel
              </DialogClose>
              <DialogClose render={<Button variant="destructive" />}>
                Remove
              </DialogClose>
            </DialogActions>
          </DialogContent>
        </Dialog>
      </Outcome>
      <Outcome title="Failed" about="Three dull taps, a quick double note">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            toast.error('Could not reach the computer');
          }}
        >
          Fail
        </Button>
      </Outcome>
    </Card>
  );
}

export const FeedbackView = View.make(
  Pages.FeedbackLive,
  ({ root, model, send }) => {
    const { settings } = model;
    return (
      <Screen
        title="Feedback"
        subtitle="How the app answers a finger. Try everything below."
      >
        <div {...root} className="space-y-10">
          {settings !== null && (
            <Section title="On or off, in the whole app">
              <Card className="divide-y divide-border p-0 sm:p-0">
                <SwitchRow
                  title="Haptics"
                  className="px-4"
                  checked={settings.haptics}
                  onCheckedChange={(haptics) =>
                    send({
                      _tag: 'Chosen',
                      settings: { ...settings, haptics },
                    })
                  }
                />
                <SwitchRow
                  title="Sounds"
                  className="px-4"
                  checked={settings.sounds}
                  onCheckedChange={(sounds) =>
                    send({ _tag: 'Chosen', settings: { ...settings, sounds } })
                  }
                />
              </Card>
            </Section>
          )}
          <Section title="How it went: the only moments with a sound">
            <Outcomes />
          </Section>
          <Section title="Pressing">
            <Pressing />
            <Rows />
          </Section>
          <Section title="Changing">
            <Changing />
          </Section>
          <Section title="Opening">
            <Opening />
          </Section>
          <Section title="Moving">
            <Moving
              notes={model.notes}
              onSwiped={(note) => send({ _tag: 'NoteSwiped', note })}
              onRestore={() => send({ _tag: 'NotesRestored' })}
            />
          </Section>
        </div>
      </Screen>
    );
  },
);
