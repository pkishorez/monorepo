import type { InstanceOf } from '@kestack/kabuki/types';
import type { ApprovalRow, BotRow, SessionRow } from '../../../../actions.ts';
import type {
  ApprovalStored,
  BotStored,
  SessionStored,
} from '../../../../tables.ts';
import { nextSlot } from './schedule.ts';
import type { BotShape } from './shape.ts';

type Data = InstanceOf<typeof BotShape>;

type Rows = Pick<Data['model'], 'bots' | 'sessions' | 'approvals'>;

export const botRowOf = (bot: BotStored, now: number): BotRow => ({
  id: bot.id,
  name: bot.name,
  instructions: bot.instructions,
  harness: bot.harness,
  model: bot.model,
  apps: bot.apps,
  web: bot.web,
  schedule: bot.schedule,
  nextRun:
    bot.schedule === null
      ? null
      : nextSlot(bot.schedule, Math.max(now, bot.ranFor)),
  createdAt: bot.createdAt,
});

export const sessionRowOf = (session: SessionStored): SessionRow => ({
  id: session.id,
  bot: session.bot,
  title: session.title,
  state: session.state,
  startedBy: session.startedBy,
  last: session.last,
  error: session.error,
  createdAt: session.createdAt,
  updatedAt: session.updatedAt,
});

export const actionOf = (tool: string) => {
  const action = (tool.split('__')[1] ?? tool).replaceAll('_', ' ');
  return action.charAt(0).toUpperCase() + action.slice(1);
};

export const approvalRowOf = (approval: ApprovalStored): ApprovalRow => ({
  id: approval.id,
  session: approval.session,
  bot: approval.bot,
  tool: approval.tool,
  app: approval.app,
  action: actionOf(approval.tool),
  computer: approval.computer,
  computerName: approval.computerName,
  input: approval.input,
  about: approval.about,
  state: approval.state,
  result: approval.result,
  failed: approval.failed,
  askedAt: approval.askedAt,
  answeredAt: approval.answeredAt,
});

const newestFirst = <A extends { readonly updatedAt: number }>(
  rows: ReadonlyArray<A>,
) => [...rows].sort((a, b) => b.updatedAt - a.updatedAt);

export const botRowsOf = (rows: Rows, now: number) =>
  [...rows.bots]
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((bot) => botRowOf(bot, now));

const SHOWN_MAX = 200;

export const sessionRowsOf = (rows: Rows) =>
  newestFirst(rows.sessions)
    .filter(
      ({ state }, at) =>
        at < SHOWN_MAX || state === 'running' || state === 'waiting',
    )
    .map(sessionRowOf);

export const approvalRowsOf = (rows: Rows) =>
  [...rows.approvals]
    .sort((a, b) => b.askedAt - a.askedAt)
    .filter(({ state }, at) => at < SHOWN_MAX || state === 'waiting')
    .map(approvalRowOf);

export const runningOf = (data: Data) =>
  data.model.sessions
    .filter((session) => session.state === 'running')
    .map(({ id, turn }) => JSON.stringify([id, turn]));

export const turnOf = (key: string) => {
  const [session, turn] = JSON.parse(key) as [string, number];
  return { session, turn };
};

export const timersOf = (data: Data) =>
  data.model.bots.flatMap((bot) =>
    bot.schedule === null
      ? []
      : [JSON.stringify([bot.id, bot.ranFor, bot.schedule])],
  );

export const timerOf = (key: string) => {
  const [id] = JSON.parse(key) as [string];
  return id;
};

export const botOf = (rows: Rows, id: string) =>
  rows.bots.find((bot) => bot.id === id) ?? null;

export const sessionOf = (rows: Rows, id: string) =>
  rows.sessions.find((session) => session.id === id) ?? null;

export const approvalOf = (rows: Rows, id: string) =>
  rows.approvals.find((approval) => approval.id === id) ?? null;

export const waitingOf = (rows: Rows, session: string) =>
  rows.approvals.filter(
    (approval) => approval.session === session && approval.state === 'waiting',
  );

export const openOf = (rows: Rows, session: string) =>
  rows.approvals.filter(
    (approval) =>
      approval.session === session &&
      (approval.state === 'waiting' || approval.state === 'approved'),
  );

export const entriesOf = (rows: Rows, session: string) =>
  sessionOf(rows, session)?.entries ?? null;

const put = <A extends { readonly id: string }>(
  rows: ReadonlyArray<A>,
  row: A,
) =>
  rows.some((each) => each.id === row.id)
    ? rows.map((each) => (each.id === row.id ? row : each))
    : [...rows, row];

export const withBot = (rows: Rows, bot: BotStored) => put(rows.bots, bot);

export const withSession = (rows: Rows, session: SessionStored) =>
  put(rows.sessions, session);

export const withRan = (rows: Rows, id: string, ranFor: number) =>
  rows.bots.map((bot) => (bot.id === id ? { ...bot, ranFor } : bot));

const RESUMES: ReadonlyArray<SessionStored['state']> = [
  'waiting',
  'done',
  'failed',
];

export const resumed = (rows: Rows, id: string): Rows['sessions'] =>
  rows.sessions.map((session) => {
    if (session.id !== id || !RESUMES.includes(session.state)) return session;
    const asked = rows.approvals.filter((row) => row.session === id);
    return asked.some(({ state }) => state === 'waiting') ||
      !asked.some(({ state }) => state === 'approved' || state === 'declined')
      ? session
      : {
          ...session,
          state: 'running',
          turn: session.turn + 1,
          last: 'Carrying on…',
        };
  });

export const withApproval = (rows: Rows, approval: ApprovalStored) =>
  put(rows.approvals, approval);
