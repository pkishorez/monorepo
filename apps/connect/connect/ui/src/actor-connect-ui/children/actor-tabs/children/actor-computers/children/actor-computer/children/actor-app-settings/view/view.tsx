import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { BuildReport } from '@kestack/web-platform/ui/blocks/build-report';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import {
  TitleDrawerFact,
  TitleDrawerUpdate,
} from '@kestack/web-platform/ui/blocks/title-drawer';
import {
  Trail,
  TrailBack,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  appsOn,
  releaseOf,
  restartsLine,
} from '../../../../../../../shared/index.ts';
import type { AppSettingsShape } from '../shape.ts';
import { appState, isBuilt } from '../../../shared/index.ts';

export function Body({
  root,
  data,
  props: { connections, computer, updates, app },
  send,
}: ViewPropsOf<typeof AppSettingsShape>) {
  const here = appsOn({ data }, computer).find(({ id }) => id === app);
  const name = here?.name ?? 'App';
  const { update, releasedAt, check, local } = releaseOf(
    { data },
    connections,
    updates,
    app,
  );
  const state = appState(connections, computer, app);
  const why = state?.why ?? null;
  return (
    <Trail>
      <TrailScreen name={name}>
        <Page
          dock={
            here !== undefined && (
              <Dock>
                <Button
                  onClick={() =>
                    send({
                      _tag: 'Went',
                      to: { _tag: 'OpenApp', app, thing: null },
                    })
                  }
                >
                  Open
                </Button>
              </Dock>
            )
          }
          header={
            <Header>
              <TrailBack label={`Back to ${computer.name}`} />
              <HeaderTitle subtitle={`On ${computer.name}`}>{name}</HeaderTitle>
            </Header>
          }
        >
          <div {...root}>
            {here === undefined ? (
              <p className="pt-3 text-body text-pretty text-muted-foreground">
                This App isn’t on {computer.name} any more.
              </p>
            ) : (
              <>
                <p className="pt-3 text-body text-pretty text-muted-foreground">
                  {here.description}
                </p>
                {local === undefined && state !== null && why !== null && (
                  <p
                    role="alert"
                    className="pt-3 text-label text-pretty wrap-anywhere text-destructive"
                  >
                    {state.line}: {why}
                  </p>
                )}
                {local !== undefined && (
                  <BuildReport
                    building={local.building}
                    problem={local.problem}
                    crash={local.crash}
                    history={local.history}
                    isBuilt={isBuilt(connections, computer, app)}
                    away={local.away}
                    onReload={() =>
                      send({ _tag: 'BuildAsked', verb: 'Reload' })
                    }
                    onStop={() => send({ _tag: 'BuildAsked', verb: 'Stop' })}
                  />
                )}
                <List card aria-label={`About ${name}`} className="mt-4">
                  {local === undefined ? (
                    <TitleDrawerUpdate
                      releasedAt={releasedAt}
                      update={
                        update && { ...update, line: restartsLine(update) }
                      }
                      check={check ?? { isChecking: false, problem: null }}
                      onCheck={() => send({ _tag: 'CheckAsked' })}
                      onUpdate={() => send({ _tag: 'UpdateAsked' })}
                    />
                  ) : (
                    <>
                      <TitleDrawerFact name="Folder">
                        {local.folder}
                      </TitleDrawerFact>
                      {local.buildsWith !== null && (
                        <TitleDrawerFact name="Builds with">
                          {local.buildsWith}
                        </TitleDrawerFact>
                      )}
                    </>
                  )}
                </List>
                <ListSection>
                  <List card aria-label="More">
                    <ListItem>
                      <button
                        type="button"
                        {...ROW_DATA}
                        className={rowClass()}
                        onClick={() => send({ _tag: 'RemoveAsked' })}
                      >
                        <ListText>
                          <ListTitle>
                            <span className="text-destructive">
                              Remove from {computer.name}
                            </span>
                          </ListTitle>
                        </ListText>
                      </button>
                    </ListItem>
                  </List>
                </ListSection>
              </>
            )}
          </div>
        </Page>
      </TrailScreen>
    </Trail>
  );
}
