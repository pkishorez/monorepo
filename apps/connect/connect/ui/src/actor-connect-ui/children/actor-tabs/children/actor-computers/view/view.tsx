import type { ReactNode } from 'react';
import { BringComputer } from '@kestack/connect-bring-computer';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { List } from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Settle } from '@kestack/web-platform/ui/blocks/settle';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { computersSeen } from '../../../../../shared/index.ts';
import {
  failureMessage,
  hasNoComputer,
  isLoading,
  isUnknown,
} from '../../../shared/index.ts';
import type { ComputersShape } from '../shape.ts';
import { homeStatus, pageOutcome } from '../shared/index.ts';
import { AnotherComputer } from './another-computer.tsx';
import { LoadingRows } from './loading-rows.tsx';
import { accountNotice, OutcomeToasts, StatusLine } from './shared/index.ts';

export function Body(
  self: ViewPropsOf<typeof ComputersShape> & {
    readonly settings: ReactNode;
    readonly computers: ReadonlyArray<ReactNode>;
  },
) {
  const { root, state, data, props, send, settings, computers } = self;
  const { account, accountProblem, connections } = props;
  const known = { data };
  const failure = failureMessage(known);
  const seen = computersSeen(known);
  const isReloading = state._tag === 'Reloading';
  const { title, tone, line } = homeStatus(known, connections);
  const reload = () => send({ _tag: 'ReloadAsked' });
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Trail align="center">
        <TrailScreen name="Computers">
          <Page
            refresh={{
              busy: isReloading,
              failed: failure !== null,
              words: {
                busy: 'Checking your Computers',
                done: 'Checked',
                failed: 'Couldn’t check',
              },
              onRefresh: reload,
            }}
            notices={[accountNotice(accountProblem)]}
            header={
              <Header>
                <HeaderTitle
                  large
                  subtitle={
                    line !== null && <StatusLine tone={tone} line={line} />
                  }
                >
                  {title}
                </HeaderTitle>
                <HeaderActions className="self-start py-2 pr-2 md:py-0">
                  {settings}
                </HeaderActions>
              </Header>
            }
          >
            <Settle
              key={isLoading(known) && seen.length === 0 ? 'loading' : 'loaded'}
            >
              {isUnknown(known) && (
                <div key="unknown" className="pt-4">
                  <Button
                    variant="secondary"
                    disabled={isReloading}
                    onClick={reload}
                  >
                    Try again
                  </Button>
                </div>
              )}
              {isLoading(known) && <LoadingRows key="loading" />}
              {hasNoComputer(known) && (
                <BringComputer
                  key="first"
                  which="first"
                  email={account.email}
                  arrived={null}
                  problem={failure}
                />
              )}
              {seen.length === 1 && <div key="alone">{computers}</div>}
              {seen.length > 1 && (
                <List
                  key="several"
                  card
                  settles
                  navigable
                  aria-label="Computers"
                  className="mt-4"
                >
                  {computers}
                </List>
              )}
              {seen.length > 0 && (
                <AnotherComputer
                  key="another"
                  email={account.email}
                  computers={seen}
                  problem={failure}
                  before={self.model.bringing}
                  onOpen={() => send({ _tag: 'BringAsked' })}
                  onClose={() => send({ _tag: 'BringClosed' })}
                />
              )}
            </Settle>
          </Page>
        </TrailScreen>
      </Trail>
      <OutcomeToasts
        outcome={pageOutcome(self)}
        onUndo={({ computerId, id, local }) =>
          send(
            local === null
              ? { _tag: 'AppAdded', computerId, app: id }
              : { _tag: 'LocalAppAdded', computerId, ...local },
          )
        }
        onGone={(notice) => send({ _tag: 'NoticeGone', notice })}
      />
    </div>
  );
}
