import { Actor } from '@kestack/kabuki';
import { Router } from '@kestack/kabuki/react/routing';
import { View } from '@kestack/kabuki/react';
import { useSyncExternalStore } from 'react';
import { ArrowLeftIcon } from 'lucide-react';
import { routes } from '../../../routes.ts';
import { ThemeToggle } from '../shared/index.ts';
import { SnakeRecord as SnakeRecording } from './articles/index.ts';
import {
  OpeningAnApp,
  OpeningAnAppStage,
} from './demos/opening-an-app/index.ts';
import { Todos, TodosStage } from './demos/todos/index.ts';

const Demo = Actor.define('Demo', {}).build({});
const TodosDemo = Actor.define('TodosDemo', {}).build({});
const StageDemo = Actor.define('StageDemo', {}).build({});
const SnakeRecord = Actor.define('SnakeRecord', {}).build({});

const actions = (
  <div className="-mr-2 flex shrink-0 items-center gap-1">
    <ThemeToggle />
    <Router.Link
      to={routes.Kabuki.Doc({ slug: 'introduction' })}
      className="flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeftIcon className="size-3.5" />
      Docs
    </Router.Link>
  </div>
);

export const DemoView = View.make(Demo, () => (
  <div className="h-dvh">
    <OpeningAnApp actions={actions} />
  </div>
));

export const TodosDemoView = View.make(TodosDemo, () => (
  <div className="h-dvh">
    <Todos actions={actions} />
  </div>
));

const onHash = (change: () => void) => {
  window.addEventListener('hashchange', change);
  return () => window.removeEventListener('hashchange', change);
};

export const StageDemoView = View.make(StageDemo, () => {
  const hash = useSyncExternalStore(
    onHash,
    () => window.location.hash,
    () => null,
  );
  if (hash === null) return <div className="h-dvh bg-background" />;
  return hash === '#opening-an-app' ? <OpeningAnAppStage /> : <TodosStage />;
});

const never = () => () => {};

export const SnakeRecordView = View.make(SnakeRecord, () => {
  const browser = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  return browser ? <SnakeRecording /> : <div className="h-dvh bg-background" />;
});
