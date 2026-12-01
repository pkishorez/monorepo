import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Field,
  FieldDescription,
  FieldLabel,
  Label,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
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
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import {
  basesOf,
  branchRowsOf,
  gitOf,
  pickedBranchOf,
  type ProjectShape,
  switchBlockOf,
  titlesOf,
  WHERE_KINDS,
  type WhereKind,
} from '../../logic/shared/index.ts';

type Self = ViewPropsOf<typeof ProjectShape>;

const KIND_NAMES: Readonly<Record<WhereKind, string>> = {
  here: 'Here',
  branch: 'Branch',
  new: 'New branch',
};

function Used({ titles }: { readonly titles: ReadonlyArray<string> }) {
  return titles.length === 0 ? null : (
    <span className="text-caption text-pretty text-muted-foreground">
      Used by {titles.join(', ')}
    </span>
  );
}

function Here(self: Self) {
  const git = gitOf(self);
  if (git === null) return null;
  return (
    <div className="flex flex-col gap-1">
      <p className="text-body text-pretty">
        Runs in the main folder
        {git.current === null ? ', on no branch' : `, on ${git.current}`}, as it
        is now.
      </p>
      <Used titles={titlesOf(self, [...git.running, ...git.idle])} />
    </div>
  );
}

function SwitchCaption({
  block,
  idle,
  branch,
}: {
  readonly block: string | null;
  readonly idle: number;
  readonly branch: string;
}) {
  const words =
    block ??
    (idle > 0
      ? `${idle === 1 ? 'An idle Session' : `${idle} idle Sessions`} there will see ${branch}; you’re asked first.`
      : `The main folder moves to ${branch}.`);
  return (
    <span
      className={
        block === null
          ? 'text-caption text-pretty text-muted-foreground'
          : 'text-caption text-pretty text-failed-foreground'
      }
    >
      {words}
    </span>
  );
}

function Existing(self: Self) {
  const { model, send } = self;
  const git = gitOf(self);
  const picked = pickedBranchOf(self);
  if (git === null) return null;
  const block = switchBlockOf(git);
  const rows = branchRowsOf(self);
  const asks =
    picked !== null && picked.worktree === null && picked.name !== git.current;
  return (
    <div className="flex flex-col gap-5">
      {rows.length === 0 ? (
        <p className="text-body text-muted-foreground">
          This Project has no branches yet.
        </p>
      ) : (
        <RadioGroup
          aria-label="Branch"
          value={model.where.branch}
          onValueChange={(branch) => {
            if (branch !== null) send({ _tag: 'BranchPicked', branch });
          }}
        >
          {rows.map((row) => (
            <Label key={row.name}>
              <Radio value={row.name} />
              <span className="flex min-w-0 flex-col">
                <span className="wrap-anywhere">{row.name}</span>
                <span className="text-caption text-pretty text-muted-foreground">
                  {row.caption}
                </span>
                <Used titles={row.used} />
              </span>
            </Label>
          ))}
        </RadioGroup>
      )}
      {asks && (
        <RadioGroup
          aria-label={`How to run on ${picked.name}`}
          value={model.where.switching ? 'switch' : 'worktree'}
          onValueChange={(how) => {
            if (how !== null)
              send({ _tag: 'SwitchPicked', switching: how === 'switch' });
          }}
        >
          <Label>
            <Radio value="worktree" />
            <span className="flex min-w-0 flex-col">
              <span>Open in a new worktree</span>
              <span className="text-caption text-pretty text-muted-foreground">
                Recommended: the main folder stays as it is.
              </span>
            </span>
          </Label>
          <Label>
            <Radio value="switch" disabled={block !== null} />
            <span className="flex min-w-0 flex-col">
              <span>Switch the main folder</span>
              <SwitchCaption
                block={block}
                idle={git.idle.length}
                branch={picked.name}
              />
            </span>
          </Label>
        </RadioGroup>
      )}
    </div>
  );
}

function NewBranch(self: Self) {
  const { model, send } = self;
  const git = gitOf(self);
  if (git === null) return null;
  const block = switchBlockOf(git);
  const bases = basesOf(self);
  const base = model.where.base ?? git.current;
  const name = model.where.name.trim() || 'the new branch';
  return (
    <div className="flex flex-col gap-5">
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input
          value={model.where.name}
          placeholder="Named from the title"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          onChange={(event) =>
            send({ _tag: 'NameTyped', name: event.currentTarget.value })
          }
        />
        <FieldDescription>
          Left empty, it’s named from the Session’s title.
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel>From</FieldLabel>
        <Select
          items={bases.map((each) => ({ value: each, label: each }))}
          value={base}
          placeholder="Pick a branch"
          onValueChange={(picked) => {
            if (typeof picked === 'string')
              send({ _tag: 'BasePicked', base: picked });
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {bases.map((each) => (
              <SelectItem key={each} value={each}>
                {each}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Label>
        <span className="flex min-w-0 flex-1 flex-col">
          <span>In a new worktree</span>
          {model.where.worktree ? (
            <span className="text-caption text-pretty text-muted-foreground">
              The main folder stays as it is.
            </span>
          ) : (
            <SwitchCaption block={block} idle={git.idle.length} branch={name} />
          )}
        </span>
        <Switch
          checked={model.where.worktree}
          disabled={model.where.worktree && block !== null}
          onCheckedChange={(worktree) =>
            send({ _tag: 'WorktreePicked', worktree })
          }
        />
      </Label>
      {model.where.worktree && block !== null && (
        <span className="text-caption text-pretty text-muted-foreground">
          Switching the main folder isn’t possible now. {block}
        </span>
      )}
    </div>
  );
}

function Reading() {
  return (
    <div aria-hidden className="flex flex-col gap-3 py-2">
      <Skeleton className="h-4 w-3/5" />
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-4 w-2/5" />
    </div>
  );
}

export function WherePicker(self: Self) {
  const { model, send } = self;
  const git = gitOf(self);
  return (
    <Drawer
      open={model.whereOpen}
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'WhereClosed' });
      }}
    >
      <DrawerContent>
        <DrawerTitle>Where it runs</DrawerTitle>
        <div className="flex flex-col gap-5 pt-4">
          {model.unread !== null && (
            <div className="flex items-center gap-2">
              <p
                role="alert"
                className="min-w-0 flex-1 text-caption text-pretty text-failed-foreground"
              >
                {model.unread}
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => send({ _tag: 'RetryAsked' })}
              >
                Try again
              </Button>
            </div>
          )}
          {git === null ? (
            model.reading && <Reading />
          ) : (
            <>
              <SegmentedControl<WhereKind>
                aria-label="Where"
                value={model.where.kind}
                onValueChange={(kind) => {
                  if (kind !== null) send({ _tag: 'WhereKindPicked', kind });
                }}
              >
                {WHERE_KINDS.map((kind) => (
                  <SegmentedControlItem key={kind} value={kind}>
                    {KIND_NAMES[kind]}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
              {model.where.kind === 'here' && <Here {...self} />}
              {model.where.kind === 'branch' && <Existing {...self} />}
              {model.where.kind === 'new' && <NewBranch {...self} />}
            </>
          )}
        </div>
        <DrawerActions>
          <DrawerClose render={<Button />}>Done</DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}
