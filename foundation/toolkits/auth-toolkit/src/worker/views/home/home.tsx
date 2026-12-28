import { useRef } from 'react';
import { View } from '@kestack/kabuki/react';
import type { Grant, SignIn } from '../../pages/api/index.ts';
import { HomeLive, noteOf, othersOf } from '../../pages/index.ts';
import { addressOf, ClientMark } from '../shared/frame/client-mark.tsx';
import { Frame } from '../shared/frame/frame.tsx';
import {
  Stale,
  Unready,
  useShown,
  useWaited,
} from '../shared/frame/unready.tsx';
import type { UnreadyProps } from '../shared/frame/unready.tsx';
import { useRoot } from '../shared/root.ts';
import {
  Avatar,
  Button,
  ConfirmDialog,
  Skeleton,
  SkeletonText,
  useKept,
} from '../shared/ui/index.ts';
import { ago, onDay } from '../time.ts';
import { AppPanel } from './app-panel.tsx';
import { NoteDialog } from './note.tsx';
import {
  EmptyRow,
  OpeningRow,
  Parts,
  Row,
  Rows,
  Section,
  SkeletonRows,
} from './rows.tsx';
import { nameOf, SignInIcon, SignInPanel } from './sign-in-panel.tsx';

const HERE = { title: 'This browser' };
const YOURS = {
  title: 'Your apps and browsers',
  lead: 'Everywhere else this account is signed in. Each one can do everything you can.',
};
const THIRD_PARTY = {
  title: 'Third-party apps',
  lead: 'Apps made by others. Each one can do only what you allowed.',
};

function HomePlaceholder() {
  const last = useRoot().last.current;
  return (
    <div className="flex flex-col gap-10">
      <div className="flex items-center gap-4">
        <Skeleton className="size-12 rounded-full" />
        <div className="min-w-0">
          <p className="text-2xl font-semibold tracking-[-0.01em]">
            <SkeletonText>Ada Lovelace</SkeletonText>
          </p>
          <p>
            <SkeletonText>ada.lovelace@example.com</SkeletonText>
          </p>
        </div>
      </div>
      <Section {...HERE} loading>
        <SkeletonRows count={1} />
      </Section>
      <Section {...YOURS} loading>
        <SkeletonRows count={2} />
      </Section>
      {last?.scopes ? (
        <Section {...THIRD_PARTY} loading>
          <SkeletonRows count={1} />
        </Section>
      ) : null}
    </div>
  );
}

export function HomeUnready({ result, retry }: UnreadyProps) {
  return (
    <Unready
      result={result}
      title="Your account"
      retry={retry}
      layout="account"
    >
      <HomePlaceholder />
    </Unready>
  );
}

const Written = ({ note }: { note: string }) => (
  <span className="text-fg">{note}</span>
);

const signInParts = (signIn: SignIn) => [
  ...(signIn.note
    ? [<Written key="note" note={signIn.note} />]
    : signIn.app
      ? [signIn.name]
      : []),
  `Active ${ago(signIn.lastActiveAt)}`,
];

const grantParts = ({ client, connections }: Grant) => {
  const address = addressOf(client);
  const apis = [...new Set(connections.flatMap(({ api }) => api ?? []))];
  return [
    ...(address ? [address] : []),
    ...(apis.length > 0 ? [apis.join(', ')] : []),
    ...(connections.length > 1 ? [`${connections.length} connections`] : []),
  ];
};

