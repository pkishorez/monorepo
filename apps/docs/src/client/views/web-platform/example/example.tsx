import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { Button } from '@kestack/web-platform/ui/components/button';
import { THEME_ATTRIBUTE } from '@kestack/web-platform/ui/foundations';
import { RotateCcwIcon } from 'lucide-react';
import { useState } from 'react';
import { EXAMPLES, EXAMPLE_NAMES } from '../../../../content/index.ts';
import { useShownTheme } from '../shared/index.ts';
import { Inbox } from './inbox.tsx';
import { Library } from './library.tsx';

const Example = Actor.define('Example', {
  props: { example: Schema.Literals(EXAMPLE_NAMES) },
}).build({});

export const ExampleView = View.make(Example, ({ props }) => {
  const { example } = props;
  const [round, reset] = useState(0);
  const theme = useShownTheme();
  return (
    <GestureProvider>
      <GestureZone
        {...{ [THEME_ATTRIBUTE]: theme }}
        className="h-dvh overflow-hidden bg-background text-foreground"
      >
        <main
          key={round}
          className={`relative mx-auto flex h-full max-w-3xl flex-col px-4 pt-[max(1rem,env(safe-area-inset-top))] ${example === 'library' ? '' : 'pb-[max(1rem,env(safe-area-inset-bottom))]'}`}
        >
          <header className="mb-4 flex items-center justify-between gap-3">
            <h1 className="text-xl font-semibold tracking-tight">
              {EXAMPLES[example][0]}
            </h1>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Reset example"
              onClick={() => reset((n) => n + 1)}
            >
              <RotateCcwIcon />
            </Button>
          </header>
          {example === 'inbox' || example === 'tabs' ? (
            <Inbox tabs={example === 'tabs'} />
          ) : (
            <Library mode={example} />
          )}
        </main>
      </GestureZone>
    </GestureProvider>
  );
});
