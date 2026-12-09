import type { Editor } from '@tiptap/react';
import { useEditorState } from '@tiptap/react';
import {
  BoldIcon,
  CodeIcon,
  HeadingIcon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  TextQuoteIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Button } from '../../../components/button/index.ts';
import { Input } from '../../../components/input/index.ts';
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '../../../components/menu/index.ts';
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '../../../components/popover/index.ts';
import {
  LINK_ACTIONS_CLASS,
  LINK_FORM_CLASS,
  TOOLBAR_CLASS,
  TOOLBAR_DIVIDER_CLASS,
} from '../styles.ts';

/*
 * The toolbar, for a finger or a mouse: what typing Markdown does, a
 * press away. Each button shows whether what it sets is set where the
 * caret is. It is one stop for Tab, and ← and → move along it. A press
 * keeps the caret in the words, so the keyboard stays up on a phone.
 */

type Level = 0 | 1 | 2 | 3;

const LEVELS: ReadonlyArray<{ readonly level: Level; readonly name: string }> =
  [
    { level: 0, name: 'Text' },
    { level: 1, name: 'Heading 1' },
    { level: 2, name: 'Heading 2' },
    { level: 3, name: 'Heading 3' },
  ];

/** What is set where the caret is. */
const stateOf = (editor: Editor) => ({
  bold: editor.isActive('bold'),
  italic: editor.isActive('italic'),
  code: editor.isActive('code'),
  level: (([1, 2, 3] as const).find((level) =>
    editor.isActive('heading', { level }),
  ) ?? 0) as Level,
  bulletList: editor.isActive('bulletList'),
  orderedList: editor.isActive('orderedList'),
  blockquote: editor.isActive('blockquote'),
  link: editor.isActive('link'),
});

/** Keeps the caret in the editor when a button is pressed. */
const keepCaret = (event: { preventDefault: () => void }) =>
  event.preventDefault();

/** ← and →, Home and End move along the toolbar's buttons. */
const moveAlong = (event: KeyboardEvent<HTMLDivElement>) => {
  const buttons = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>('button'),
  ];
  const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (at === -1) return;
  const to =
    event.key === 'ArrowRight'
      ? (at + 1) % buttons.length
      : event.key === 'ArrowLeft'
        ? (at - 1 + buttons.length) % buttons.length
        : event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? buttons.length - 1
            : null;
  if (to === null) return;
  event.preventDefault();
  for (const button of buttons) button.tabIndex = -1;
  buttons[to]!.tabIndex = 0;
  buttons[to]!.focus();
};

function Toggle({
  label,
  pressed,
  disabled,
  first = false,
  onPress,
  children,
}: {
  readonly label: string;
  readonly pressed: boolean;
  readonly disabled: boolean;
  readonly first?: boolean;
  readonly onPress: () => void;
  readonly children: ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="quiet"
      size="icon-sm"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      tabIndex={first ? 0 : -1}
      onMouseDown={keepCaret}
      onClick={onPress}
    >
      {children}
    </Button>
  );
}

function Divider() {
  return <span aria-hidden className={TOOLBAR_DIVIDER_CLASS} />;
}

