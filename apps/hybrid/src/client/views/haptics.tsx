import { View } from '@kestack/kabuki/react';
import { HAPTICS, WEAKEST, type Haptic } from '@kestack/plugin-haptics';
import { Button, Pressable } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { hapticFor, Pages } from '../../pages/index.ts';
import { DOCS } from './shared/docs/index.ts';
import { Card, Feature, Hint, Section } from './shared/index.ts';
import { WaveGrid } from './wave-grid/index.ts';

const FIVE = [
  {
    name: 'light',
    title: 'Light',
    when: 'Something small: a pick, a dismissal',
  },
  { name: 'firm', title: 'Firm', when: 'A button' },
  { name: 'success', title: 'Success', when: 'It went well' },
  { name: 'warning', title: 'Warning', when: 'It needs you' },
  { name: 'error', title: 'Error', when: 'It went wrong' },
] as const;

const STRENGTHS = [WEAKEST, 0.3, 0.4, 0.5, 0.7, 1];

const CRISPNESSES = [0, 0.2, 0.4, 0.7, 1];

const TAPS = [1, 2, 3];

const LASTS_MS = 200;

const WIDE = { soft: 26, crisp: 8 };

function Shape({
  haptic,
  className = 'w-24',
}: {
  readonly haptic: Haptic;
  readonly className?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 40"
      aria-hidden="true"
      className={`h-10 shrink-0 ${className}`}
    >
      <line x1="0" x2="120" y1="39" y2="39" className="stroke-border" />
      {haptic.map(({ at, strength, crispness }) => {
        const half = WIDE.soft + (WIDE.crisp - WIDE.soft) * crispness;
        const middle = 20 + (at / LASTS_MS) * 90;
        const top = 39 - strength * 36;
        return (
          <path
            key={at}
            d={`M${middle - half / 2} 39 Q${middle} ${top * 2 - 39} ${middle + half / 2} 39 Z`}
            className="fill-foreground"
          />
        );
      })}
    </svg>
  );
}

function Steps({
  label,
  steps,
  value,
  onPick,
}: {
  readonly label: string;
  readonly steps: ReadonlyArray<number>;
  readonly value: number;
  readonly onPick: (value: number) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-caption text-muted-foreground">{label}</p>
      <SegmentedControl
        aria-label={label}
        className="w-full"
        value={`${value}`}
        onValueChange={(next) => next !== null && onPick(Number(next))}
      >
        {steps.map((step) => (
          <SegmentedControlItem
            key={step}
            value={`${step}`}
            className="flex-1 tabular-nums"
          >
            {step}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    </div>
  );
}

export const HapticsView = View.make(
  Pages.HapticsLive,
  ({ root, model, send }) => {
    const { composed } = model;
    const none = model.support?.level === 'unavailable';
    const change = (part: Partial<typeof composed>) =>
      send({ _tag: 'Changed', composed: { ...composed, ...part } });
    return (
      <Feature
        title="Haptics"
        subtitle="Five by name, and any you compose yourself."
        support={model.support}
        doc={DOCS.haptics}
      >
        <div {...root} className="space-y-10">
          <Section title="Touch it, then drag">
            <Card className="overflow-hidden p-3 sm:p-3">
              <WaveGrid
                onPress={() => send({ _tag: 'Touched' })}
                onCross={() => send({ _tag: 'Crossed' })}
              />
            </Card>
            <Hint>
              A touch is a wave that fades: one firm tap and two softer ones. A
              drag is a light tap as you cross the dots.
            </Hint>
          </Section>
          <Section title="Five by name">
            <Card className="divide-y divide-border p-0 sm:p-0">
              {FIVE.map(({ name, title, when }) => (
                <Pressable
                  key={name}
                  haptic="none"
                  disabled={none}
                  onClick={() => send({ _tag: 'Pressed', name })}
                  className="flex min-h-16 w-full items-center gap-4 px-4 py-3 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-control font-medium">
                      {title}
                    </span>
                    <span className="block text-caption text-muted-foreground">
                      {when}
                    </span>
                  </span>
                  <Shape haptic={HAPTICS[name]} />
                </Pressable>
              ))}
            </Card>
            <Hint>
              Taller is stronger, narrower is crisper, and left to right is
              time.
            </Hint>
          </Section>
          <Section title="Compose your own">
            <Card className="space-y-5">
              <Shape haptic={hapticFor(composed)} className="mx-auto w-40" />
              <Steps
                label="Strength"
                steps={STRENGTHS}
                value={composed.strength}
                onPick={(strength) => change({ strength })}
              />
              <Steps
                label="Crispness"
                steps={CRISPNESSES}
                value={composed.crispness}
                onPick={(crispness) => change({ crispness })}
              />
              <Steps
                label="Taps"
                steps={TAPS}
                value={composed.taps}
                onPick={(taps) => change({ taps })}
              />
              <Button
                haptic="none"
                className="w-full"
                disabled={none}
                onClick={() => send({ _tag: 'Tried' })}
              >
                Feel it
              </Button>
            </Card>
            <Hint>
              {none
                ? 'Nothing to feel on this device.'
                : `Nothing is weaker than ${WEAKEST}: below that, a finger may miss it.`}
            </Hint>
          </Section>
        </div>
      </Feature>
    );
  },
);
