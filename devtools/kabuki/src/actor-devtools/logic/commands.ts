import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '../../services/page/contract/index.ts';
import { Size, Tab } from './shared/index.ts';

export const keep = Command.make('keep', {
  args: Schema.Struct({ size: Size, tab: Tab }),
  run: (kept) => Effect.flatMap(Page, (page) => page.keep(kept)),
});