function HeadingMenu({
  editor,
  level,
  disabled,
}: {
  readonly editor: Editor;
  readonly level: Level;
  readonly disabled: boolean;
}) {
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            type="button"
            variant="quiet"
            size="icon-sm"
            aria-label="Heading"
            aria-pressed={level !== 0}
            disabled={disabled}
            tabIndex={-1}
            onMouseDown={keepCaret}
          />
        }
      >
        <HeadingIcon aria-hidden />
      </MenuTrigger>
      <MenuContent finalFocus={() => editor.view.dom}>
        <MenuRadioGroup
          value={String(level)}
          onValueChange={(value: string) => {
            const next = Number(value) as Level;
            const chain = editor.chain().focus();
            if (next === 0) chain.setParagraph().run();
            else chain.setHeading({ level: next }).run();
          }}
        >
          {LEVELS.map(({ level: each, name }) => (
            <MenuRadioItem key={each} value={String(each)} closeOnSelect>
              {name}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

/** An address as typed, made whole: `example.com` is `https://example.com`. */
const addressOf = (typed: string) => {
  const address = typed.trim();
  return address === '' || /^([a-z][a-z\d+.-]*:|\/|#)/i.test(address)
    ? address
    : `https://${address}`;
};

/*
 * The link's address is asked for in a popover: not a form, as the
 * editor may sit in one, which Enter here must not send.
 */
function LinkButton({
  editor,
  active,
  disabled,
}: {
  readonly editor: Editor;
  readonly active: boolean;
  readonly disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [href, setHref] = useState('');
  const apply = () => {
    const address = addressOf(href);
    const chain = editor.chain().focus().extendMarkRange('link');
    if (address === '') chain.unsetLink().run();
    else if (editor.state.selection.empty && !active)
      chain
        .insertContent({
          type: 'text',
          text: address,
          marks: [{ type: 'link', attrs: { href: address } }],
        })
        .run();
    else chain.setLink({ href: address }).run();
    setOpen(false);
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setHref(editor.getAttributes('link').href ?? '');
        setOpen(next);
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="quiet"
            size="icon-sm"
            aria-label={active ? 'Edit link' : 'Link'}
            aria-pressed={active}
            disabled={disabled}
            tabIndex={-1}
            onMouseDown={keepCaret}
          />
        }
      >
        <LinkIcon aria-hidden />
      </PopoverTrigger>
      <PopoverContent finalFocus={() => editor.view.dom}>
        <div className={LINK_FORM_CLASS}>
          <PopoverTitle>{active ? 'Edit link' : 'Add a link'}</PopoverTitle>
          <Input
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            aria-label="Address"
            placeholder="https://"
            value={href}
            onChange={(event) => setHref(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              event.stopPropagation();
              apply();
            }}
          />
          <div className={LINK_ACTIONS_CLASS}>
            {active ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  editor
                    .chain()
                    .focus()
                    .extendMarkRange('link')
                    .unsetLink()
                    .run();
                  setOpen(false);
                }}
              >
                Remove
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
            )}
            <Button type="button" size="sm" onClick={apply}>
              {active ? 'Save' : 'Add'}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** The editor's toolbar. */
export function Toolbar({
  editor,
  label,
  disabled,
}: {
  readonly editor: Editor;
  readonly label: string;
  readonly disabled: boolean;
}) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => stateOf(editor),
  });
  const run = (command: (chain: ReturnType<Editor['chain']>) => void) => () => {
    const chain = editor.chain().focus();
    command(chain);
  };
  return (
    <div
      role="toolbar"
      aria-label={`Format ${label}`}
      className={TOOLBAR_CLASS}
      onKeyDown={moveAlong}
    >
      <Toggle
        first
        label="Bold"
        pressed={state.bold}
        disabled={disabled}
        onPress={run((chain) => chain.toggleBold().run())}
      >
        <BoldIcon aria-hidden />
      </Toggle>
      <Toggle
        label="Italic"
        pressed={state.italic}
        disabled={disabled}
        onPress={run((chain) => chain.toggleItalic().run())}
      >
        <ItalicIcon aria-hidden />
      </Toggle>
      <HeadingMenu editor={editor} level={state.level} disabled={disabled} />
      <Divider />
      <Toggle
        label="Bulleted list"
        pressed={state.bulletList}
        disabled={disabled}
        onPress={run((chain) => chain.toggleBulletList().run())}
      >
        <ListIcon aria-hidden />
      </Toggle>
      <Toggle
        label="Numbered list"
        pressed={state.orderedList}
        disabled={disabled}
        onPress={run((chain) => chain.toggleOrderedList().run())}
      >
        <ListOrderedIcon aria-hidden />
      </Toggle>
      <Toggle
        label="Quote"
        pressed={state.blockquote}
        disabled={disabled}
        onPress={run((chain) => chain.toggleBlockquote().run())}
      >
        <TextQuoteIcon aria-hidden />
      </Toggle>
      <Divider />
      <LinkButton editor={editor} active={state.link} disabled={disabled} />
      <Toggle
        label="Code"
        pressed={state.code}
        disabled={disabled}
        onPress={run((chain) => chain.toggleCode().run())}
      >
        <CodeIcon aria-hidden />
      </Toggle>
    </div>
  );
}
