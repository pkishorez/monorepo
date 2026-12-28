import { TriangleAlert } from 'lucide-react';
import { View } from '@kestack/kabuki/react';
import { approving } from './approving.ts';
import {
  allowsNothing,
  ConsentLive,
  signInToContinue,
} from '../../pages/index.ts';
import { addressOf, ClientMark } from '../shared/frame/client-mark.tsx';
import {
  Button,
  LinkButton,
  NoteField,
  noteIn,
  Notice,
  Skeleton,
} from '../shared/ui/index.ts';
import { AccountPicker, PickerPlaceholder } from './account-picker.tsx';
import { Permissions } from './permissions.tsx';
import {
  TaskHeading,
  TaskHeadingPlaceholder,
} from '../shared/frame/heading.tsx';
import { Frame } from '../shared/frame/frame.tsx';
import { useRoot } from '../shared/root.ts';
import {
  Stale,
  Unready,
  useOnline,
  useShown,
  useWaited,
} from '../shared/frame/unready.tsx';
import type { UnreadyProps } from '../shared/frame/unready.tsx';

function ConsentPlaceholder() {
  const last = useRoot().last.current;
  return (
    <div className="flex flex-col">
      <TaskHeadingPlaceholder
        title={`An app wants to use your ${last?.brand.name ?? ''} account`}
        lead="From app.example.com"
      />
      <div className="mt-8 flex flex-col gap-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-6 w-2/3" />
      </div>
      <div className="mt-6 flex flex-col gap-3">
        <PickerPlaceholder count={last?.accounts.list.length ?? 1} />
        <div className="mt-3 flex flex-col gap-2">
          <Skeleton className="h-11 rounded-lg" />
          <Skeleton className="h-11 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function ConsentUnready({ result, retry }: UnreadyProps) {
  return (
    <Unready result={result} title="Allow access" retry={retry}>
      <ConsentPlaceholder />
    </Unready>
  );
}

export const ConsentView = View.make(ConsentLive, (self) => {
  const { model, send } = self;
  const shown = useShown(self.data.page.value);
  const waited = useWaited(shown);
  const online = useOnline();
  const retry = () => self.send({ _tag: 'Retried' });
  if (shown._tag !== 'Success')
    return <ConsentUnready result={shown} retry={retry} />;
  const data = shown.value;
  const { brand, request } = data;
  const offline = !online || shown.trouble?.offline === true;

  const body = (() => {
    if (request._tag === 'Invalid')
      return (
        <div className="flex flex-col">
          <TaskHeading
            mark={<TriangleAlert aria-hidden="true" className="size-5" />}
            tone="warning"
            title="This request can't be answered"
            lead={`${request.message} Go back to the app that sent you here and connect it again.`}
          />
          <LinkButton href="/" tone="secondary" size="lg" className="mt-8">
            Go to your account
          </LinkButton>
        </div>
      );
    switch (self._tag) {
      case 'Asking':
      case 'Answering': {
        const { client, api, scopes } = request;
        const { chosen } = approving({
          accounts: data.accounts.list,
          active: data.accounts.active,
          chosen: model.chosen,
        });
        const answering = self._tag === 'Answering' ? self.state.accept : null;
        const failure = self._tag === 'Asking' ? self.state.failure : null;
        const address = addressOf(client);
        const nothing = allowsNothing(request, model.refused);
        const none = data.accounts.list.length === 0;
        const signIn = signInToContinue(request.query);
        return (
          <form
            className="flex flex-col"
            onSubmit={(event) => {
              event.preventDefault();
              if (chosen)
                send({
                  _tag: 'Allowed',
                  userId: chosen.id,
                  note: noteIn(event.currentTarget),
                });
            }}
          >
            <TaskHeading
              mark={<ClientMark client={client} />}
              tone="none"
              title={
                api
                  ? `${client.name} wants to use ${api}`
                  : `${client.name} wants to use your ${brand.name} account`
              }
              lead={
                address ? (
                  <>
                    From{' '}
                    <span className="font-medium break-all text-fg">
                      {address}
                    </span>
                    {api ? `, with your ${brand.name} account` : ''}
                  </>
                ) : undefined
              }
            />
            <div className="mt-8">
              <Permissions
                app={client.name}
                scopes={scopes}
                refused={model.refused}
                disabled={answering !== null || none}
                onTick={(name, allowed) =>
                  send({ _tag: 'ScopeTicked', name, allowed })
                }
              />
            </div>
            <div className="mt-6 flex flex-col gap-3">
              {failure ? <Notice>{failure}</Notice> : null}
              {offline && !none ? (
                <Notice tone="warning">
                  You're offline. Connect to the internet to answer.
                </Notice>
              ) : null}
              {none ? (
                <LinkButton tone="primary" size="lg" href={signIn}>
                  Sign in to continue
                </LinkButton>
              ) : (
                <>
                  <AccountPicker
                    label="Allow as"
                    accounts={data.accounts.list}
                    chosen={chosen}
                    disabled={answering !== null}
                    onChoose={(userId) => send({ _tag: 'Chosen', userId })}
                  />
                  {scopes.some(({ name }) => name === 'offline_access') ? (
                    <div className="mt-3">
                      <NoteField
                        key={request.query}
                        label="Note (optional)"
                        hint={`Helps you tell this ${client.name} apart from another one. Only you see it.`}
                        disabled={answering !== null}
                      />
                    </div>
                  ) : null}
                  <div className="mt-3 flex flex-col gap-2">
                    <p
                      id="nothing-ticked"
                      role="status"
                      className="text-sm text-muted-fg empty:absolute"
                    >
                      {nothing
                        ? 'Tick at least one thing to allow, or cancel.'
                        : null}
                    </p>
                    <Button
                      type="submit"
                      tone="primary"
                      size="lg"
                      disabled={
                        !chosen || offline || nothing || answering === false
                      }
                      aria-describedby={nothing ? 'nothing-ticked' : undefined}
                      busy={answering === true && 'Allowing…'}
                    >
                      Allow
                    </Button>
                    <Button
                      tone="secondary"
                      size="lg"
                      disabled={!chosen || offline || answering === true}
                      busy={answering === false && 'Cancelling…'}
                      onClick={() =>
                        chosen && send({ _tag: 'Refused', userId: chosen.id })
                      }
                    >
                      Cancel
                    </Button>
                  </div>
                  <p className="mt-2 text-sm text-faint text-pretty">
                    You can remove its access any time from your{' '}
                    <a
                      href="/"
                      className="underline underline-offset-2 hover:text-fg"
                    >
                      {brand.name} account
                    </a>
                    .
                  </p>
                </>
              )}
            </div>
          </form>
        );
      }
    }
  })();

  return (
    <Frame
      data={data}
      title="Allow access"
      waited={waited}
      refreshing={shown.refreshing}
    >
      <Stale
        trouble={shown.trouble}
        retrying={shown.refreshing}
        retry={retry}
      />
      {body}
    </Frame>
  );
});
