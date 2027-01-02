import { Pressable } from '../../components/button/index.ts';
import {
  ListCaption,
  ListChevron,
  ListText,
  ListTitle,
} from '../list/index.ts';
import { StatusDot } from '../status-dot/index.ts';
import type { StatusTone } from '../status-dot/index.ts';
import { AndElapsed } from './elapsed.tsx';
import { AGENT_ROW_CLASS, TIME_CLASS } from './styles.ts';

export type AgentStatus = 'working' | 'done' | 'failed' | 'stopped';

const SAID: Record<
  AgentStatus,
  { readonly word: string; readonly tone: StatusTone }
> = {
  working: { word: 'Working', tone: 'busy' },
  done: { word: 'Done', tone: 'ready' },
  failed: { word: 'Failed', tone: 'failed' },
  stopped: { word: 'Stopped', tone: 'idle' },
};

export type AgentStateProps = {
  readonly status: AgentStatus;
  /** When it began, in ms since the epoch, or null to say no time. */
  readonly since: number | null;
  /** When it ended, or null while it works: the time counts up. */
  readonly until: number | null;
};

/** How another agent is, in a word, and how long it has worked. */
export function AgentState({ status, since, until }: AgentStateProps) {
  return (
    <span className={TIME_CLASS}>
      {SAID[status].word}
      <AndElapsed since={since} until={until} />
    </span>
  );
}

export type AgentRowProps = AgentStateProps & {
  /** What it was asked to do, in a few words. */
  readonly name: string;
  /** Whether what it did is open now, beside this. */
  readonly isOpen?: boolean;
  /** Opens what it did; without it there is nothing to open yet. */
  readonly onOpen?: (() => void) | undefined;
};

/** Another agent that helps with a reply: what it does, how it is, and a press to see it work. */
export function AgentRow({
  name,
  isOpen = false,
  onOpen,
  ...state
}: AgentRowProps) {
  return (
    <Pressable
      className={AGENT_ROW_CLASS}
      aria-label={`${name}, ${SAID[state.status].word.toLowerCase()}`}
      aria-current={isOpen ? 'page' : undefined}
      disabled={onOpen === undefined}
      onClick={onOpen}
    >
      <StatusDot size="large" tone={SAID[state.status].tone} />
      <ListText>
        <ListTitle>{name}</ListTitle>
        <ListCaption>
          <AgentState {...state} />
        </ListCaption>
      </ListText>
      <ListChevron />
    </Pressable>
  );
}
