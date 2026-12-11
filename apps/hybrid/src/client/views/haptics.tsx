import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { FEELS } from '../../shared/pages/index.ts';
import { Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { Card, Feature, Hint, Section } from '../components/index.ts';

/*
 * A button for each kind of feedback, grouped as the service groups them,
 * and what was felt last.
 */

const GROUPS = [
  { title: 'Impact', feels: ['light', 'medium', 'heavy'] },
  { title: 'Outcome', feels: ['success', 'warning', 'error'] },
  { title: 'Selection', feels: ['selection'] },
] as const satisfies ReadonlyArray<{
  readonly title: string;
  readonly feels: ReadonlyArray<(typeof FEELS)[number]>;
}>;

const label = (feel: string) => feel[0]!.toUpperCase() + feel.slice(1);

export const HapticsView = View.make(
  Pages.HapticsLive,
  ({ root, model, send }) => {
    const none = model.support?.level === 'unavailable';
    return (
      <Feature
        title="Haptics"
        subtitle="Taps, outcomes and ticks you feel."
        support={model.support}
        doc={DOCS.haptics}
      >
        <div {...root} className="space-y-6">
          {GROUPS.map((group) => (
            <Section key={group.title} title={group.title}>
              <Card className="grid grid-cols-3 gap-2 p-2 sm:p-2">
                {group.feels.map((feel) => (
                  <Button
                    key={feel}
                    variant="ghost"
                    disabled={none}
                    onClick={() => send({ _tag: 'Pressed', feel })}
                  >
                    {label(feel)}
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
