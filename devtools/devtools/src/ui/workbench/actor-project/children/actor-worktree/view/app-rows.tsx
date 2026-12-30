import {
  AppWindowIcon,
  PlayIcon,
  PlusIcon,
  RotateCwIcon,
  SquareIcon,
} from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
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
  instanceNote,
  instanceStatus,
  instanceTitle,
  latestInstance,
  neededText,
  ownerShown,
} from '../shared/index.js';
import type { AppCard, Place } from '../shared/index.js';
import type { WorktreeShape } from '../shape.js';
import {
  IconAction,
  InstanceMenu,
  OwnerMark,
  ownerText,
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

const joined = (parts: ReadonlyArray<string | null>) =>
  parts.filter((part) => part !== null).join(' · ');

function BrowserRow({
  shown,
  browser,
  isOnTheirs,
  send,
}: Pick<Shared, 'shown' | 'send'> & {
  readonly browser: WorkbenchBrowser;
  readonly isOnTheirs: boolean;
}) {
  const { id, project, worktree, instance, number, status, scenario } = browser;
  const { tone, text } = browserStatus(browser);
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
          aria-label={`Watch ${title}, ${joined([text, scenario === null ? null : ownerText('Tests')])}`}
          className={cn(ROW_TEXT, ROW_LINK)}
        >
          <RowText tone={tone} title={title} note={text} />
        </Router.Link>
      }
      end={scenario !== null && !isOnTheirs && <OwnerMark owner="Tests" />}
      action={
        status !== 'Closing' && (
          <IconAction
            label={`Stop ${title}`}
            Icon={SquareIcon}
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
  const { tone, text } = instanceStatus(place, instance);
  const { text: note, isAbout } = instanceNote(place, card, instance);
  const title = instanceTitle(app, instance);
  const owner = isUp(instance) ? ownerShown(instance) : null;
  const isShown = shown?._tag === 'Instance' && shown.params.instance === name;
  const { isWebApp = false, hasBuild = false } =
    app.ways.find((one) => one.name === way) ?? {};
  const browsers = browsersIn(place, instance);
  const said = joined([
    text,
    app.ways.length > 1 ? way : null,
    owner === null ? null : ownerText(owner),
    neededText(place, card),
  ]);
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
            aria-label={`Open ${title}, ${said}`}
            className={cn(ROW_TEXT, ROW_LINK)}
          >
            <RowText tone={tone} title={title} note={note} isAbout={isAbout} />
          </Router.Link>
        }
        end={owner !== null && <OwnerMark owner={owner} />}
        action={
          <>
            {isWebApp && status === 'Running' && (
              <IconAction
                label={`Open a browser on ${title}`}
                Icon={AppWindowIcon}
                onPress={() => send({ _tag: 'BrowserAdded', instance: name })}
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
            {isUp(instance) ? (
              <IconAction
                label={`Stop ${title}`}
                Icon={SquareIcon}
                onPress={stop}
              />
            ) : (
              <IconAction
                label={`${status === 'Failed' ? 'Try again' : 'Start'} ${title}`}
                Icon={status === 'Failed' ? RotateCwIcon : PlayIcon}
                onPress={start}
              />
            )}
          </>
        }
      />
      {browsers.length > 0 && (
        <ul aria-label={`Browsers of ${title}`} className="ps-5">
          {browsers.map((browser) => (
            <li key={browser.id}>
              <BrowserRow
                shown={shown}
                browser={browser}
                isOnTheirs={instance.isForTests}
                send={send}
              />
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
  const latest = latestInstance(card);

  if (latest === null) {
    const needed = neededText(place, card);
    return (
      <Row
        text={
          <div className={ROW_TEXT}>
            <RowText
              tone="idle"
              title={app.name}
              note={needed ?? app.about}
              isAbout={needed === null}
            />
          </div>
        }
        action={
          <IconAction
            label={`Start ${app.name}`}
            Icon={PlayIcon}
            onPress={start}
          />
        }
      />
    );
  }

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
              note={`${running} of ${instances.length} running`}
            />
          </div>
        }
        action={
          <IconAction
            label={`Add ${app.name}`}
            Icon={PlusIcon}
            onPress={start}
          />
        }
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
