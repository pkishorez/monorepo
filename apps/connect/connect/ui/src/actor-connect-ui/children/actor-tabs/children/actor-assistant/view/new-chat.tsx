import {
  Composer,
  ComposerTextarea,
} from '@kestack/web-platform/ui/blocks/chat';
import { feedback } from '@kestack/web-platform/ui/foundations';
import type {
  AgentSeen,
  ChatSettings,
} from '../../../../../../replica/index.ts';
import type { YourApp } from '../../../shared/index.ts';
import { goneModel, notReady, usesLine } from '../shared/index.ts';
import { FixIt, readPrompt, Uses } from './shared/index.ts';

export function NewChat({
  computer,
  away,
  isHere,
  hasAgents,
  agent,
  settings,
  apps,
  without,
  onUses,
  onSetUp,
  onStart,
}: {
  readonly computer: string;
  readonly away: string | null;
  readonly isHere: boolean;
  readonly hasAgents: boolean;
  readonly agent: AgentSeen | null;
  readonly settings: ChatSettings | null;
  readonly apps: ReadonlyArray<YourApp>;
  readonly without: ReadonlyArray<string>;
  readonly onUses: () => void;
  readonly onSetUp: (agentId: string | null) => void;
  readonly onStart: (chat: {
    readonly chatId: string;
    readonly promptId: string;
    readonly text: string;
  }) => void;
}) {
  const missing =
    agent === null
      ? hasAgents
        ? `${computer} has no agent yet.`
        : null
      : notReady(agent, computer);
  const gone = goneModel(agent, settings);
  const reason = () => {
    if (away !== null) return null;
    if (missing !== null)
      return (
        <FixIt
          why={missing}
          fix="Set it up"
          onFix={() => onSetUp(agent?.agentId ?? null)}
        />
      );
    return gone === null ? null : (
      <FixIt why={gone} fix="Pick another" onFix={onUses} />
    );
  };
  return (
    <Composer
      reason={reason()}
      sendLabel={away ?? 'Start a chat'}
      sendDisabled={!isHere || agent === null}
      chips={
        <Uses
          title="A new chat uses"
          line={hasAgents ? usesLine(agent, settings, apps, without) : '…'}
          onOpen={onUses}
        />
      }
      onSend={(form) => {
        const prompt = readPrompt(form);
        if (prompt === null) return;
        feedback('sent');
        onStart({ chatId: crypto.randomUUID(), ...prompt });
      }}
    >
      <ComposerTextarea
        name="text"
        aria-label="Ask the Assistant"
        placeholder="Ask anything…"
      />
    </Composer>
  );
}
