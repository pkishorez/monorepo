import type { AgentsSeen } from '../../../../../../../../../../replica/index.ts';
import { Command } from '../../../../../view/shared/index.ts';
import { Act, Busy, Todo, Trouble } from './todo.tsx';

const UPDATE = 'claude update';

interface Shown {
  readonly computer: string;
  readonly work: AgentsSeen['claudeCode'];
  readonly isOff: boolean;
}

export function InstallClaude({
  computer,
  work,
  isOff,
  onInstall,
}: Shown & { readonly onInstall: () => void }) {
  return (
    <Todo title={`Claude isn’t on ${computer} yet`}>
      {work?._tag === 'Installing' ? (
        <Busy line="Installing Claude…" />
      ) : (
        <>
          <p>
            Connect installs Claude Code there, from Anthropic. You sign in
            next.
          </p>
          {work?._tag === 'Failed' && <Trouble>{work.why}</Trouble>}
          <Act
            name={work?._tag === 'Failed' ? 'Try again' : 'Install'}
            isOff={isOff}
            onPress={onInstall}
          />
        </>
      )}
    </Todo>
  );
}

export function UpdateClaude({
  computer,
  work,
  version,
  isOff,
  onUpdate,
}: Shown & { readonly version: string; readonly onUpdate: () => void }) {
  return (
    <Todo title="Claude needs an update">
      {work?._tag === 'Updating' ? (
        <Busy line="Updating Claude…" />
      ) : (
        <>
          <p>
            {computer} has Claude Code {version}, which is too old for Connect.
            This runs there:
          </p>
          <Command>{UPDATE}</Command>
          {work?._tag === 'Failed' && <Trouble>{work.why}</Trouble>}
          <Act
            name={work?._tag === 'Failed' ? 'Try again' : 'Update'}
            isOff={isOff}
            onPress={onUpdate}
          />
        </>
      )}
    </Todo>
  );
}
