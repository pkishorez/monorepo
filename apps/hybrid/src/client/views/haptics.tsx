import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Pages } from '../../pages/index.ts';
import { DOCS } from './shared/docs/index.ts';
import { Card, Feature, Hint, Section } from './shared/index.ts';

const GROUPS = [
  { title: 'Taps', patterns: ['soft', 'tick', 'light', 'medium', 'heavy'] },
  { title: 'Outcomes', patterns: ['success', 'attention', 'error'] },
] as const;

const label = (pattern: string) => pattern[0]!.toUpperCase() + pattern.slice(1);

export const HapticsView = View.make(
  Pages.HapticsLive,
  ({ root, model, send }) => {
    const none = model.support?.level === 'unavailable';
    return (
      <Feature
        title="Haptics"
        subtitle="Eight patterns you feel, the same on every phone."
        support={model.support}
        doc={DOCS.haptics}
      >
        <div {...root} className="space-y-6">
          {GROUPS.map((group) => (
            <Section key={group.title} title={group.title}>
              <Card className="grid auto-cols-fr grid-flow-col gap-2 p-2 sm:p-2">
                {group.patterns.map((pattern) => (
                  <Button
                    key={pattern}
                    variant="ghost"
                    disabled={none}
                    onClick={() => send({ _tag: 'Pressed', pattern })}
                  >
                    {label(pattern)}
                  </Button>
                ))}
              </Card>
            </Section>
          ))}
          <Hint aria-live="polite" className="tabular-nums">
            {none
              ? 'Nothing to feel on this device.'
              : model.played === null
                ? 'Press one with the phone in your hand.'
                : `Played ${label(model.played)} · ${model.count} so far`}
          </Hint>
        </div>
      </Feature>
    );
  },
);
