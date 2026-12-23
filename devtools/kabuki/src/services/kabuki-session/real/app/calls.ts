import { Effect } from 'effect';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import type { KabukiSessionCalls } from '../../contract/index.ts';
import { evaluateIn } from './evaluate.ts';
import { actionsOf } from './now/actions.ts';
import { lookAt } from './now/look.ts';
import { outlineOf } from './now/outline.ts';
import { sendTo } from './now/send.ts';
import { historyOf } from './time/history.ts';
import { stepAt } from './time/step.ts';

export const appCalls = (app: AppRuntime) =>
  ({
    history: (asked) => historyOf(app, asked),

    step: (asked) => stepAt(app, asked),

    look: (asked) => lookAt(app, asked),

    outline: () => outlineOf(app),

    actions: (asked) => actionsOf(app, asked),

    send: (asked) => sendTo(app, asked),

    startOver: () => Effect.promise(() => app.reopen()).pipe(Effect.asVoid),

    evaluate: evaluateIn,
  }) satisfies Partial<KabukiSessionCalls>;
