import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import { flowNotes } from '../../services/flow-notes/fake/index.ts';
import { session } from '../../services/kabuki-session/fake/index.ts';
import { Flows } from '../children/actor-flows/index.ts';
import {
  isComponent,
  isInFlow,
  isPlaying,
} from '../children/actor-flows/shared/index.ts';

const { role, text } = Locator;

const button = (name: string) => role('button', { name });

const press = (name: string) => Act.click(button(name));

const tick = (name: string) => role('checkbox', { name: `Checked: ${name}` });

const NO_ROOM = 'there is no room';

const facts = {
  changed: 'flows an agent changed',
  own: 'a flow of their own',
  going: 'changed flows playing one after another',
  failed: 'a flow that failed',
  states: 'the states of a component',
};

const list = Flow.place(Flows, 'the flows', (flows) => !isInFlow(flows));

const opened = Flow.place(
  Flows,
  'the steps of a flow',
  (flows) => isInFlow(flows) && !isPlaying(flows),
);

const underWay = Flow.place(
  Flows,
  'a flow that plays',
  (flows) => isPlaying(flows) && !isComponent(flows),
);

const inState = Flow.place(
  Flows,
  'a component in one of its states',
  (flows) => isPlaying(flows) && isComponent(flows),
);

const isHidden = button('Hide the flows').absent();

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

export const playsChanged = list.step('Plays all that changed', {
  about: 'The flows hide at once, and only the button stays',
  do: [press('Play Changed'), session.do.Stepped({})],
  to: underWay,
  see: [button('Show the flows, step 2 of 3'), isHidden],
  needs: [facts.changed],
  gives: [facts.going],
});

export const watchesFirst = underWay.step('Watches the first one', {
  about: 'It passes, and the next one plays by itself',
  do: [
    session.do.Stepped({}),
    session.do.Stepped({}),
    Act.waitFor(button('Show the flows, step 1 of 3')),
  ],
  see: [isHidden],
  needs: [facts.going],
});

export const looksAtNext = underWay.step('Shows the flows again', {
  about: 'They are where they were: at the flow that plays',
  do: [press('Show the flows, step 1 of 3')],
  see: [button('Pause'), text('2 of 2')],
  needs: [facts.going],
});

export const leavesToTicked = underWay.step('Goes back to the list', {
  about: 'The one they watched is ticked off',
  do: [press('Back to the flows')],
  to: list,
  see: [text('1 to check')],
  needs: [facts.going],
  ends: [facts.going],
});

export const findsWhatFailed = list.step('Finds the one that failed', {
  do: [press('Changed'), press('Changed: Notes')],
  see: [text(NO_ROOM), tick('Loses a note')],
  needs: [facts.changed],
});

export const ticksItOff = list.step('Ticks it off', {
  do: [Act.click(tick('Loses a note'))],
  see: [text('1 to check')],
  needs: [facts.changed],
});

export const opensOne = list.step('Opens one', {
  about: 'Its steps show, and nothing plays',
  do: [press('Notes'), press('Keeps a note')],
  to: opened,
  see: [button('Play'), button('Writes a note')],
  unless: [facts.changed],
});

export const playsIt = opened.step('Plays it', {
  about: 'The flows hide at once, and only the button stays',
  do: [press('Play'), session.do.Stepped({})],
  to: underWay,
  see: [button('Show the flows, step 2 of 3'), isHidden],
  unless: [facts.own],
});

export const pausesIt = underWay.step('Shows the flows, and pauses', {
  about: 'They are where they were: at the flow that plays',
  do: [press('Show the flows, step 2 of 3'), press('Pause')],
  see: [button('Resume'), button('Writes a note')],
});

export const playsFromLast = underWay.step('Plays from its last step', {
  do: [press('Saves it'), press('Show the flows, step 3 of 3')],
  see: [button('Resume')],
});

export const goesToNext = underWay.step('Goes on to the next flow', {
  about: 'It plays at once, with the flows hidden',
  do: [press('Next: Loses a note')],
  see: [button('Show the flows, step 1 of 3'), isHidden],
});

export const breaksOnTheWay = list.step('Plays one, and its last step fails', {
  do: [
    session.do.Broke({ id: 'writing/saves', reason: NO_ROOM }),
    press('Notes'),
    press('Play Keeps a note'),
    session.do.Stepped({}),
    session.do.Stepped({}),
    session.do.Stepped({}),
  ],
  to: opened,
  see: [button('Show the flows, it failed'), isHidden],
  gives: [facts.failed],
  unless: [facts.changed],
});

export const readsWhy = opened.step('Shows the flows, and reads why', {
  do: [press('Show the flows, it failed')],
  see: [text(NO_ROOM), text('Failed at step 3')],
  needs: [facts.failed],
});

export const beginsNew = list.step('Begins a flow of their own', {
  do: [press('New flow')],
  to: opened,
  see: [button('Opens the notes')],
  gives: [facts.own],
});

export const addsSteps = opened.step('Adds how it opens, and what comes next', {
  about: 'Only what fits there may be added',
  do: [press('Opens the notes'), press('Writes a note'), press('Saves it')],
  see: [button('Play')],
  needs: [facts.own],
});

export const playsOwn = opened.step('Plays it to its end', {
  do: [
    press('Play'),
    session.do.Stepped({}),
    session.do.Stepped({}),
    session.do.Stepped({}),
    press('Show the flows, it passed'),
  ],
  see: [text('Passed · 3 s'), button('Again')],
  needs: [facts.own],
});

export const goesBackToFlows = opened.step('Goes back to the flows', {
  do: [press('Back to the flows')],
  to: list,
  see: [button('New flow')],
  ends: [facts.own],
});

export const opensStates = list.step('Opens the states of a component', {
  about: 'All the states it can be in are listed',
  do: [Act.click(role('tab', { name: 'States' })), press('The page')],
  to: opened,
  see: [button('Empty'), button('Written'), button('Saved')],
  gives: [facts.states],
  unless: [facts.changed],
});

export const picksState = opened.step('Picks one', {
  about: 'The component is in it at once and stays, and a strip has them all',
  do: [press('Written')],
  to: inState,
  see: [text('2 of 3'), button('Play'), isHidden],
  needs: [facts.states],
});

export const playsStates = inState.step('Plays on from there', {
  about: 'The next one shows, and after the last the first again',
  do: [press('Play'), Act.waitFor(text('3 of 3')), session.do.Stepped({})],
  see: [text('1 of 3'), button('Pause')],
});

export const hidesStrip = inState.step('Hides the strip, and shows it again', {
  about: 'It is where it was: in the same state',
  do: [
    press('Hide the states'),
    Act.waitFor(text('1 of 3').absent()),
    press('Show the flows, step 1 of 3'),
  ],
  see: [text('1 of 3')],
});

export const goesBackToStates = inState.step('Goes back to all its states', {
  do: [press('Back to all its states')],
  to: opened,
  see: [button('Play all')],
});
