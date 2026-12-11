import { View } from '@kestack/kabuki/react';
import { KabukiLive } from '../../../pages/index.ts';
import {
  DemoView,
  SnakeRecordView,
  StageDemoView,
  TodosDemoView,
} from './demo.tsx';
import { DocView } from './doc.tsx';
import { Landing } from './landing/landing.tsx';

export const KabukiView = View.make(KabukiLive, (self) => {
  const {
    Doc: doc,
    Demo: demo,
    TodosDemo: todos,
    StageDemo: stage,
    SnakeRecord: record,
  } = self.children;
  if (demo) return <DemoView instance={demo} />;
  if (todos) return <TodosDemoView instance={todos} />;
  if (stage) return <StageDemoView instance={stage} />;
  if (record) return <SnakeRecordView instance={record} />;
  if (!doc) return <Landing />;
  return <DocView instance={doc} />;
});
