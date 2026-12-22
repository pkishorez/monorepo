import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Evaluated } from '../../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../../services/kabuki-session/contract/index.ts';

const Run = Schema.Struct({ code: Schema.String, result: Evaluated });

export const ConsoleShape = Actor.define('Console', {
  description:
    'A console that runs JavaScript in the app’s page and lists what each run returned or threw',
  requires: [KabukiSession],
  model: { runs: Schema.Array(Run) },
  state: {
    Ready: {},
    Running: { code: Schema.String },
  },
  message: {
    Ran: Schema.Struct({
      code: Schema.String.annotate({
        examples: ['document.title', 'throw new Error("no")'],
      }),
    }).annotate({
      title: 'Run code',
      description:
        'Runs JavaScript in the app’s page as the body of an async function, and lists what it returned or threw',
    }),
    Answered: { result: Evaluated },
    Cleared: Schema.Struct({}).annotate({
      title: 'Clear the console',
      description: 'Forgets every run listed',
    }),
  },
});

export interface Shown {
  readonly id: number;
  readonly code: string;
  readonly value: string | null;
  readonly error: string | null;
  readonly stack: string | null;
}
