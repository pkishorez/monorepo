import type { ReactNode } from 'react';
import { CheckIcon, MonitorIcon, MonitorSmartphoneIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListGlyph,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { BuildReport } from '@kestack/web-platform/ui/blocks/build-report';
import {
  TitleDrawer,
  TitleDrawerFact,
  TitleDrawerLoading,
  TitleDrawerUpdate,
} from '@kestack/web-platform/ui/blocks/title-drawer';
import type { AppRelease } from '../device/index.ts';
import { shownComputers } from './computers.ts';
import type { AppComputers, Computer } from './computers.ts';

/** What an App says of itself, from its own `package.json`. */
export interface AboutApp {
  readonly name: string;
  readonly description: string;
}

const isHere = ({ reachable }: Computer) => reachable;

const status = (computers: AppComputers) => {
  const { all, chosen } = computers;
  if (all.length === 0)
    return { tone: 'idle', line: 'On no Computer yet' } as const;
  const shown = shownComputers(computers);
  const [only] = shown;
  const name =
    only !== undefined && (chosen !== null || all.length === 1)
      ? only.name
      : 'All Computers';
  const here = shown.filter(isHere).length;
  if (here === shown.length) return { tone: 'ready', line: name } as const;
  return here === 0
    ? ({ tone: 'idle', line: `${name} · Away` } as const)
    : ({
        tone: 'ready',
        line: `${name} · ${shown.length - here} away`,
      } as const);
};

type AppUpdate = NonNullable<AppRelease['update']>;

const names = new Intl.ListFormat('en');

const restartLine = ({ restarts }: AppUpdate) =>
  restarts.length === 0
    ? 'Nothing restarts.'
    : `${names.format(restarts)} will restart.`;

const updateStatus = ({ isUpdating }: AppUpdate) =>
  isUpdating
    ? ({ tone: 'busy', line: 'Updating…' } as const)
    : ({ tone: 'waiting', line: 'Update available' } as const);

type LocalBuild = NonNullable<AppRelease['local']>;

const titleStatus = (
  computers: AppComputers,
  { update, local }: AppRelease,
) => {
  if (local === undefined)
    return update === null ? status(computers) : updateStatus(update);
  if (local.building !== null)
    return { tone: 'busy', line: 'Building…' } as const;
  if (local.problem !== null)
    return { tone: 'failed', line: 'Build failed' } as const;
  if (local.away !== null)
    return { tone: 'idle', line: `Local · ${local.computer} · Away` } as const;
  if (local.crash !== null) return { tone: 'failed', line: 'Crashed' } as const;
  return { tone: 'ready', line: `Local · ${local.computer}` } as const;
};

/**
 * An App's title, first in its header, with the Computers it shows under it.
 *
 * It opens a drawer to change those, to read about the App, and to check
 * for updates.
 * While an update waits the title says so, and the drawer opens on it.
 * A Local App has the name it was added with, and its build there, with
 * Reload, in place of its Computers.
 */
export function AppTitle({
  about,
  computers,
  release,
  open,
  onOpenChange,
  onChoose,
  onCheck,
  onUpdate,
  onStop,
}: {
  readonly about: AboutApp;
  /** What `Computers.read()` gives: `null` until Connect answers. */
  readonly computers: AppComputers | null;
  /** What `Updates.read()` gives. */
  readonly release: AppRelease;
  readonly open: boolean;
  /** Called too when a Computer is picked, just before `onChoose`. */
  readonly onOpenChange: (open: boolean) => void;
  /** The Computer picked, or `null` for all. */
  readonly onChoose: (computerId: string | null) => void;
  /** Check for updates was pressed: run `Updates.check`. */
  readonly onCheck: () => void;
  /** Update, or Reload of a Local App, was pressed: run `Updates.start`. */
  readonly onUpdate: () => void;
  /** Stop was pressed while a Local App builds: run `Updates.stop`, or leave it out for no button. */
  readonly onStop?: () => void;
}) {
  if (computers === null)
    return <TitleDrawerLoading title={about.name} line="Connecting…" />;
  const { all, chosen } = computers;
  const pick = (computerId: string | null) => {
    onOpenChange(false);
    if (computerId !== chosen) onChoose(computerId);
  };
  const { update, local } = release;
  return (
    <TitleDrawer
      title={local?.name ?? about.name}
      {...titleStatus(computers, release)}
      opensOn={
        local !== undefined ? 'Build' : update === null ? 'Computers' : 'About'
      }
      open={open}
      onOpenChange={onOpenChange}
      sections={[
        local === undefined
          ? {
              name: 'Computers',
              content: (
                <Choices
                  name={about.name}
                  computers={computers}
                  onPick={pick}
                />
              ),
            }
          : {
              name: 'Build',
              content: (
                <BuildReport
                  building={local.building}
                  problem={local.problem}
                  crash={local.crash}
                  history={local.history}
                  isBuilt
                  away={local.away}
                  onReload={onUpdate}
                  onStop={onStop}
                />
              ),
            },
        {
          name: 'About',
          content: (
            <>
              <p className="pt-2 pb-3 text-body text-pretty text-muted-foreground">
                {about.description}.
              </p>
              <List aria-label={`About ${about.name}`}>
                {local === undefined ? (
                  (update !== null || release.check !== undefined) && (
                    <TitleDrawerUpdate
                      releasedAt={release.releasedAt}
                      update={
                        update && { ...update, line: restartLine(update) }
                      }
                      check={
                        release.check ?? { isChecking: false, problem: null }
                      }
                      onCheck={onCheck}
                      onUpdate={onUpdate}
                    />
                  )
                ) : (
                  <LocalFacts local={local} />
                )}
                <TitleDrawerFact name="Runs on">
                  {all.length === 0
                    ? 'No Computer yet'
                    : names.format(all.map(({ name }) => name))}
                </TitleDrawerFact>
              </List>
            </>
          ),
        },
      ]}
    />
  );
}

function LocalFacts({
  local: { folder, buildsWith },
}: {
  readonly local: LocalBuild;
}) {
  return (
    <>
      <TitleDrawerFact name="Folder">{folder}</TitleDrawerFact>
      {buildsWith !== null && (
        <TitleDrawerFact name="Builds with">{buildsWith}</TitleDrawerFact>
      )}
    </>
  );
}

function Choices({
  name,
  computers: { all, chosen },
  onPick,
}: {
  readonly name: string;
  readonly computers: AppComputers;
  readonly onPick: (computerId: string | null) => void;
}) {
  if (all.length === 0)
    return (
      <p className="py-3 text-body text-pretty text-muted-foreground">
        Add {name} to a Computer in the Computers tab.
      </p>
    );
  return (
    <List aria-label="Computers" navigable>
      <Choice
        icon={<MonitorSmartphoneIcon aria-hidden />}
        name="All Computers"
        line="Everything in one list"
        isChosen={chosen === null}
        onPick={() => onPick(null)}
      />
      {all.map((computer) => (
        <Choice
          key={computer.computerId}
          icon={<MonitorIcon aria-hidden />}
          name={computer.name}
          line={
            isHere(computer)
              ? 'Online'
              : 'Can’t be reached. Shows what this device remembers.'
          }
          isChosen={chosen === computer.computerId}
          onPick={() => onPick(computer.computerId)}
        />
      ))}
    </List>
  );
}

function Choice({
  icon,
  name,
  line,
  isChosen,
  onPick,
}: {
  readonly icon: ReactNode;
  readonly name: string;
  readonly line: string;
  readonly isChosen: boolean;
  readonly onPick: () => void;
}) {
  return (
    <ListItem divider="glyph">
      <button
        {...ROW_DATA}
        type="button"
        className={rowClass({ lines: 2 })}
        aria-pressed={isChosen}
        onClick={onPick}
      >
        <ListGlyph>{icon}</ListGlyph>
        <ListText>
          <ListTitle>{name}</ListTitle>
          <ListCaption>{line}</ListCaption>
        </ListText>
        {isChosen && <CheckIcon aria-hidden className="size-5" />}
      </button>
    </ListItem>
  );
}