export const HomeView = View.make(HomeLive, (self) => {
  const { model, send } = self;
  const read = useShown(self.data.page.value);
  const waited = useWaited(read);
  const retry = () => self.send({ _tag: 'Retried' });
  const data = read._tag === 'Success' ? read.value : undefined;
  const noted = <T extends { id: string; note: string | null }>(each: T): T =>
    Object.hasOwn(model.notes, each.id)
      ? { ...each, note: model.notes[each.id]?.note ?? null }
      : each;
  const shown = <T extends { id: string }>(list: ReadonlyArray<T> = []) =>
    list.filter((each) => !Object.hasOwn(model.removed, each.id));
  const signIns = shown(data?.signIns).map(noted);
  const grants = shown(data?.grants).map((grant) => ({
    ...grant,
    connections: grant.connections.map(noted),
  }));
  const { noting } = model;
  const opener = useRef<HTMLElement>(null);
  const noteTarget = useKept(
    noting?.on === 'sign-ins'
      ? signIns
          .filter(({ id }) => id === noting.id)
          .map((signIn) => ({ about: nameOf(signIn), ...signIn }))[0]
      : grants
          .flatMap(({ client, connections }) =>
            connections.map((each) => ({
              about: each.api ? `${client.name} on ${each.api}` : client.name,
              ...each,
            })),
          )
          .find(({ id }) => id === noting?.id),
  );
  if (read._tag !== 'Success')
    return <HomeUnready result={read} retry={retry} />;

  const { accounts, brand, scopes } = read.value;
  const active = accounts.list.find(({ id }) => id === accounts.active);
  const current = signIns.find((each) => each.current);
  const others = signIns.filter((each) => !each.current);
  const pending = (id: string) => model.pending.includes(id);
  const opened = noting === null ? model.open : null;
  const open = (id: string, row: HTMLElement) => {
    opener.current = row;
    send({ _tag: 'Opened', id });
  };
  const close = () => send({ _tag: 'Closed' });
  const focusOnClose = () => (noting === null ? opener.current : false);

  return (
    <Frame
      data={read.value}
      title="Your account"
      layout="account"
      waited={waited}
      refreshing={read.refreshing}
    >
      <Stale trouble={read.trouble} retrying={read.refreshing} retry={retry} />
      <div className="flex flex-col gap-10">
        {active ? (
          <div className="flex items-center gap-4">
            <Avatar {...active} size="lg" />
            <div className="min-w-0">
              <h1
                title={active.name || active.email}
                className="truncate text-2xl font-semibold tracking-[-0.01em]"
              >
                {active.name || active.email}
              </h1>
              <p title={active.email} className="truncate text-muted-fg">
                {active.email}
              </p>
            </div>
          </div>
        ) : null}

        <Section {...HERE}>
          {current ? (
            <Rows>
              <Row
                icon={<SignInIcon signIn={current} />}
                title={current.name}
                detail={
                  <Parts
                    parts={[
                      <span
                        key="now"
                        className="inline-flex items-center gap-1.5 font-medium text-fg"
                      >
                        <span
                          aria-hidden="true"
                          className="size-2 rounded-full bg-success"
                        />
                        You're using it now
                      </span>,
                      `Signed in ${onDay(current.createdAt)}`,
                    ]}
                  />
                }
                action={
                  <Button
                    tone="ghost"
                    size="sm"
                    busy={pending(current.id) && 'Signing out…'}
                    aria-label="Sign out of this browser"
                    onClick={() =>
                      send({ _tag: 'SignInRevokeChosen', id: current.id })
                    }
                  >
                    Sign out
                  </Button>
                }
              />
            </Rows>
          ) : (
            <EmptyRow>
              This browser's sign-in isn't in the list. Reload the page to check
              it again.
            </EmptyRow>
          )}
        </Section>

        <Section
          {...YOURS}
          count={others.length}
          action={
            others.length > 1 ? (
              <Button
                size="sm"
                aria-label={`Sign out all ${others.length}`}
                onClick={() => send({ _tag: 'ConfirmOpened' })}
              >
                Sign out all
              </Button>
            ) : null
          }
        >
          {others.length === 0 ? (
            <EmptyRow>
              This account is signed in only here. An app or browser you sign in
              to shows up here.
            </EmptyRow>
          ) : (
            <Rows>
              {others.map((signIn) => (
                <OpeningRow
                  key={signIn.id}
                  icon={<SignInIcon signIn={signIn} />}
                  title={nameOf(signIn)}
                  detail={<Parts parts={signInParts(signIn)} />}
                  onOpen={(row) => open(signIn.id, row)}
                />
              ))}
            </Rows>
          )}
        </Section>

        {scopes ? (
          <Section {...THIRD_PARTY} count={grants.length}>
            {grants.length === 0 ? (
              <EmptyRow>
                No third-party app has access. When you allow one to use your{' '}
                {brand.name} account, it shows up here.
              </EmptyRow>
            ) : (
              <Rows>
                {grants.map((grant) => (
                  <OpeningRow
                    key={grant.id}
                    icon={<ClientMark client={grant.client} size="sm" />}
                    title={grant.client.name}
                    detail={<Parts parts={grantParts(grant)} />}
                    onOpen={(row) => open(grant.id, row)}
                  />
                ))}
              </Rows>
            )}
          </Section>
        ) : null}
      </div>

      <SignInPanel
        signIn={others.find(({ id }) => id === opened)}
        pending={model.open !== null && pending(model.open)}
        focusOnClose={focusOnClose}
        onClose={close}
        onNote={(id) => send({ _tag: 'NoteAsked', on: 'sign-ins', id })}
        onSignOut={(id) => send({ _tag: 'SignInRevokeChosen', id })}
      />
      <AppPanel
        grant={grants.find(({ id }) => id === opened)}
        brand={brand.name}
        pending={model.open !== null && pending(model.open)}
        focusOnClose={focusOnClose}
        onClose={close}
        onNote={(id) => send({ _tag: 'NoteAsked', on: 'grants', id })}
        onRemove={(id) => send({ _tag: 'GrantRevokeChosen', id })}
      />
      {noteTarget ? (
        <NoteDialog
          key={noteTarget.id}
          open={noting !== null}
          about={noteTarget.about}
          note={noteTarget.note}
          saving={pending(noteOf(noteTarget.id))}
          onClose={() => send({ _tag: 'NoteClosed' })}
          onSave={(note) => send({ _tag: 'NoteChosen', note })}
        />
      ) : null}

      <ConfirmDialog
        open={model.confirming}
        onOpenChange={(next) =>
          send(next ? { _tag: 'ConfirmOpened' } : { _tag: 'ConfirmClosed' })
        }
        title="Sign out everywhere else?"
        description={`${others.length === 1 ? 'The other app or browser' : `The other ${others.length} apps and browsers`} signed in to ${active?.email ?? 'this account'} will need to sign in again. This browser stays signed in${scopes && grants.length > 0 ? ', and third-party apps keep their access' : ''}.`}
      >
        <Button
          tone="ghost"
          disabled={pending(othersOf(accounts.active))}
          onClick={() => send({ _tag: 'ConfirmClosed' })}
        >
          Keep them
        </Button>
        <Button
          tone="primary"
          busy={pending(othersOf(accounts.active)) && 'Signing out…'}
          onClick={() => send({ _tag: 'OthersRevokeConfirmed' })}
        >
          Sign out {others.length === 1 ? '1 other' : `${others.length} others`}
        </Button>
      </ConfirmDialog>
    </Frame>
  );
});
