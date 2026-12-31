import { Act, Flow, Locator } from '@kestack/kabuki/fake';
import { session } from '../../services/kabuki-session/fake/index.ts';
import { Flows } from '../children/actor-inspector/children/actor-fake-mode/children/actor-flows/index.ts';
import {
  isInFlow,
  isPlaying,
  isShowingTimeline,
} from '../children/actor-inspector/children/actor-fake-mode/children/actor-flows/shared/index.ts';
import { Inspector, isCard } from '../children/actor-inspector/index.ts';
import type { Tab } from '../children/actor-inspector/index.ts';
import { Overlay } from '../index.ts';

const { label, role, text } = Locator;

const button = (name: string) => role('button', { name });

const press = (name: string) => Act.click(button(name));

const tab = (name: string) => role('tab', { name });

const connectedAs = (name: string) => role('status', { name });

const NO_ROOM = 'there is no room';

const ELSEWHERE = 'http://127.0.0.1:14401';

const facts = {
  away: 'not connected to DevTools',
  taken: 'a name another tab has',
  elsewhere: 'a DevTools at another URL',
  ended: 'a flow played to its end',
};

const list = Flow.place(Flows, 'the flows', (flows) => !isInFlow(flows));

const one = Flow.place(
  Flows,
  'the steps of a flow',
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
  'the page, with DevTools put away',
  (overlay) => overlay._tag === 'Closed',
);

const whole = (shown: Tab, name: string) =>
  Flow.place(
    Inspector,
    `all of DevTools, on ${name}`,
    (inspector) => !isCard(inspector) && inspector.model.tab === shown,
  );

const all = whole('play', 'Play');

const fakes = whole('fakes', 'Fakes');

const actors = whole('actors', 'Actors');

const code = whole('console', 'Console');

export const opensNotes = Flow.opens('Opens DevTools over a notes app', {
  at: list,
  see: [button('New flow'), button('Close DevTools').absent()],
});

export const opensTaken = Flow.opens(
  'Opens DevTools while another tab has the page’s name',
  {
    at: list,
    do: [session.do.Linked({ status: 'Taken' })],
    see: [button('New flow')],
    gives: [facts.taken],
  },
);

export const opensAlone = Flow.opens('Opens a page while no DevTools runs', {
  at: list,
  do: [session.do.Linked({ status: 'Unreachable' })],
  see: [button('New flow')],
  gives: [facts.away],
});

export const opensOlder = Flow.opens('Opens a page older than DevTools', {
  at: list,
  do: [
    session.do.Linked({
      status: 'Refused',
      reason: 'Reload the page to go on',
    }),
  ],
  see: [button('New flow')],
  gives: [facts.away],
});

export const putsAway = list.step('Puts DevTools away', {
  do: [press('Hide DevTools')],
  to: away,
  see: [button('Show DevTools')],
});

export const bringsBack = away.step('Brings it back', {
  do: [press('Show DevTools')],
  to: list,
  see: [button('New flow')],
});

export const looksAtOne = list.step('Opens a flow to see its steps', {
  do: [press('Keeps a note')],
  to: one,
  see: [button('Saves it'), text('The disk is slow')],
});

export const playsIt = one.step('Plays it to its second step', {
  about: 'Only the step it is at shows, so the app behind is seen',
  do: [press('Play'), session.do.Stepped({})],
  to: underWay,
  see: [text('2 of 3'), text('Writes a note')],
});

export const goesBackOne = underWay.step('Pauses, and goes back a step', {
  do: [press('Pause'), press('All steps'), press('Step back')],
  see: [text('1 of 3'), button('Resume')],
});

export const goesToLast = underWay.step('Goes ahead to its last step', {
  do: [press('Go to step 3'), press('Resume'), session.do.Stepped({})],
  to: played,
  see: [text('Passed · 3 s'), button('Again')],
  gives: [facts.ended],
});

export const goesBackToSteps = played.step('Goes back to its steps', {
  do: [press('Back to the steps')],
  to: one,
  see: [button('Play'), text('The disk is slow')],
  needs: [facts.ended],
  ends: [facts.ended],
});

export const breaksOnTheWay = one.step('Plays it, and its last step fails', {
  do: [
    session.do.Broke({ id: 'writing/saves', reason: NO_ROOM }),
    press('Play'),
    session.do.Stepped({}),
    session.do.Stepped({}),
    session.do.Stepped({}),
  ],
  to: played,
  see: [text(NO_ROOM), text('Failed')],
});

