import { ChevronRightIcon, FolderIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from '../../components/command/index.ts';
import { Skeleton } from '../../components/skeleton/index.ts';
import { cn } from '../../foundations/index.ts';
import { crumbs, shortCrumbs } from './crumbs.ts';
import {
  BESIDE_CLASS,
  CRUMB_CLASS,
  CRUMBS_CLASS,
  END_CLASS,
  GAP_CLASS,
  HERE_CLASS,
  LOADING_CLASS,
  PICKER_CLASS,
  PROBLEM_CLASS,
  ROOM_CLASS,
  SAID_CLASS,
  STEP_CLASS,
  TALL_CLASS,
  TEXT_CLASS,
  TILE_CLASS,
  TILE_OFF_CLASS,
  UNDER_CLASS,
} from './styles.ts';

/** One folder in the list. */
export type FolderPickerRow = {
  readonly name: string;
  /** Its whole path. */
  readonly path: string;
  /** One short line about it. */
  readonly caption: string | null;
  readonly icon?: ReactNode;
};

/** The folders shown: those to pick, those that can't be yet, and the rest, to go into. */
export type FolderPickerRows = {
  readonly picks: ReadonlyArray<
    FolderPickerRow & {
      /** What a press does, at its end: "Add". */
      readonly end: ReactNode;
      /** Its name read aloud, when that is more than its name and caption. */
      readonly label?: string;
      /** Whether it can't be picked; its caption says why. */
      readonly isOff?: boolean;
    }
  >;
  readonly folders: ReadonlyArray<FolderPickerRow>;
};

export type FolderPickerProps = {
  /** What the top folder is called: the name of the computer. */
  readonly top: string;
  /** The folder shown, `null` until it is known. */
  readonly path: string | null;
  readonly home: string | null;
  /** The name over the folders to pick: "Apps here". */
  readonly picksName: string;
  /** What is in the folder; `null` while it loads, or why it can't be read. */
  readonly rows: FolderPickerRows | { readonly problem: string } | null;
  /** Why the last pick did not work. */
  readonly problem?: string | null;
  readonly onEnter: (path: string) => void;
  readonly onPick: (path: string) => void;
};

const said = ({ name, caption }: Pick<FolderPickerRow, 'name' | 'caption'>) =>
  caption === null ? name : `${name}, ${caption}`;

/**
 * Finds a folder on a computer, from its home folder down, with those to
 * pick first.
 *
 * It has a field, so put it in a `Dialog` with `phone="top"`. Backspace in
 * the empty field goes up a folder.
 */
export function FolderPicker({
  top,
  path,
  home,
  picksName,
  rows,
  problem = null,
  onEnter,
  onPick,
}: FolderPickerProps) {
  const all = crumbs({ top, path, home });
  const up = all.at(-2);
  const shown = shortCrumbs(all);
  const picks = rows !== null && 'picks' in rows ? rows.picks : [];
  return (
    <div className={PICKER_CLASS}>
      <nav aria-label="Folder" className={CRUMBS_CLASS}>
        {shown.map(({ label, path, isGap }, at) => (
          <span key={path} className={isGap ? GAP_CLASS : STEP_CLASS}>
            {at > 0 && <span aria-hidden>/</span>}
            {at === shown.length - 1 ? (
              <span aria-current="page" className={HERE_CLASS}>
                {label}
              </span>
            ) : (
              <button
                type="button"
                className={CRUMB_CLASS}
                aria-label={label}
                onClick={() => onEnter(path)}
              >
                {isGap ? '…' : label}
              </button>
            )}
          </span>
        ))}
      </nav>
      <Command
        key={path}
        onAction={(chosen) =>
          picks.some((one) => one.path === chosen)
            ? onPick(chosen)
            : onEnter(chosen)
        }
      >
        <CommandInput
          aria-label="Filter folders"
          placeholder="Filter folders"
          autoFocus={!matchMedia('(pointer: coarse)').matches}
          onKeyDown={(event) => {
            if (event.key !== 'Backspace' || event.currentTarget.value !== '')
              return;
            if (up !== undefined) onEnter(up.path);
          }}
        />
        <Rows rows={rows} picksName={picksName} />
      </Command>
      {problem !== null && (
        <p role="alert" className={PROBLEM_CLASS}>
          {problem}
        </p>
      )}
    </div>
  );
}

function Rows({
  rows,
  picksName,
}: Pick<FolderPickerProps, 'rows' | 'picksName'>) {
  if (rows === null)
    return (
      <div aria-busy className={cn(ROOM_CLASS, LOADING_CLASS)}>
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-5 w-40" />
        ))}
      </div>
    );
  if ('problem' in rows) return <Said>{rows.problem}</Said>;
  const { picks, folders } = rows;
  if (picks.length === 0 && folders.length === 0)
    return <Said>No folders here.</Said>;
  return (
    <>
      <CommandEmpty>No folder here has that name.</CommandEmpty>
      <CommandList className={cn(ROOM_CLASS, 'max-h-none')}>
        {picks.length > 0 && (
          <CommandGroup className="pb-2">
            <CommandGroupLabel>{picksName}</CommandGroupLabel>
            {picks.map(
              ({ name, path, caption, icon, end, label, isOff = false }) => (
                <CommandItem
                  key={path}
                  value={path}
                  label={name}
                  aria-label={label ?? said({ name, caption })}
                  disabled={isOff}
                  className={TALL_CLASS}
                >
                  <span
                    aria-hidden
                    className={cn(TILE_CLASS, isOff && TILE_OFF_CLASS)}
                  >
                    {icon ?? <FolderIcon />}
                  </span>
                  <span className={TEXT_CLASS}>
                    <span className="truncate">{name}</span>
                    {caption !== null && (
                      <span className={UNDER_CLASS}>{caption}</span>
                    )}
                  </span>
                  {!isOff && <span className={END_CLASS}>{end}</span>}
                </CommandItem>
              ),
            )}
          </CommandGroup>
        )}
        {folders.length > 0 && (
          <CommandGroup>
            <CommandGroupLabel>Folders</CommandGroupLabel>
            {folders.map(({ name, path, caption, icon }) => (
              <CommandItem
                key={path}
                value={path}
                label={name}
                aria-label={said({ name, caption })}
              >
                <span aria-hidden className="text-muted-foreground">
                  {icon ?? <FolderIcon />}
                </span>
                <span className="min-w-0 flex-1 truncate">{name}</span>
                {caption !== null && (
                  <span className={BESIDE_CLASS}>{caption}</span>
                )}
                <ChevronRightIcon
                  aria-hidden
                  className="text-muted-foreground"
                />
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </>
  );
}

function Said({ children }: { readonly children: ReactNode }) {
  return <p className={cn(ROOM_CLASS, SAID_CLASS)}>{children}</p>;
}
