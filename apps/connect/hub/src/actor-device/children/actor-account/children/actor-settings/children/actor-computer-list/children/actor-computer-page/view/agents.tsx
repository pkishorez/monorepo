import {
  CircleCheckIcon,
  CircleDashedIcon,
  DownloadIcon,
  ExternalLinkIcon,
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
import type { Provider } from '@kestack/connect-plugin-contract/shared';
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

function Hint({ row }: { readonly row: AgentRow }) {
  const { hint } = row;
  if (hint === null) return null;
  return (
    <div className="flex flex-col items-start gap-1.5 pr-(--gutter) pb-3 pl-[calc(var(--gutter)+48px)]">
      <p className="flex items-center gap-1.5 text-caption text-pretty text-muted-foreground">
        {row.standing === 'missing' && (
          <DownloadIcon aria-hidden className="size-3.5 shrink-0" />
        )}
        {hint.text}
      </p>
      {hint.command !== null && (
        <div className="self-stretch">
          <CommandLine command={hint.command} label={`Copy ${hint.command}`} />
        </div>
      )}
      {hint.link !== null && (
        <Button
          variant="secondary"
          size="sm"
          render={<a href={hint.link.url} target="_blank" rel="noreferrer" />}
        >
          {hint.link.label}
          <ExternalLinkIcon aria-hidden />
        </Button>
      )}
    </div>
  );
}

export function Agents({
  name,
  agents,
  checking,
  onTurn,
  onCheck,
}: {
  readonly name: string;
  readonly agents: ReadonlyArray<AgentRow>;
  readonly checking: boolean;
  readonly onTurn: (provider: Provider, on: boolean) => void;
  readonly onCheck: () => void;
}) {
  return (
    <ListSection
      title="Agents"
      className="mt-0"
      end={
        <Button
          variant="quiet"
          size="sm"
          disabled={checking}
          aria-live="polite"
          onClick={onCheck}
        >
          {checking ? 'Checking…' : 'Check again'}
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
            <Hint row={row} />
          </ListItem>
        ))}
      </List>
    </ListSection>
  );
}
