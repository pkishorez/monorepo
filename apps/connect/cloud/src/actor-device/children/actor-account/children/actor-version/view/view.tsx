import type { ReactNode } from 'react';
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
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  type Standing,
  type VersionRows,
  type VersionShape,
  versionRowsOf,
} from '../logic/shared/index.ts';
import {
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../../../view/shared/index.ts';
import { MomentText, useExact } from './moment.tsx';

const HASH_CLASS =
  'shrink-0 font-mono text-caption text-muted-foreground tabular-nums';

function Hash({ hash }: { readonly hash: string | null }) {
  return hash === null ? null : <span className={HASH_CLASS}>{hash}</span>;
}

function Running({ rows }: { readonly rows: VersionRows }) {
  const { exact, toggle } = useExact();
  const { moment } = rows;
  const body = (
    <>
      <ListText>
        <ListTitle>Version</ListTitle>
        <ListCaption>
          {moment === null ? (
            'Built on this machine'
          ) : (
            <MomentText moment={moment} exact={exact} />
          )}
        </ListCaption>
      </ListText>
      <Hash hash={rows.hash} />
    </>
  );
  return (
    <ListItem className={INSET_ITEM_CLASS}>
      {moment === null ? (
        <div className={rowClass({ lines: 2, press: false })}>{body}</div>
      ) : (
        <button
          type="button"
          aria-pressed={exact}
          title={exact ? 'Show how long ago' : 'Show the exact time'}
          onClick={toggle}
          className={cn(rowClass({ lines: 2 }), 'w-full text-left')}
        >
          {body}
        </button>
      )}
    </ListItem>
  );
}

function Live({ live }: { readonly live: NonNullable<VersionRows['live']> }) {
  const { exact, toggle } = useExact();
  const { moment } = live;
  return (
    <ListItem className={INSET_ITEM_CLASS}>
      <button
        type="button"
        aria-pressed={exact}
        title={exact ? 'Show how long ago' : 'Show the exact time'}
        onClick={toggle}
        disabled={moment === null}
        className={cn(rowClass({ lines: 2 }), 'w-full text-left')}
      >
        <ListText>
          <ListTitle>Live on Connect Cloud</ListTitle>
          <ListCaption>
            {moment === null ? (
              'Deployed at a time it doesn’t say'
            ) : (
              <MomentText moment={moment} exact={exact} />
            )}
          </ListCaption>
        </ListText>
        <Hash hash={live.hash} />
      </button>
    </ListItem>
  );
}

const SAID: Record<
  Standing,
  { readonly title: string; readonly caption: string | null }
> = {
  current: { title: 'Up to date', caption: null },
  available: {
    title: 'Update available',
    caption: 'Reload to open the newest build.',
  },
  reloading: { title: 'Reloading…', caption: null },
  downloading: {
    title: 'Downloading the update…',
    caption: 'You can reload into it once it’s saved.',
  },
  unchecked: {
    title: 'Couldn’t check for updates',
    caption: 'Connect Cloud didn’t answer. Connect tries again in a minute.',
  },
};

const TONE = {
  current: 'ready',
  available: 'busy',
  reloading: 'busy',
  downloading: 'busy',
  unchecked: 'idle',
} as const satisfies Record<Standing, string>;

function Update({
  standing,
  reload,
  onReload,
}: {
  readonly standing: Standing;
  readonly reload: VersionRows['reload'];
  readonly onReload: () => void;
}) {
  const said = SAID[standing];
  return (
    <ListItem className={INSET_ITEM_CLASS}>
      <div
        role="status"
        className={rowClass({
          lines: said.caption === null ? 1 : 2,
          press: false,
        })}
      >
        {standing === 'reloading' ? (
          <span data-list-lead className="grid w-2 place-items-center">
            <Spinner aria-hidden />
          </span>
        ) : (
          <ListDot tone={TONE[standing]} />
        )}
        <ListText>
          <ListTitle>{said.title}</ListTitle>
          {said.caption !== null && <ListCaption>{said.caption}</ListCaption>}
        </ListText>
        {reload !== null && (
          <Button size="sm" disabled={reload === 'busy'} onClick={onReload}>
            Reload
          </Button>
        )}
      </div>
    </ListItem>
  );
}

function Section({ children }: { readonly children: ReactNode }) {
  return (
    <ListSection title="Connect" className="mt-0">
      <List className={INSET_LIST_CLASS} aria-label="This copy of Connect">
        {children}
      </List>
    </ListSection>
  );
}

export function Body(self: ViewPropsOf<typeof VersionShape>) {
  if (self._tag === 'Checking')
    return (
      <Section>
        <ListItem className={INSET_ITEM_CLASS}>
          <div role="status" className={rowClass({ press: false })}>
            <ListText>
              <ListTitle>Checking this build…</ListTitle>
            </ListText>
            <Spinner aria-hidden />
          </div>
        </ListItem>
      </Section>
    );
  const rows = versionRowsOf(self.state);
  return (
    <Section>
      <Running rows={rows} />
      {rows.live !== null && <Live live={rows.live} />}
      <Update
        standing={rows.standing}
        reload={rows.reload}
        onReload={() => self.send({ _tag: 'ReloadChosen' })}
      />
    </Section>
  );
}
