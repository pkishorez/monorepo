import {
  CommandEmpty as EmptyPrimitive,
  CommandGroupLabel as GroupLabelPrimitive,
  CommandGroup as GroupPrimitive,
  CommandInput as InputPrimitive,
  CommandItemText as ItemTextPrimitive,
  CommandItem as ItemPrimitive,
  CommandList as ListPrimitive,
  Command as Primitive,
  CommandSeparator as SeparatorPrimitive,
  CommandShortcut as ShortcutPrimitive,
} from '@ui-sdk/react/command';
import type { CommandProps as PrimitiveProps } from '@ui-sdk/react/command';
import { SearchIcon } from 'lucide-react';
import { useRef } from 'react';
import type { ComponentProps, JSXElementConstructor, ReactNode } from 'react';
import { cn } from '../../foundations/index.ts';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../dialog/index.ts';
import type { DialogProps } from '../dialog/index.ts';
import { Kbd } from '../kbd/index.ts';
import { ScrollArea } from '../scroll-area/index.ts';
import {
  COMMAND_CLASS,
  DIALOG_CLASS,
  EMPTY_CLASS,
  GROUP_CLASS,
  GROUP_LABEL_CLASS,
  HIDDEN_CLASS,
  INPUT_CLASS,
  INPUT_ROW_CLASS,
  ITEM_CLASS,
  ITEM_TEXT_CLASS,
  LIST_AREA_CLASS,
  LIST_CLASS,
  SEPARATOR_CLASS,
  SHORTCUT_CLASS,
} from './styles.ts';

/*
 * A search field over a list of commands that stays open while someone
 * types, drawn in the tokens: on its own in a page, or in a
 * CommandDialog as a command palette. It is UI SDK's Command, which does
 * everything a command menu does: the search that narrows and ranks, the
 * keys that move the highlight while focus stays in the field, Enter to
 * run, shortcuts, pages, and an action that stays pending while its
 * Promise runs. This adds how it looks, the search icon in the field's
 * row, and the shortcut drawn as a Kbd.
 *
 * `onAction` on the Command gets the `value` of the command that ran.
 */

// Any part UI SDK draws, with our className in place of its own.
type Styled<Part extends JSXElementConstructor<any>> = Omit<
  ComponentProps<Part>,
  'className'
> & {
  /** Added last, so it wins over the part's own classes. */
  readonly className?: string;
};

export type CommandProps = Omit<PrimitiveProps, 'className'> & {
  /** Added last, so it wins over the command menu's own classes. */
  readonly className?: string;
};

/**
 * The command menu: holds the search field, the empty message and the
 * list. The first command is highlighted from the start, and the best
 * match as someone types, so Enter always runs something; pass
 * `autoHighlight={false}` to wait for the arrow keys.
 */
export function Command({
  autoHighlight = true,
  className,
  ...props
}: CommandProps) {
  return (
    <Primitive
      {...props}
      autoHighlight={autoHighlight}
      className={cn(COMMAND_CLASS, className)}
    />
  );
}

export type CommandInputProps = Styled<typeof InputPrimitive>;

/**
 * The search field, after a search icon. Name it with `aria-label`
 * unless the dialog around it already says what it searches.
 */
export function CommandInput({ className, ...props }: CommandInputProps) {
  return (
    <div data-slot="command-input-row" className={INPUT_ROW_CLASS}>
      <SearchIcon aria-hidden="true" />
      <InputPrimitive {...props} className={cn(INPUT_CLASS, className)} />
    </div>
  );
}

export type CommandListProps = Styled<typeof ListPrimitive>;

/**
 * The commands, and their groups. It scrolls once it is tall, in a
 * ScrollArea, with a thin scrollbar and its edges faded where there is
 * more. `className` is the scrolling area's: give it a height there.
 */
export function CommandList({ className, ...props }: CommandListProps) {
  return (
    <ScrollArea className={cn(LIST_AREA_CLASS, className)}>
      <ListPrimitive {...props} className={LIST_CLASS} />
    </ScrollArea>
  );
}

export type CommandEmptyProps = Styled<typeof EmptyPrimitive>;

/** What shows while no command matches. Put it before the list, not in it. */
export function CommandEmpty({ className, ...props }: CommandEmptyProps) {
  return <EmptyPrimitive {...props} className={cn(EMPTY_CLASS, className)} />;
}

