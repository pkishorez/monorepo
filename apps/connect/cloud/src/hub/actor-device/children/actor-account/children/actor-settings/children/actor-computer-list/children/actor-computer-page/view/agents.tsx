import {
  CircleCheckIcon,
  CircleDashedIcon,
  DownloadIcon,
  KeyRoundIcon,
} from 'lucide-react';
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
import { Switch } from '@kestack/web-platform/ui/components/switch';
import type { Provider } from '@kestack/connect-protocol/agent';
import type { AgentRow } from '../logic/shared/index.ts';
import {
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../../../../../../../view/shared/index.ts';
import { CommandLine } from './command-line.tsx';

function StandingIcon({ row }: { readonly row: AgentRow }) {
  switch (row.standing) {
    case 'ready':
      return <CircleCheckIcon aria-hidden className="size-5 text-foreground" />;
    case 'signedOut':
    case 'unsure':
      return (
        <KeyRoundIcon aria-hidden className="size-5 text-muted-foreground" />
      );
    case 'missing':
      return (
        <CircleDashedIcon
          aria-hidden
          className="size-5 text-muted-foreground"
        />
      );
  }
}

function Hint({
  row,
  name,
}: {
  readonly row: AgentRow;
  readonly name: string;
}) {
  if (row.standing === 'signedOut')
    return (
      <div className="flex flex-col gap-1.5 px-(--gutter) pb-3">
        <p className="text-caption text-pretty text-muted-foreground">
          Run <code className="font-mono">{row.signIn}</code> on {name}, then
          come back.
        </p>
        <CommandLine command={row.signIn} label={`Copy ${row.signIn}`} />
      </div>
    );
  if (row.standing === 'missing')
    return (
      <div className="flex flex-col gap-1.5 px-(--gutter) pb-3">
        <p className="flex items-center gap-1.5 text-caption text-pretty text-muted-foreground">
          <DownloadIcon aria-hidden className="size-3.5 shrink-0" />
          To use it, install it on {name}:
        </p>
        <CommandLine
          command={row.install}
          label={`Copy the install command for ${row.title}`}
        />
      </div>
    );
  return null;
}

export function Agents({
  name,
  agents,
  onTurn,
  onCheck,
}: {
  readonly name: string;
  readonly agents: ReadonlyArray<AgentRow>;
  readonly onTurn: (provider: Provider, on: boolean) => void;
  readonly onCheck: () => void;
}) {
  return (
    <ListSection
      title="Agents"
      className="mt-0"
      end={
        <Button variant="quiet" size="sm" onClick={onCheck}>
          Check again
        </Button>
      }
    >
      <List className={INSET_LIST_CLASS} aria-label={`AI agents on ${name}`}>
        {agents.map((row) => (
          <ListItem
            key={row.provider}
            divider="glyph"
            className={INSET_ITEM_CLASS}
          >
            <label className={rowClass({ lines: 2, press: false })}>
              <span data-list-lead className="flex w-9 justify-center">
                <StandingIcon row={row} />
              </span>
              <ListText>
                <ListTitle>{row.title}</ListTitle>
                <ListCaption>
                  {row.busy
                    ? row.on
                      ? 'Turning on…'
                      : 'Turning off…'
                    : row.caption}
                </ListCaption>
              </ListText>
              <Switch
                checked={row.on}
                disabled={row.busy || row.standing === 'missing'}
                aria-label={`${row.title} on ${name}`}
                onCheckedChange={(on: boolean) => onTurn(row.provider, on)}
              />
            </label>
            <Hint row={row} name={name} />
          </ListItem>
        ))}
      </List>
    </ListSection>
  );
}
