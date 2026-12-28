import { PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { routes } from '../../../../../routes.js';
import { isUp } from '../../../../replica/index.js';
import type {
  WorkbenchBrowser,
  WorkbenchInstance,
} from '../../../../replica/index.js';
import { summary } from '../../../shared/index.js';
import {
  browserStatus,
  browserTitle,
  browsersIn,
  instanceStatus,
  instanceTitle,
  latestInstance,
  neededText,
} from '../shared/index.js';
import type { AppCard, Place } from '../shared/index.js';
import type { WorktreeShape } from '../shape.js';
import {
  InstanceMenu,
  Row,
  ROW_LINK,
  ROW_TEXT,
  RowText,
} from './shared/index.js';

interface Shared {
  readonly place: Place;
  readonly card: AppCard;
  readonly shown: {
    readonly _tag: 'Instance' | 'Browser';
    readonly params: { readonly instance: string; readonly browser?: string };
  } | null;
  readonly send: ViewPropsOf<typeof WorktreeShape>['send'];
}

function RowButton({
  verb,
  name,
  isWanted = false,
  onPress,
}: {
  readonly verb: string;
  readonly name: string;
  readonly isWanted?: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Button
      variant={isWanted ? 'secondary' : 'ghost'}
      size="sm"
      aria-label={`${verb} ${name}`}
      className={isWanted ? undefined : 'text-muted-foreground'}
      onClick={onPress}
    >
      {verb}
    </Button>
  );
}

const OPENED_BY_A_TEST = 'Opened by a test';

function BrowserRow({
  shown,
  browser,
  send,
}: Pick<Shared, 'shown' | 'send'> & { readonly browser: WorkbenchBrowser }) {
  const { id, project, worktree, instance, number, status, scenario } = browser;
  const { tone, text: now } = browserStatus(browser);
  const text = scenario === null ? now : `${now} · ${OPENED_BY_A_TEST}`;
  const title = browserTitle(browser);
  const isShown =
    shown?._tag === 'Browser' &&
    shown.params.instance === instance &&
    shown.params.browser === `${number}`;
  return (
    <Row
      isShown={isShown}
      text={
        <Router.Link
          to={routes.Workbench.Worktree.Browser({
            project,
            worktree,
            instance,
            browser: `${number}`,
          })}
          aria-current={isShown ? 'page' : undefined}
          aria-label={`Watch ${title}, ${text}`}
          className={cn(ROW_TEXT, ROW_LINK)}
        >
          <RowText tone={tone} title={title} caption={text} />
        </Router.Link>
      }
      action={
        status !== 'Closing' && (
          <RowButton
            verb="Stop"
            name={title}
            onPress={() => send({ _tag: 'BrowserStopped', id })}
          />
        )
      }
    />
  );
}

function InstanceRow({
  place,
  card,
  shown,
  instance,
  send,
}: Shared & { readonly instance: WorkbenchInstance }) {
  const { app } = card;
  const { name, status, way } = instance;
  const needed = neededText(place, card);
  const { tone, text } = instanceStatus(place, instance);
  const title = instanceTitle(app, instance);
  const isShown = shown?._tag === 'Instance' && shown.params.instance === name;
  const { isWebApp = false, hasBuild = false } =
    app.ways.find((one) => one.name === way) ?? {};
  const browsers = browsersIn(place, instance);
  const caption = [
    text,
    app.ways.length > 1 ? way : null,
    instance.scenario === null ? null : 'Added by a test',
    needed,
  ]
    .filter((part) => part !== null)
    .join(' · ');
  const what = { _tag: 'Instance', name } as const;
  const start = () => send({ _tag: 'Started', what });
  const stop = () => send({ _tag: 'Stopped', what });
  return (
    <>
      <Row
        isShown={isShown}
        text={
          <Router.Link
            to={routes.Workbench.Worktree.Instance({
              project: place.project,
              worktree: place.worktree,
              instance: name,
            })}
            aria-current={isShown ? 'page' : undefined}
            aria-label={`Open ${title}, ${caption}`}
            className={cn(ROW_TEXT, ROW_LINK)}
          >
            <RowText tone={tone} title={title} caption={caption} />
          </Router.Link>
        }
        action={
          <>
            {isWebApp && status === 'Running' && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Open a browser on ${title}`}
                className="text-muted-foreground"
                onClick={() => send({ _tag: 'BrowserAdded', instance: name })}
              >
                <PlusIcon aria-hidden />
              </Button>
            )}
            {isUp(instance) ? (
              <RowButton verb="Stop" name={title} onPress={stop} />
            ) : (
              <RowButton
                verb={status === 'Failed' ? 'Try again' : 'Start'}
                name={title}
                isWanted={needed !== null}
                onPress={start}
              />
            )}
            <InstanceMenu
              name={title}
              data={app.data}
              isUp={isUp(instance)}
              onStart={start}
              onRebuild={
                hasBuild ? () => send({ _tag: 'Rebuilt', what }) : null
              }
              onStop={stop}
              onDelete={() => send({ _tag: 'Deleted', instance: name })}
            />
          </>
        }
      />
      {browsers.length > 0 && (
        <ul aria-label={`Browsers of ${title}`} className="ps-5">
          {browsers.map((browser) => (
            <li key={browser.id}>
              <BrowserRow shown={shown} browser={browser} send={send} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function AppRows(shared: Shared) {
  const { place, card, send } = shared;
  const { app, instances } = card;
  const start = () =>
    send({
      _tag: 'Started',
      what: {
        _tag: 'App',
        app: app.id,
        way: app.ways[0]?.name ?? 'default',
      },
    });
  const needed = neededText(place, card);
  const latest = latestInstance(card);

  if (latest === null)
    return (
      <Row
        text={
          <div className={ROW_TEXT}>
            <RowText
              tone="idle"
              title={app.name}
              caption={needed ?? 'Never started'}
            />
          </div>
        }
        action={
          <RowButton
            verb="Start"
            name={app.name}
            isWanted={needed !== null}
            onPress={start}
          />
        }
      />
    );

  if (app.instances === 'one-per-worktree')
    return <InstanceRow {...shared} instance={latest} />;

  const { tone, running } = summary(instances);
  return (
    <>
      <Row
        text={
          <div className={ROW_TEXT}>
            <RowText
              tone={tone}
              title={app.name}
              caption={`${running} of ${instances.length} running`}
            />
          </div>
        }
        action={<RowButton verb="Add" name={app.name} onPress={start} />}
      />
      <ul aria-label={`Copies of ${app.name}`} className="ps-5">
        {instances.map((instance) => (
          <li key={instance.id}>
            <InstanceRow {...shared} instance={instance} />
          </li>
        ))}
      </ul>
    </>
  );
}
