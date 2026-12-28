import { useState } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import {
  Composer,
  ComposerTextarea,
} from '@kestack/web-platform/ui/blocks/chat';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { AgentSeen } from '../../../../../../replica/index.ts';
import { Choice } from '../../../view/shared/index.ts';
import { notReady } from '../shared/index.ts';
import { readPrompt } from './shared/index.ts';

export function NewChat({
  computer,
  away,
  isHere,
  agents,
  agent,
  onAgent,
  onSetUp,
  onStart,
}: {
  readonly computer: string;
  readonly away: string | null;
  readonly isHere: boolean;
  readonly agents: ReadonlyArray<AgentSeen> | null;
  readonly agent: AgentSeen | null;
  readonly onAgent: (agentId: string) => void;
  readonly onSetUp: (agentId: string | null) => void;
  readonly onStart: (chat: {
    readonly chatId: string;
    readonly promptId: string;
    readonly text: string;
  }) => void;
}) {
  const [isChoosing, setChoosing] = useState(false);
  const missing =
    agents === null
      ? null
      : agent === null
        ? `${computer} has no agent yet.`
        : notReady(agent, computer);
  const reason =
    away ??
    (missing === null ? null : (
      <>
        {missing}{' '}
        <button
          type="button"
          className="relative rounded-inset font-medium text-foreground underline underline-offset-2 before:absolute before:-inset-x-2 before:-inset-y-3"
          onClick={() => onSetUp(agent?.agentId ?? null)}
        >
          Set it up
        </button>
      </>
    ));
  return (
    <>
      <Composer
        reason={reason}
        sendLabel="Start a chat"
        sendDisabled={!isHere || agent === null}
        chips={
          agent !== null && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              aria-label={`This chat uses ${agent.name}`}
              onClick={() => setChoosing(true)}
            >
              {agent.name}
              <ChevronDownIcon aria-hidden />
            </Button>
          )
        }
        onSend={(form) => {
          const prompt = readPrompt(form);
          if (prompt !== null)
            onStart({ chatId: crypto.randomUUID(), ...prompt });
        }}
      >
        <ComposerTextarea
          name="text"
          aria-label="Ask the Assistant"
          placeholder="Ask anything…"
          disabled={reason !== null}
        />
      </Composer>
      {agent !== null && (
        <Choice
          isOpen={isChoosing}
          title="This chat uses"
          line="A chat stays with the agent it began with."
          chosen={agent.agentId}
          options={(agents ?? []).map(({ agentId, name }) => ({
            value: agentId,
            name,
          }))}
          onClose={() => setChoosing(false)}
          onChoose={(agentId) => {
            if (agentId !== null) onAgent(agentId);
          }}
        />
      )}
    </>
  );
}