export const beginsNew = list.step('Begins a flow of their own', {
  do: [press('New flow')],
  to: one,
  see: [button('Opens the notes')],
});

export const addsSteps = one.step('Adds how it opens, and what comes next', {
  about: 'Only what fits there may be added',
  do: [press('Opens the notes'), press('Writes a note')],
  see: [button('Saves it'), button('Throws it away')],
});

export const goesBackToFlows = one.step('Goes back to the flows', {
  do: [press('Back to the flows')],
  to: list,
  see: [button('New flow')],
});

export const runsAll = list.step('Runs all of them, and all pass', {
  do: [press('Run all')],
  see: [text('2 passed')],
});

export const runsGroup = list.step('Runs a group, and one fails', {
  do: [
    session.do.Broke({ id: 'writing/saves', reason: NO_ROOM }),
    press('Run Notes'),
  ],
  see: [text('1 failed, 1 passed'), text(NO_ROOM)],
});

export const opensAll = list.step('Opens all of DevTools', {
  do: [press('All of DevTools')],
  to: all,
  see: [tab('Play'), connectedAs('notes')],
  unless: [facts.taken, facts.away],
});

export const makesSmall = code.step('Makes it small again', {
  do: [press('Make it small')],
  to: list,
  see: [button('All of DevTools'), tab('Play').absent()],
});

export const runsControl = all.step('Runs a control of a Fake', {
  do: [Act.click(tab('Fakes')), press('Clock'), press('Skip an hour')],
  to: fakes,
  see: [role('alert').absent()],
});

export const readsActor = fakes.step('Opens an Actor, and goes back', {
  do: [
    Act.click(tab('Actors')),
    press('Open Note'),
    Act.waitFor(role('heading', { name: 'Note' })),
    press('Back to the Actors'),
  ],
  to: actors,
  see: [button('Open Note')],
});

export const findsActor = actors.step('Finds one on the page', {
  about: 'A tap on the page would pick it; here the page answers at once',
  do: [press('Pick')],
  see: [role('heading', { name: 'Note' })],
});

export const runsCode = actors.step('Runs code, and some that throws', {
  do: [
    Act.click(tab('Console')),
    Act.type(role('textbox', { name: 'Code' }), 'document.title'),
    press('Run'),
    Act.waitFor(text('{ "lines": 2 }')),
    Act.type(role('textbox', { name: 'Code' }), 'throw new Error("no")'),
    press('Run'),
  ],
  to: code,
  see: [role('alert'), text('It broke')],
});

export const readsTaken = list.step('Reads that another tab has the name', {
  do: [press('All of DevTools')],
  to: all,
  see: [text('notes is open in another tab')],
  needs: [facts.taken],
});

export const takesOver = all.step('Takes the name over', {
  do: [press('Take over')],
  see: [connectedAs('notes')],
  needs: [facts.taken],
  ends: [facts.taken],
});

export const takesNewName = all.step('Uses a new name', {
  do: [press('Use a new name')],
  see: [connectedAs('quiet-otter')],
  needs: [facts.taken],
  ends: [facts.taken],
});

export const losesName = all.step(
  'Another tab takes it, and they take it back',
  {
    do: [
      session.do.Linked({ status: 'TakenOver' }),
      Act.waitFor(text('Moved to another tab')),
      press('Take back'),
    ],
    see: [connectedAs('notes')],
    unless: [facts.taken],
  },
);

export const readsAlone = list.step('Reads that no DevTools runs', {
  do: [press('All of DevTools')],
  to: all,
  see: [
    text('DevTools isn’t running at this site’s /__devtools.'),
    button('Retry'),
  ],
  needs: [facts.away],
});

export const readsRefused = list.step('Reads why DevTools refused it', {
  do: [press('All of DevTools')],
  to: all,
  see: [
    text('DevTools refused this page.'),
    text('Reload the page to go on'),
    button('Retry'),
  ],
  needs: [facts.away],
});

export const changesUrl = all.step('Connects at another URL', {
  do: [press('Change URL'), Act.type(label('URL'), ELSEWHERE), press('Save')],
  see: [connectedAs('notes'), text(ELSEWHERE)],
  needs: [facts.away],
  ends: [facts.away],
  gives: [facts.elsewhere],
});

export const goesToDefault = all.step('Goes back to the usual URL', {
  do: [press('Change URL'), press('Use default')],
  see: [text('this site’s /__devtools')],
  needs: [facts.elsewhere],
  ends: [facts.elsewhere],
});
