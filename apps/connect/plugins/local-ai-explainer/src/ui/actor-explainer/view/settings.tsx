import { PageShell } from '@kestack/connect-plugin/ui';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { setupOf } from '../logic/shared/index.ts';
import type { Self } from './props.ts';
import { Row } from './row.tsx';

const toolTitles = {
  checking: 'Preparing',
  ready: 'Ready',
  failed: 'Needs attention',
};

export function Settings({ self }: { readonly self: Self }) {
  const { props, send } = self;
  const setup = setupOf(self);
  const reachable = props.computer.reachable;
  return (
    <PageShell
      inner={{
        title: 'Settings',
        line: props.computer.name,
        back: 'AI Explainer',
        onBack: () => send({ _tag: 'BackPressed' }),
      }}
    >
      <div className="flex flex-col gap-8">
        <ListSection title="Video tools">
          <List aria-label="Video tools">
            <Row
              lead={null}
              title={
                !reachable
                  ? 'Offline'
                  : setup
                    ? toolTitles[setup.phase]
                    : 'Checking'
              }
              caption={
                !reachable
                  ? props.computer.name + ' can’t be reached.'
                  : setup?.phase === 'ready'
                    ? 'Set up on ' + props.computer.name + '.'
                    : (setup?.message ?? 'Asking ' + props.computer.name)
              }
              chevron={false}
              onOpen={null}
            />
          </List>
        </ListSection>
        <ListSection title="Gemini narration">
          <List aria-label="Gemini narration">
            <Row
              lead={null}
              title="OpenRouter key"
              caption={
                'Gemini narration uses the OpenRouter key set for ' +
                props.computer.name +
                ' in Settings → Computers → Keys. Kokoro needs no key.'
              }
              chevron={false}
              onOpen={null}
            />
          </List>
        </ListSection>
      </div>
    </PageShell>
  );
}
