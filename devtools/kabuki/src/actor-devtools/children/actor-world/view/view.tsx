import { ChevronRightIcon, RotateCcwIcon } from 'lucide-react';
import { Fragment } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  TrayDrawer,
  TrayScroll,
} from '@kestack/web-platform/ui/components/tray';
import { Actions, Note, Row } from '../../../view/shared/index.ts';
import { fakesOf, playingOf, scenesOf } from '../shared/index.ts';
import type { Fake, Told, WorldShape } from '../shape.ts';

type BodyProps = ViewPropsOf<typeof WorldShape>;

function Values({ fields }: { readonly fields: Fake['fields'] }) {
  if (fields.length === 0) return null;
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-caption">
      {fields.map(([name, value]) => (
        <div key={name} className="flex items-baseline justify-between gap-2">
          <dt className="shrink-0 text-muted-foreground">{name}</dt>
          <dd className="min-w-0 truncate tabular-nums" title={value}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const countOf = ({ controls }: Fake) =>
  `${controls.length} ${controls.length === 1 ? 'action' : 'actions'}`;

function Problem({ children }: { readonly children: string }) {
  return (
    <p role="alert" className="px-2 pb-2 text-caption text-destructive">
      {children}
    </p>
  );
}

const GUIDE = 18;

const START = 24;

function Result({ ok }: { readonly ok: boolean | null }) {
  if (ok === null) return null;
  return (
    <Note tone={ok ? null : 'failed'}>
      <span aria-hidden>{ok ? '✓' : '✗'}</span>
      <span className="sr-only">{ok ? 'Played' : 'Failed'}</span>
    </Note>
  );
}

function SceneRows({
  label,
  scenes,
  self: { model, send },
}: {
  readonly label: string;
  readonly scenes: ReadonlyArray<Told>;
  readonly self: BodyProps;
}) {
  return (
    <ul aria-label={label}>
      {scenes.map((scene) => (
        <Fragment key={scene.id}>
          <Row
            guides={scene.guides}
            last={scene.last}
            open={scene.open}
            name={scene.name}
            lit={scene.playing || scene.played}
            note={<Result ok={scene.ok} />}
            end={
              <span className="flex shrink-0 items-center pr-1">
                <Button
                  size="xs"
                  variant="secondary"
                  aria-label={`Execute ${scene.name}`}
                  disabled={model.playing !== null}
                  onClick={() => send({ _tag: 'Jumped', id: scene.id })}
                >
                  Execute
                </Button>
              </span>
            }
            onTurn={() => send({ _tag: 'Turned', id: scene.id })}
          />
          {scene.reason !== null && (
            <li
              className="truncate pr-2 pb-1 text-caption text-destructive"
              style={{
                paddingInlineStart:
                  START + GUIDE * ((scene.guides?.length ?? -1) + 1),
              }}
              title={scene.reason}
            >
              {scene.reason}
            </li>
          )}
        </Fragment>
      ))}
    </ul>
  );
}

const HEADING = 'px-2 pt-3 text-label font-semibold';

function Scenes(self: BodyProps) {
  const { model, send } = self;
  const { app, actors } = scenesOf(self);
  return (
    <TrayDrawer
      title="Scenes"
      open={model.telling}
      onClose={() => send({ _tag: 'ScenesClosed' })}
    >
      <TrayScroll className="px-2 pb-[calc(var(--tray-under)+1rem)]">
        <p className="px-2 pb-2 text-caption text-muted-foreground">
          Each one starts the app over and plays it to that moment.
        </p>
        {model.at === null && model.problem !== null && (
          <Problem>{model.problem}</Problem>
        )}
        {app.length > 0 && (
          <>
            <h3 className={HEADING}>App</h3>
            <SceneRows label="App Scenes" scenes={app} self={self} />
          </>
        )}
        {actors.length > 0 && (
          <>
            <h3 className={HEADING}>Actors</h3>
            {actors.map(({ actor, scenes }) => (
              <Fragment key={actor}>
                <h4 className="px-2 pt-2 text-caption text-muted-foreground">
                  {actor}
                </h4>
                <SceneRows
                  label={`${actor} Scenes`}
                  scenes={scenes}
                  self={self}
                />
              </Fragment>
            ))}
          </>
        )}
      </TrayScroll>
    </TrayDrawer>
  );
}

export function Body(self: BodyProps) {
  const { model, send } = self;
  return (
    <>
      <TrayScroll className="px-2 pb-[calc(var(--tray-under)+0.5rem)]">
        <div className="flex gap-1 px-2 pb-3">
          {model.scenes.length > 0 && (
            <button
              type="button"
              onClick={() => send({ _tag: 'ScenesOpened' })}
              className="flex h-control min-w-0 flex-1 touch-manipulation items-center gap-2 rounded-control bg-secondary px-3 text-left text-control outline-offset-2 transition-[background-color,scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring motion-safe:active:scale-[0.99] pointer-fine:hover:bg-secondary/80"
            >
              <span className="shrink-0">Scenes</span>
              <span className="min-w-0 flex-1 truncate text-right text-caption text-muted-foreground">
                {playingOf(self) ?? `${model.scenes.length} moments`}
              </span>
              <ChevronRightIcon
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
            </button>
          )}
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => send({ _tag: 'StartedOver' })}
          >
            <RotateCcwIcon aria-hidden />
            Start over
          </Button>
        </div>
        {model.at === null && model.problem !== null && (
          <Problem>{model.problem}</Problem>
        )}
        <h3 className="px-2 text-label font-semibold">Fake services</h3>
        <p className="px-2 pb-2 text-caption text-muted-foreground">
          Stand-ins for what the app talks to.
        </p>
        <ul aria-label="Fake services">
          {fakesOf(self).map((fake) => (
            <Fragment key={fake.name}>
              <Row
                open={fake.open}
                name={fake.label}
                note={fake.changed && <Note tone="changed">Changed</Note>}
                end={
                  <span className="flex items-center pr-2">
                    <Note>{countOf(fake)}</Note>
                  </span>
                }
                onTurn={() => send({ _tag: 'Unfolded', fake: fake.name })}
              />
              {fake.open && (
                <li className="flex flex-col gap-3 pt-1 pr-2 pb-4 pl-6">
                  <Values fields={fake.fields} />
                  <Actions
                    name={fake.label}
                    problem={fake.problem}
                    actions={fake.controls}
                    onRun={(control, payload) =>
                      send({ _tag: 'Ran', fake: fake.name, control, payload })
                    }
                  />
                </li>
              )}
            </Fragment>
          ))}
        </ul>
      </TrayScroll>
      <Scenes {...self} />
    </>
  );
}
