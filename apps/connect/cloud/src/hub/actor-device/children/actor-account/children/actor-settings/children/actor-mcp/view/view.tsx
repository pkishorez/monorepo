import { useState } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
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
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  claudeCommandOf,
  DEFAULT_NAME,
  type McpShape,
  tokenRowsOf,
} from '../logic/shared/index.ts';
import {
  ConfirmSheet,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
  useOpened,
} from '../../../../../view/shared/index.ts';
import { Copyable } from './copyable.tsx';

type Self = ViewPropsOf<typeof McpShape>;
type Listed = Extract<Self, { _tag: 'Listed' }>;

const TOKEN = '<token>';

function Address({ url }: { readonly url: string | null }) {
  return (
    <ListSection title="Address" className="mt-0">
      {url !== null && <Copyable text={url} label="Copy the MCP address" />}
      <p className="pt-2 text-caption text-pretty text-muted-foreground">
        One MCP for every app on your list. A client signs in with a token.
      </p>
    </ListSection>
  );
}

function Shown({ self }: { readonly self: Listed }) {
  const { shown } = self.state;
  if (shown === null) return null;
  return (
    <section
      aria-label="The token you just made"
      className="flex animate-arrive flex-col gap-3 rounded-xl bg-muted/60 p-3 motion-reduce:animate-none"
    >
      <p className="text-label text-pretty">
        Copy {shown.name}’s token now. It isn’t shown again.
      </p>
      <Copyable text={shown.token} label="Copy the token" />
      {self.model.url !== null && (
        <>
          <p className="text-caption text-muted-foreground">
            Use with Claude Code:
          </p>
          <Copyable
            text={claudeCommandOf(self.model.url, shown.token)}
            label="Copy the command"
          />
        </>
      )}
      <Button
        variant="secondary"
        className="self-end"
        onClick={() => self.send({ _tag: 'TokenPutAway' })}
      >
        Done
      </Button>
    </section>
  );
}

function Create({ self }: { readonly self: Listed }) {
  const [name, setName] = useState(DEFAULT_NAME);
  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        self.send({ _tag: 'CreateChosen', name });
      }}
    >
      <Field className="min-w-0 flex-1">
        <FieldLabel>Token name</FieldLabel>
        <Input
          value={name}
          maxLength={64}
          autoComplete="off"
          onValueChange={(value: string) => setName(value)}
        />
      </Field>
      <Button type="submit" disabled={self.state.creating}>
        {self.state.creating ? 'Creating…' : 'Create'}
      </Button>
    </form>
  );
}

function TokenRow({
  token,
  onRevoke,
}: {
  readonly token: ReturnType<typeof tokenRowsOf>[number];
  readonly onRevoke: () => void;
}) {
  const revoking = useOpened();
  return (
    <ListItem className={INSET_ITEM_CLASS}>
      <div className={rowClass({ lines: 2, press: false })}>
        <ListText>
          <ListTitle>{token.name}</ListTitle>
          <ListCaption>
            {token.revoking ? (
              'Revoking…'
            ) : (
              <>
                Made <Freshness at={token.createdAt} />
              </>
            )}
          </ListCaption>
        </ListText>
        <Button
          variant="secondary"
          size="sm"
          disabled={token.revoking}
          onClick={() => revoking.onOpenChange(true)}
        >
          Revoke
        </Button>
      </div>
      <ConfirmSheet
        opened={revoking}
        title={`Revoke ${token.name}?`}
        description="Any client signed in with it stops reaching your apps."
        action="Revoke"
        onConfirm={onRevoke}
      />
    </ListItem>
  );
}

function Tokens({ self }: { readonly self: Listed }) {
  const rows = tokenRowsOf(self.state);
  return (
    <ListSection title="Tokens" className="mt-0">
      <div className="flex flex-col gap-3">
        <Shown self={self} />
        {rows.length > 0 && (
          <List className={INSET_LIST_CLASS} aria-label="MCP Tokens">
            {rows.map((token) => (
              <TokenRow
                key={token.id}
                token={token}
                onRevoke={() =>
                  self.send({ _tag: 'RevokeChosen', id: token.id })
                }
              />
            ))}
          </List>
        )}
        {self.state.failed !== null && (
          <p role="alert" className="text-caption text-failed-foreground">
            {self.state.failed}
          </p>
        )}
        <Create self={self} />
        {self.model.url !== null && self.state.shown === null && (
          <div className="flex flex-col gap-2 pt-2">
            <p className="text-caption text-muted-foreground">
              Use with Claude Code, putting your token in place of {TOKEN}:
            </p>
            <Copyable
              text={claudeCommandOf(self.model.url, TOKEN)}
              label="Copy the command"
            />
          </div>
        )}
      </div>
    </ListSection>
  );
}

export function Body(self: Self) {
  return (
    <div className="flex flex-col gap-6 pb-6">
      <Address url={self.model.url} />
      {self._tag === 'Loading' && (
        <p
          role="status"
          className="flex items-center gap-2 text-caption text-muted-foreground"
        >
          <Spinner aria-hidden />
          Finding your tokens…
        </p>
      )}
      {self._tag === 'Unreachable' && (
        <div role="status" className="flex flex-col items-start gap-2">
          <p className="text-body text-pretty text-muted-foreground">
            {self.state.reason}
          </p>
          <Button
            variant="secondary"
            onClick={() => self.send({ _tag: 'RetryChosen' })}
          >
            Try again
          </Button>
        </div>
      )}
      {self._tag === 'Listed' && <Tokens self={self} />}
    </div>
  );
}
