import type { ReactNode } from 'react';
import { EllipsisIcon } from 'lucide-react';
import { View } from '@kestack/kabuki/react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import {
  BUTTON_VARIANTS,
  Button,
} from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Field,
  FieldLabel,
  Label,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { Progress } from '@kestack/web-platform/ui/components/progress';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import { toast } from '@kestack/web-platform/ui/components/toast';
import { TOKEN_GROUPS } from '@kestack/web-platform/ui/foundations';
import { Pages } from '../../pages/index.ts';
import { Card, Hint, Screen, Section } from './shared/index.ts';

const RULES = [
  'One thing on a screen has color: the button for its main action.',
  'What is on or selected is ink, the color of the text.',
  'Red is only for what deletes, or went wrong.',
  'Green and amber are only dots and icons, never words.',
];

const SURFACES = TOKEN_GROUPS.filter(({ kind }) => kind !== 'radius');

function Colors() {
  return (
    <div className="space-y-6">
      {SURFACES.map((group) => (
        <Section key={group.title} title={group.title}>
          <Card className="divide-y divide-border p-0 sm:p-0">
            {group.swatches.map((swatch) => (
              <div
                key={swatch.token}
                className="flex items-center gap-4 px-4 py-3"
              >
                <span
                  aria-hidden="true"
                  className="grid size-11 shrink-0 place-items-center rounded-control text-label shadow-card"
                  style={{
                    background: `var(--${swatch.token})`,
                    color:
                      swatch.text === undefined
                        ? undefined
                        : `var(--${swatch.text})`,
                  }}
                >
                  {swatch.text === undefined ? '' : 'Aa'}
                </span>
                <div className="min-w-0">
                  <p className="text-control font-medium">{swatch.title}</p>
                  <p className="text-caption text-pretty text-muted-foreground">
                    {swatch.what}
                  </p>
                </div>
              </div>
            ))}
          </Card>
        </Section>
      ))}
    </div>
  );
}

function ButtonsShown() {
  return (
    <Card className="divide-y divide-border p-0 sm:p-0">
      {BUTTON_VARIANTS.map(({ name, title, what }) => (
        <div key={name} className="space-y-3 px-4 py-4">
          <Button variant={name}>{title}</Button>
          <Hint>{what}</Hint>
        </div>
      ))}
    </Card>
  );
}

function OpensMenu() {
  return (
    <Menu>
      <MenuTrigger render={<Button variant="secondary" />}>
        <EllipsisIcon aria-hidden="true" /> Dropdown
      </MenuTrigger>
      <MenuContent>
        <MenuItem value="rename">Rename</MenuItem>
        <MenuItem value="duplicate">Duplicate</MenuItem>
        <MenuSeparator />
        <MenuItem value="delete" destructive>
          Delete
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

function OpensDialog({
  label,
  title,
  about,
  action,
}: {
  readonly label: string;
  readonly title: string;
  readonly about: string;
  readonly action: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="secondary" />}>
        {label}
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{about}</DialogDescription>
        <DialogActions>
          <DialogClose render={<Button variant="secondary" />}>
            Cancel
          </DialogClose>
          {action}
        </DialogActions>
      </DialogContent>
    </Dialog>
  );
}

function OpensDrawer() {
  return (
    <Drawer>
      <DrawerTrigger render={<Button variant="secondary" />}>
        Drawer
      </DrawerTrigger>
      <DrawerContent>
        <DrawerTitle>Notifications</DrawerTitle>
        <DrawerDescription>What this app may tell you about.</DrawerDescription>
        <div>
          <SwitchRow
            title="Messages"
            defaultChecked
            className="-mx-2 rounded-control px-2"
          />
          <SwitchRow title="Updates" className="-mx-2 rounded-control px-2" />
        </div>
        <DrawerActions>
          <DrawerClose render={<Button />}>Done</DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}

function Floating() {
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <OpensMenu />
        <OpensDialog
          label="Dialog"
          title="Share this folder?"
          about="Anyone with the link can read what is in it."
          action={<DialogClose render={<Button />}>Share</DialogClose>}
        />
        <OpensDialog
          label="Dialog that deletes"
          title="Delete this folder?"
          about="Its 12 files go with it. This can’t be undone."
          action={
            <DialogClose render={<Button variant="destructive" />}>
              Delete
            </DialogClose>
          }
        />
        <OpensDrawer />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() => {
            toast.success('Folder shared');
          }}
        >
          Good news
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            toast.warning('Almost out of space');
          }}
        >
          A warning
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            toast.error('Could not share the folder');
          }}
        >
          Bad news
        </Button>
      </div>
      <Hint>
        What floats is a shade lighter than the page in the dark theme, with an
        edge and a deep shadow. It never has a color of its own.
      </Hint>
    </Card>
  );
}

function Controls() {
  return (
    <Card className="space-y-5">
      <SwitchRow
        title="Switch"
        caption="On is ink, not blue"
        defaultChecked
        className="-mx-2 rounded-control px-2"
      />
      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <Label>
          <Checkbox defaultChecked /> Checked
        </Label>
        <Label>
          <Checkbox /> Not checked
        </Label>
      </div>
      <RadioGroup
        aria-label="Plan"
        defaultValue="monthly"
        className="flex-row gap-6"
      >
        <Label>
          <Radio value="monthly" /> Monthly
        </Label>
        <Label>
          <Radio value="yearly" /> Yearly
        </Label>
      </RadioGroup>
      <SegmentedControl aria-label="Range" defaultValue="week">
        <SegmentedControlItem value="day">Day</SegmentedControlItem>
        <SegmentedControlItem value="week">Week</SegmentedControlItem>
        <SegmentedControlItem value="month">Month</SegmentedControlItem>
      </SegmentedControl>
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input placeholder="Ada Lovelace" />
      </Field>
      <Select placeholder="Choose a role">
        <SelectTrigger aria-label="Role">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="viewer">Viewer</SelectItem>
          <SelectItem value="editor">Editor</SelectItem>
        </SelectContent>
      </Select>
      <Progress value={60} label="Uploading" />
    </Card>
  );
}

function States() {
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Badge>Default</Badge>
        <Badge variant="outline">Outline</Badge>
        <Badge variant="destructive">Failed</Badge>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-control">
        {(
          [
            ['ready', 'Online'],
            ['busy', 'Working'],
            ['waiting', 'Waits for you'],
            ['failed', 'Failed'],
            ['idle', 'Off'],
          ] as const
        ).map(([tone, word]) => (
          <span key={tone} className="flex items-center gap-2">
            <StatusDot tone={tone} />
            {word}
          </span>
        ))}
      </div>
    </Card>
  );
}

export const ColorView = View.make(Pages.ColorLive, ({ root }) => (
  <Screen
    title="Color"
    subtitle="One thing on a screen stands out. Everything else is black, white and grey."
  >
    <div {...root} className="space-y-10">
      <ul className="list-disc space-y-1.5 pl-5 text-body text-pretty">
        {RULES.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <Section title="Buttons">
        <ButtonsShown />
      </Section>
      <Section title="What floats">
        <Floating />
      </Section>
      <Section title="What you set">
        <Controls />
      </Section>
      <Section title="How things are">
        <States />
      </Section>
      <Colors />
    </div>
  </Screen>
));
