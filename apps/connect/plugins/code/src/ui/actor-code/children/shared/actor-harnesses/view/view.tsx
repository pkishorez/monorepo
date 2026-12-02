import { RefreshCwIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListDot,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { HarnessCard } from '@kestack/connect-plugin-code/api';
import {
  actionOf,
  commandOf,
  hintOf,
  isReading,
  lineOf,
  nameOf,
  toneOfFound,
  type HarnessesShape,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof HarnessesShape>;

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  return (
    <ListSection
      title={props.place}
      end={
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Look again on ${props.place}`}
          disabled={!props.writable || model.checking}
          onClick={() => send({ _tag: 'CheckAsked' })}
        >
          <RefreshCwIcon aria-hidden />
        </Button>
      }
    >
      {isReading(self) ? (
        <div aria-hidden className="flex flex-col gap-3 py-2">
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-4 w-2/5" />
        </div>
      ) : model.cards === null ? (
        <div className="flex items-center gap-2">
          <p
            role="alert"
            className="min-w-0 flex-1 text-body text-pretty text-destructive"
          >
            {model.unlisted}
          </p>
          <Button
            variant="secondary"
            onClick={() => send({ _tag: 'RetryAsked' })}
          >
            Try again
          </Button>
        </div>
      ) : (
        <List aria-label={`Harnesses on ${props.place}`}>
          {model.cards.map((card) => (
            <Card key={card.harness} {...self} card={card} />
          ))}
        </List>
      )}
    </ListSection>
  );
}

function Card({
  card,
  model,
  props,
  send,
}: BodyProps & { readonly card: HarnessCard }) {
  const doing = model.doing[card.harness];
  const test = model.tests[card.harness];
  const problem = model.problems[card.harness];
  const command = commandOf(card.found);
  const hint = hintOf(card.found);
  const action = actionOf(card);
  const busy = doing !== undefined || !props.writable;
  const harness = card.harness;
  return (
    <ListItem>
      <div className={rowClass({ lines: 2, press: false })}>
        <ListDot tone={toneOfFound(card.found, card.enabled)} />
        <ListText>
          <ListTitle>{nameOf(card)}</ListTitle>
          <ListCaption>{lineOf(card)}</ListCaption>
          {command !== null && (
            <span className="flex items-center gap-1 text-caption text-muted-foreground">
              <span className="text-pretty">
                Run{' '}
                <code className="font-mono whitespace-nowrap">{command}</code>{' '}
                on {props.place}, then look again.
              </span>
              <CopyButton
                text={command}
                label={`Copy ${command}`}
                size="icon-sm"
                variant="quiet"
              />
            </span>
          )}
          {hint !== null && (
            <span className="text-caption text-pretty text-muted-foreground">
              {hint}
            </span>
          )}
          {test?._tag === 'Replied' && (
            <span className="text-caption text-pretty">
              Replied: {test.reply}
            </span>
          )}
          {test?._tag === 'Failed' && (
            <span
              role="alert"
              className="text-caption text-pretty text-destructive"
            >
              {test.why}
            </span>
          )}
          {problem !== undefined && (
            <span
              role="alert"
              className="text-caption text-pretty text-destructive"
            >
              {problem}
            </span>
          )}
        </ListText>
        {action === 'enable' && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => send({ _tag: 'EnableAsked', harness })}
          >
            {doing === 'enabling' ? 'Enabling…' : 'Enable'}
          </Button>
        )}
        {action === 'enabled' && (
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => send({ _tag: 'DisableAsked', harness })}
            >
              {doing === 'disabling' ? 'Disabling…' : 'Disable'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => send({ _tag: 'TestAsked', harness })}
            >
              {doing === 'testing' ? 'Testing…' : 'Test'}
            </Button>
          </div>
        )}
      </div>
    </ListItem>
  );
}
