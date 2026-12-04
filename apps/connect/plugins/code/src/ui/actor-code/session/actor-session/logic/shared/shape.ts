import { Schema } from 'effect';
import { eq } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import {
  type Message,
  MessageSchema,
  ReplySchema,
} from '@kestack/ai-toolkit/projection';
import {
  Attachment,
  HarnessCard,
  MessagePage,
  Skill,
} from '@kestack/connect-plugin-code/api';
import { Tails } from '../../../../capabilities/tails/contract/index.ts';
import {
  Choice,
  CodeReplica,
  ListedProjects,
} from '../../../../logic/shared/index.ts';

const OneSession = Schema.Struct({
  key: Schema.String,
  session: Schema.String,
});

export const SessionRow = Replica.read('SessionRow', {
  uses: [CodeReplica],
  args: OneSession,
  query:
    ({ key, session }) =>
    (q) =>
      q
        .from({ session: CodeReplica.at(key).sessions })
        .where((row) => eq(row.session.id, session)),
});

const isMessages = (value: unknown): value is ReadonlyArray<Message> =>
  Array.isArray(value);

const isMessage = (value: unknown): value is Message =>
  typeof value === 'object' && value !== null && 'parts' in value;

const Messages = Schema.declare(isMessages, {
  description:
    'Messages, oldest first, checked only as a list: they come checked from the server, and a long Session holds thousands',
});

const Whole = Schema.declare(isMessage, {
  description: 'One Message read whole, its long output uncut',
});

export const Window = Schema.Struct({
  messages: Messages,
  older: Schema.NullOr(Schema.String),
  newest: Schema.NullOr(Schema.String),
});
export type Window = typeof Window.Type;

const ASIDE_STEPS = ['closed', 'open', 'asking'] as const;

export const AsideStep = Schema.Literals(ASIDE_STEPS);
export type AsideStep = typeof AsideStep.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

const Failed = { why: Schema.String };

export const SessionShape = Actor.define('Session', {
  description:
    'One Session on one code Instance: its transcript, opened at its end from the last pages kept and paged upward, following what the harness writes; the prompt that starts a turn or steers the running one, Stop, the model for the next turn, Ask aside, Fork from a turn’s end, and the Question panel while the harness asks.',
  requires: [ConnectUiHost, CodeReplica, Navigation, Tails],
  input: Schema.Struct({
    ...OneSession.fields,
    sent: Schema.NullOr(Schema.String),
  }),
  model: {
    key: Schema.String,
    session: Schema.String,
    window: Schema.NullOr(Window),
    unopened: Schema.NullOr(Schema.String),
    paging: Schema.Boolean,
    unpaged: Schema.NullOr(Schema.String),
    pinned: Schema.NullOr(Schema.String),
    requests: Schema.Array(Schema.String),
    whole: Schema.Record(Schema.String, Whole),
    reading: Schema.Array(Schema.String),
    cards: Schema.NullOr(Schema.Array(HarnessCard)),
    skills: Schema.NullOr(Schema.Array(Skill)),
    choice: Schema.NullOr(Choice),
    attachments: Schema.Array(Attachment),
    refused: Schema.Array(Schema.String),
    sending: Schema.Boolean,
    stopping: Schema.Boolean,
    aside: AsideStep,
    answering: Schema.NullOr(Schema.String),
    forking: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
  },
  data: {
    session: SessionRow.result,
    projects: ListedProjects.result,
    instances: PluginUi.instances,
  },
  message: {
    SendAsked: asked(
      { text: Schema.String },
      'Send a prompt: it starts a turn, or steers the turn that runs; the model picked applies from it on',
    ),
    StopAsked: asked({}, 'Stop the turn that runs'),
    ChoicePicked: asked(
      { choice: Choice },
      'Run the next turns with this model, effort and permission; the harness stays as it is',
    ),
    FilesAttached: asked(
      {
        attachments: Schema.Array(Attachment),
        refused: Schema.Array(Schema.String),
      },
      'Attach files read in the browser, their bytes in base64; refused names why a file was left out',
    ),
    AttachmentRemoved: asked(
      { index: Schema.Number },
      'Take an attached file off the prompt',
    ),
    OlderAsked: asked(
      {},
      'Load the page of Messages before the first one shown',
    ),
    WholeAsked: asked(
      { id: Schema.String },
      'Load the whole of a Message whose output was cut, by its id',
    ),
    AsideOpened: asked({}, 'Open the small input for a question aside'),
    AsideClosed: asked({}, 'Close the aside input without asking'),
    AsideAsked: asked(
      { text: Schema.String },
      'Ask a question aside: answered from a throwaway fork, kept in the transcript, never seen by the harness',
    ),
    ForkAsked: asked(
      { at: Schema.String },
      'Fork the Session from the end of a turn, by the id of the Message that ended it, and open the Fork',
    ),
    AnswerAsked: asked(
      { request: Schema.String, reply: ReplySchema },
      'Answer the question or approval the harness asks, by its request; a null reply declines it',
    ),
    ProblemDismissed: asked({}, 'Hide what went wrong'),
    RetryAsked: asked({}, 'Try again to open the transcript'),
    Opened: { page: MessagePage },
    Unopened: Failed,
    Arrived: {
      messages: Schema.Array(MessageSchema),
      newest: Schema.String,
    },
    OlderLoaded: { page: MessagePage },
    OlderFailed: Failed,
    WholeLoaded: { id: Schema.String, message: Schema.NullOr(MessageSchema) },
    Asked: { requests: Schema.Array(Schema.String) },
    CardsListed: { cards: Schema.Array(HarnessCard) },
    SkillsListed: { skills: Schema.Array(Skill) },
    Sent: { prompt: Schema.NullOr(Schema.String) },
    SendFailed: Failed,
    Stopped: {},
    StopFailed: Failed,
    AsideAnswered: {},
    AsideFailed: Failed,
    Forked: { session: Schema.String },
    ForkFailed: Failed,
    Answered: {},
    AnswerFailed: Failed,
  },
});
