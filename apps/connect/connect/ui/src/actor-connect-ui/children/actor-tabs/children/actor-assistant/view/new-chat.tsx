import {
  Composer,
  ComposerTextarea,
} from '@kestack/web-platform/ui/blocks/chat';
import {
  RadioGroup,
  RadioRow,
} from '@kestack/web-platform/ui/components/radio-group';
import { Pressable } from '@kestack/web-platform/ui/components/button';
import { feedback } from '@kestack/web-platform/ui/foundations';
import type { AgentSeen } from '../../../../../../replica/index.ts';
import type { YourApp } from '../../../shared/index.ts';
import { notReady } from '../shared/index.ts';
import { readPrompt, Uses } from './shared/index.ts';

export function NewChat({
  computer,
  placeholder,
  away,
  isHere,
  agents,
  agent,
  apps,
  without,
  onAgent,
  onApp,
  onSetUp,
  onStart,
}: {
  readonly computer: string;
  readonly placeholder: string;
  readonly away: string | null;
  readonly isHere: boolean;
  readonly agents: ReadonlyArray<AgentSeen> | null;
  readonly agent: AgentSeen | null;
  readonly apps: ReadonlyArray<YourApp>;
  readonly without: ReadonlyArray<string>;
  readonly onAgent: (agentId: string) => void;
  readonly onApp: (app: string, isOn: boolean) => void;
  readonly onSetUp: (agentId: string | null) => void;
  readonly onStart: (chat: {
    readonly chatId: string;
    readonly promptId: string;
    readonly text: string;
  }) => void;
}) {
  const missing =
    agents === null
      ? null
      : agent === null
        ? `${computer} has no agent yet.`
        : notReady(agent, computer);
  const reason =
    away !== null || missing === null ? null : (
      <>
        {missing}{' '}
        <Pressable
          className="relative rounded-inset font-medium text-foreground underline underline-offset-2 before:absolute before:-inset-x-2 before:-inset-y-3"
          onClick={() => onSetUp(agent?.agentId ?? null)}
        >
          Set it up
        </Pressable>
      </>
    );
  return (
    <Composer
      reason={reason}
      sendLabel={away ?? 'Start a chat'}
      sendDisabled={!isHere || agent === null}
      chips={
        agent !== null && (
          <Uses
            title="A new chat uses"
            computer={computer}
            agent={agent.name}
            apps={apps}
            without={without}
            isOff={false}
            onApp={onApp}
          >
            <RadioGroup
              aria-label="Agent"
              className="gap-0 pointer-fine:gap-0"
              value={agent.agentId}
              onValueChange={(picked) => onAgent(`${picked}`)}
            >
              {(agents ?? []).map(({ agentId, name }) => (
                <RadioRow
                  key={agentId}
                  className="min-h-11 px-(--gutter)"
                  value={agentId}
                  title={name}
                />
              ))}
            </RadioGroup>
          </Uses>
        )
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
        placeholder={placeholder}
      />
    </Composer>
  );
}
