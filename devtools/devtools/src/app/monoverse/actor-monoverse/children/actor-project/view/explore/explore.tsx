import { useMemo } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { HeaderTitle } from '@kestack/web-platform/ui/blocks/header';

import { Bar } from '../../../../view/shared/index.js';
import {
  exploredOf,
  findingsIn,
  nameOf,
  nodeIn,
  pictureOf,
  type Explored,
  type Finding,
  type ProjectShape,
} from '../../logic/shared/index.js';
import { withoutScope } from '../shared/index.js';
import { Picture } from './picture.js';

type Self = ViewPropsOf<typeof ProjectShape>;

export function Explore({
  self,
  onBack,
}: {
  readonly self: Self;
  readonly onBack: (() => void) | null;
}) {
  const { data, model, props } = self;
  const explored = useMemo(
    () => exploredOf(self),
    [
      data.analysis.value,
      data.contents.value,
      model.folder,
      model.focus,
      props.package,
      props.file,
      props.mode,
    ],
  );
  const back =
    onBack === null ? null : { label: 'Back to the tree', go: onBack };
  if (explored === null)
    return (
      <section aria-label="Connections" className="h-full">
        <Bar back={back} under={false}>
          {null}
        </Bar>
      </section>
    );
  return (
    <section
      aria-label="Connections"
      className="flex h-full min-h-0 flex-col bg-background"
    >
      {explored.centre === '' ? (
        <Whole self={self} explored={explored} back={back} />
      ) : (
        <Centred self={self} explored={explored} back={back} />
      )}
    </section>
  );
}

interface Shown {
  readonly self: Self;
  readonly explored: Explored;
  readonly back: { readonly label: string; readonly go: () => void } | null;
}

const plural = (count: number, one: string) =>
  `${count} ${count === 1 ? one : `${one}s`}`;

function Whole({ self, explored: { graph }, back }: Shown) {
  const { problems } = findingsIn(graph, '');
  const packages = graph.packages.length;
  return (
    <>
      <Bar back={back} under={false}>
        <HeaderTitle>{self.props.name ?? nameOf(self.model.root)}</HeaderTitle>
      </Bar>
      <div className="grid min-h-0 flex-1 place-items-center p-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <div>
            <p className="text-screen tabular-nums">
              {packages > 1
                ? plural(packages, 'package')
                : plural(graph.files.length, 'file')}
            </p>
            <p className="text-body text-pretty text-muted-foreground">
              Choose one to see what it uses and what uses it.
            </p>
          </div>
          {problems.length === 0 ? null : (
            <Button
              variant="secondary"
              onClick={() =>
                self.send({ _tag: 'OverChosen', over: 'Problems' })
              }
            >
              <span
                aria-hidden
                className="size-1.5 rounded-full bg-(--outline-broken)"
              />
              {plural(problems.length, 'problem')}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

const fewest = 3;

function Centred({ self, explored: { graph, centre }, back }: Shown) {
  const { send, model } = self;
  const connected = useMemo(() => pictureOf(graph, centre), [graph, centre]);
  const node = nodeIn(graph, centre);
  const { problems, warnings } = findingsIn(graph, centre);
  const found = [...problems, ...warnings];
  return (
    <>
      <Bar back={back} under={false}>
        <HeaderTitle subtitle={centre}>{withoutScope(node.name)}</HeaderTitle>
      </Bar>
      <div className="min-h-0 flex-1">
        <Picture
          centre={node}
          connected={connected}
          widened={model.widened}
          onPick={(path) => send({ _tag: 'Picked', path })}
          onWiden={(towards) => send({ _tag: 'Widened', towards })}
        />
      </div>
      {found.length === 0 ? null : (
        <div className="shrink-0 border-t-(length:--hairline) border-border px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <ul className="mx-auto flex max-w-2xl flex-col gap-2">
            {found.slice(0, fewest).map((finding, index) => (
              <Said
                key={index}
                finding={finding}
                broken={index < problems.length}
              />
            ))}
          </ul>
          {found.length <= fewest ? null : (
            <Button
              size="sm"
              variant="ghost"
              className="mx-auto mt-1 flex"
              onClick={() => send({ _tag: 'OverChosen', over: 'Problems' })}
            >
              See all {found.length}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

function Said({
  finding: { message, where },
  broken,
}: {
  readonly finding: Finding;
  readonly broken: boolean;
}) {
  return (
    <li className="flex gap-2 text-caption">
      <span
        aria-hidden
        className={`mt-1.5 size-1.5 shrink-0 rounded-full ${broken ? 'bg-(--outline-broken)' : 'bg-muted-foreground'}`}
      />
      <span className="min-w-0">
        <span className="line-clamp-2">{message}</span>
        <span className="block truncate text-muted-foreground">{where}</span>
      </span>
    </li>
  );
}
