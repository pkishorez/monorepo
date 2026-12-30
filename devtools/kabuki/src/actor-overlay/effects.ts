import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { Page } from '../services/page/contract/index.ts';
import { Kept } from './shared/index.ts';

export const keep = Command.make('keep', {
  args: Kept,
  run: (kept) => Effect.flatMap(Page, (page) => page.keep(kept)),
});
