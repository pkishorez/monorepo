import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { GestureProvider } from '@kestack/use-gesture';

import {
  isFinding,
  projectOf,
  type MonoverseShape,
} from '../logic/shared/index.js';
import { Level, ReadingTree, Stack } from './shared/index.js';

export function Body({
  root,
  model,
  data,
  send,
  list,
  project,
  outermost,
}: ViewPropsOf<typeof MonoverseShape> & {
  readonly list: ReactNode;
  readonly project: ReactNode;
  readonly outermost: boolean;
}) {
  const shown = projectOf({ model, data });
  return (
    <div {...root} className="h-full min-h-0 bg-background text-foreground">
      <GestureProvider>
        {isFinding({ model, data }) ? (
          <div className="h-full pt-13">
            <ReadingTree what="Finding the project" />
          </div>
        ) : (
          <Stack first={list}>
            {shown === null ? null : (
              <Level
                key={shown.id}
                swipes={outermost}
                onBack={() => send({ _tag: 'ProjectLeft' })}
              >
                {project}
              </Level>
            )}
          </Stack>
        )}
      </GestureProvider>
    </div>
  );
}