export type CommandGroupProps = Styled<typeof GroupPrimitive>;

/** Related commands, hidden while none of them matches. */
export function CommandGroup({ className, ...props }: CommandGroupProps) {
  return <GroupPrimitive {...props} className={cn(GROUP_CLASS, className)} />;
}

export type CommandGroupLabelProps = Styled<typeof GroupLabelPrimitive>;

/** The name over a group. */
export function CommandGroupLabel({
  className,
  ...props
}: CommandGroupLabelProps) {
  return (
    <GroupLabelPrimitive
      {...props}
      className={cn(GROUP_LABEL_CLASS, className)}
    />
  );
}

export type CommandItemProps = Styled<typeof ItemPrimitive>;

/**
 * A command. `label` is what the search matches when its content isn't
 * plain text, `keywords` more words it matches, and `shortcut`, like
 * `"mod+p"`, runs it while the list is in the page.
 */
export function CommandItem({ className, ...props }: CommandItemProps) {
  return <ItemPrimitive {...props} className={cn(ITEM_CLASS, className)} />;
}

export type CommandItemTextProps = Styled<typeof ItemTextPrimitive>;

/** A command's text, with the letters the search matched drawn heavier. */
export function CommandItemText({ className, ...props }: CommandItemTextProps) {
  return (
    <ItemTextPrimitive {...props} className={cn(ITEM_TEXT_CLASS, className)} />
  );
}

export type CommandShortcutProps = Styled<typeof ShortcutPrimitive>;

/**
 * The keys of its command's `shortcut`, as a Kbd at the row's end, shown
 * only where a keyboard is likely.
 */
export function CommandShortcut({ className, ...props }: CommandShortcutProps) {
  return (
    <ShortcutPrimitive
      {...props}
      render={<Kbd />}
      className={cn(SHORTCUT_CLASS, className)}
    />
  );
}

export type CommandSeparatorProps = Styled<typeof SeparatorPrimitive>;

/** A line between groups, hidden while the search narrows the list. */
export function CommandSeparator({
  className,
  ...props
}: CommandSeparatorProps) {
  return (
    <SeparatorPrimitive {...props} className={cn(SEPARATOR_CLASS, className)} />
  );
}

export type CommandDialogProps = Omit<DialogProps, 'phone' | 'children'> & {
  /** What the palette is for, such as "Search docs": read by screen readers. */
  readonly title: string;
  /** More about it, read by screen readers after the title. */
  readonly description?: string;
  /** Added last to the dialog, so it wins over its own classes. */
  readonly className?: string;
  /** The Command. */
  readonly children?: ReactNode;
};

/**
 * Where focus goes as a palette opens. Under a mouse, into the search
 * field, to type at once. On touch, to the dialog itself, so the
 * keyboard doesn't rise and cover half the list before it is read; a tap
 * on the field brings it. Decided by the pointer, as every density is,
 * and as it opens, since whatever opened it may not be UI SDK's trigger
 * and so can't tell UI SDK a finger did.
 */
const FINE_POINTER = '(pointer: fine)';

/**
 * A command palette: a Command in a Dialog, held near the top of the
 * screen, and a dialog on a phone too, where the keyboard needs the room
 * a drawer would take. Its title is for screen readers; the search field
 * says the rest. Close it from the Command's `onAction`.
 */
export function CommandDialog({
  title,
  description,
  className,
  children,
  ...props
}: CommandDialogProps) {
  const box = useRef<HTMLDivElement>(null);
  const initialFocus = () =>
    window.matchMedia(FINE_POINTER).matches
      ? (box.current?.querySelector<HTMLElement>(
          '[data-slot="command-input"]',
        ) ?? box.current)
      : box.current;
  return (
    <Dialog {...props}>
      <DialogContent
        ref={box}
        initialFocus={initialFocus}
        className={cn(DIALOG_CLASS, className)}
      >
        <DialogTitle className={HIDDEN_CLASS}>{title}</DialogTitle>
        {description === undefined ? null : (
          <DialogDescription className={HIDDEN_CLASS}>
            {description}
          </DialogDescription>
        )}
        {children}
      </DialogContent>
    </Dialog>
  );
}

// Parts that draw nothing of their own: they hold, connect or group.
export {
  CommandItemIcon,
  CommandPage,
  createCommandController,
} from '@ui-sdk/react/command';
