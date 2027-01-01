import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import { flowNotes } from '../../services/flow-notes/fake/index.ts';
import { session } from '../../services/kabuki-session/fake/index.ts';
import { Flows } from '../children/actor-flows/index.ts';
import {
  isInFlow,
  isPlaying,
  isShowingTimeline,
} from '../children/actor-flows/shared/index.ts';
import { Overlay } from '../index.ts';

const { role, text } = Locator;

const button = (name: string) => role('button', { name });

const press = (name: string) => Act.click(button(name));

const tick = (name: string) => role('checkbox', { name: `Checked: ${name}` });

const NO_ROOM = 'there is no room';

const facts = {
  changed: 'flows an agent changed',
  own: 'a flow of their own',
  ended: 'a flow played to its end',
};

const list = Flow.place(Flows, 'the flows', (flows) => !isInFlow(flows));

const steps = Flow.place(
  Flows,
  'the steps of a flow of their own',
  (flows) => isInFlow(flows) && !isShowingTimeline(flows),
);

const underWay = Flow.place(Flows, 'a flow under way', isPlaying);

const played = Flow.place(
  Flows,
  'how a flow went',
  (flows) => isShowingTimeline(flows) && !isPlaying(flows),
);

const away = Flow.place(
  Overlay,
  'the app, with the flows hidden',
  (overlay) => overlay._tag === 'Closed',
);

export const opensNotes = Flow.opens('Opens the flows over a notes app', {
  at: list,
  starts: 'two flows, and none changed',
  see: [button('New flow'), button('Changed').absent()],
});

export const opensChanged = Flow.opens('Opens the flows an agent changed', {
  at: list,
  starts: 'two flows, both changed, and one that failed',
  do: [
    flowNotes.do.Flagged({ flows: ['notes/keeps-one', 'notes/loses-one'] }),
    flowNotes.do.Tested({ id: 'notes/keeps-one', why: null }),
    flowNotes.do.Tested({ id: 'notes/loses-one', why: NO_ROOM }),
  ],
  see: [text('2 to check')],
  gives: [facts.changed],
});

export const playsChanged = list.step('Plays the first of them', {
  about: 'Only the step it is at shows, so the app behind is seen',
  do: [press('Changed: Keeps a note'), session.do.Stepped({})],
  to: underWay,
  see: [text('2 of 3')],
  needs: [facts.changed],
});

export const ticksItOff = list.step('Ticks it off', {
  do: [Act.click(tick('Keeps a note'))],
  see: [text('1 to check')],
  needs: [facts.changed],
});

export const readsWhatFailed = list.step('Reads why the other one failed', {
  do: [],
  see: [text(NO_ROOM)],
  needs: [facts.changed],
});

export const putsAway = list.step('Hides the flows', {
  do: [press('Hide the flows')],
  to: away,
  see: [button('Show the flows')],
});

export const bringsBack = away.step('Shows them again', {
  do: [press('Show the flows')],
  to: list,
  see: [button('New flow')],
});

export const playsIt = list.step('Picks one, and it plays', {
  about: 'Only the step it is at shows, so the app behind is seen',
  do: [press('Keeps a note'), session.do.Stepped({})],
  to: underWay,
  see: [text('2 of 3'), text('Writes a note')],
  unless: [facts.changed],
});

export const playsAnother = list.step('Picks the next one', {
  do: [press('Loses a note')],
  to: underWay,
  see: [text('1 of 3')],
  unless: [facts.changed],
});

export const goesBackOne = underWay.step('Pauses, and goes back a step', {
  do: [press('Pause'), press('All steps'), press('Step back')],
  see: [text('1 of 3'), button('Resume')],
});

const toTheEnd = [
  press('Go to step 3'),
  session.do.Stepped({}),
  Act.waitFor(text('Passed · 3 s')),
];

export const goesToLast = underWay.step('Goes ahead to its last step', {
  do: toTheEnd,
  to: played,
  see: [button('Again')],
  gives: [facts.ended],
});

export const leavesToFlows = played.step('Goes back to the flows', {
  do: [press('Back to the flows')],
  to: list,
  see: [button('New flow')],
  needs: [facts.ended],
  ends: [facts.ended],
  unless: [facts.own],
});

export const breaksOnTheWay = list.step('Picks one, and its last step fails', {
  do: [
    session.do.Broke({ id: 'writing/saves', reason: NO_ROOM }),
    press('Keeps a note'),
    session.do.Stepped({}),
    session.do.Stepped({}),
    session.do.Stepped({}),
  ],
  to: played,
  see: [text(NO_ROOM), text('Failed')],
  unless: [facts.changed],
});

export const beginsNew = list.step('Begins a flow of their own', {
  do: [press('New flow')],
  to: steps,
  see: [button('Opens the notes')],
  gives: [facts.own],
});

export const addsSteps = steps.step('Adds how it opens, and what comes next', {
  about: 'Only what fits there may be added',
  do: [press('Opens the notes'), press('Writes a note'), press('Saves it')],
  see: [button('Play')],
});

export const playsOwn = steps.step('Plays it to its end', {
  do: [press('Play'), ...toTheEnd],
  to: played,
  see: [button('Again')],
  needs: [facts.own],
  gives: [facts.ended],
});

export const goesBackToSteps = played.step('Goes back to its steps', {
  do: [press('Back to the steps')],
  to: steps,
  see: [button('Play')],
  needs: [facts.own, facts.ended],
  ends: [facts.ended],
});

export const goesBackToFlows = steps.step('Goes back to the flows', {
  do: [press('Back to the flows')],
  to: list,
  see: [button('New flow')],
  ends: [facts.own],
});

export const runsAll = list.step('Runs all of them, and all pass', {
  do: [press('Run all')],
  see: [text('2 passed')],
  unless: [facts.changed],
});

export const runsGroup = list.step('Runs a group, and one fails', {
  do: [
    session.do.Broke({ id: 'writing/saves', reason: NO_ROOM }),
    press('Run Notes'),
  ],
  see: [text('1 failed, 1 passed'), text(NO_ROOM)],
  unless: [facts.changed],
});
