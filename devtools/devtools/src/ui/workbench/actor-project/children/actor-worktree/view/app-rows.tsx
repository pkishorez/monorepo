import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { routes } from '../../../../../routes.js';
import type { WorkbenchInstance } from '../../../../replica/index.js';
import { isUp, summary } from '../../../shared/index.js';
import {
  instanceStatus,
  instanceTitle,
  latestInstance,
} from '../shared/index.js';
import type { AppCard, Place } from '../shared/index.js';
import type { WorktreeShape } from '../shape.js';
import { Row, ROW_TEXT, RowText } from './row.js';

interface Shared {
  readonly place: Place;
  readonly card: AppCard;
  readonly shown: string | null;
  readonly send: ViewPropsOf<typeof WorktreeShape>['send'];
}

function RowButton({
  verb,
  name,
  onPress,
}: {
  readonly verb: string;
  readonly name: string;
  readonly onPress: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={`${verb} ${name}`}
      className="text-muted-foreground"
      onClick={onPress}
    >
      {verb}
    </Button>
  );
}

function InstanceRow({
  place,
  card: { app },
  shown,
  instance,
  send,
}: Shared & { readonly instance: WorkbenchInstance }) {
  const { name, status, way } = instance;
  const { tone, text } = instanceStatus(place, instance);
  const title = instanceTitle(app, instance);
  const caption = way === null ? text : `${text} · ${way}`;
  return (
    <Row
      isShown={name === shown}
      text={
        <Router.Link
          to={routes.Workbench.Worktree.Instance({
            project: place.project,
            worktree: place.worktree,
            instance: name,
          })}
          aria-current={name === shown ? 'page' : undefined}
          aria-label={`Open ${title}, ${caption}`}
          className={cn(
            ROW_TEXT,
            'outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/5 pointer-fine:hover:bg-foreground/5',
          )}
        >
          <RowText tone={tone} title={title} caption={caption} />
        </Router.Link>
      }
      action={
        isUp(instance) ? (
          <RowButton
            verb="Stop"
            name={title}
            onPress={() => send({ _tag: 'InstanceStopped', name })}
          />
        ) : (
          <RowButton
            verb={status === 'Failed' ? 'Try again' : 'Start'}
            name={title}
            onPress={() => send({ _tag: 'InstanceStarted', name })}
          />
        )
      }
    />
  );
}

export function AppRows(shared: Shared) {
  const { card, send } = shared;
  const { app, instances } = card;
  const start = () => send({ _tag: 'AppStarted', app: app.name, way: null });
  const latest = latestInstance(card);

  if (latest === null)
    return (
      <Row
        text={
          <div className={ROW_TEXT}>
            <RowText tone="idle" title={app.name} caption="Never started" />
          </div>
        }
        action={<RowButton verb="Start" name={app.name} onPress={start} />}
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
