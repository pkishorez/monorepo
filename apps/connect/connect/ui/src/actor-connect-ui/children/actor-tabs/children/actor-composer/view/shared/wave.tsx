import { VoiceField } from '@kestack/web-platform/ui/blocks/voice-field';
import { useTalking } from '../../../../../../view/shared/index.ts';

export function Wave({ talkId }: { readonly talkId: string | null }) {
  const { talk } = useTalking();
  const mine = talkId !== null && talk?.talkId === talkId ? talk : null;
  return (
    <VoiceField
      wave={mine?.wave ?? null}
      ms={mine?.ms ?? 0}
      isHearing={talkId !== null}
      left={6}
      right={6}
    />
  );
}
