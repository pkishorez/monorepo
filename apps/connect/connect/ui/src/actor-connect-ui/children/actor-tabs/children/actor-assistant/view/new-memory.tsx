import { LONGEST_MEMORY } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import {
  Composer,
  ComposerTextarea,
} from '@kestack/web-platform/ui/blocks/chat';
import { feedback } from '@kestack/web-platform/ui/foundations';
import type { MemorySeen } from '../../../../../../replica/index.ts';
import { readPrompt } from './shared/index.ts';

export function NewMemory({
  away,
  isHere,
  onRemember,
}: {
  readonly away: string | null;
  readonly isHere: boolean;
  readonly onRemember: (memory: MemorySeen) => void;
}) {
  return (
    <Composer
      sendLabel={away ?? 'Remember'}
      sendDisabled={!isHere}
      onSend={(form) => {
        const said = readPrompt(form);
        if (said === null) return;
        feedback('sent');
        onRemember({ memoryId: said.promptId, text: said.text });
      }}
    >
      <ComposerTextarea
        name="text"
        aria-label="What to remember"
        placeholder="What should every chat know?"
        maxLength={LONGEST_MEMORY}
      />
    </Composer>
  );
}
