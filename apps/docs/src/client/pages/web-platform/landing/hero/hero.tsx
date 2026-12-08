import { useState } from 'react';
import { MotionConfig } from 'motion/react';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { THEMES, THEME_ATTRIBUTE } from '@kestack/web-platform/ui/foundations';
import type { Theme } from '@kestack/web-platform/ui/foundations';

/*
 * web-platform's hero: one small screen built from its real components,
 * and the themes to show it in. Picking a theme repaints every part of
 * it at once, since none of them names a color, only what the color is
 * for. Everything in it works: type a name, flip the switch, pick how
 * often, save.
 */

const OFTEN = ['daily', 'weekly', 'never'] as const;
type Often = (typeof OFTEN)[number];

export function Hero() {
  const [theme, setTheme] = useState<Theme>('light');
  const [name, setName] = useState('Ada');
  const [alerts, setAlerts] = useState(true);
  const [often, setOften] = useState<Often>('weekly');
  const [saved, setSaved] = useState(false);

  const save = () =>
    new Promise<void>((done) =>
      setTimeout(() => {
        setSaved(true);
        done();
      }, 700),
    );

  return (
    <MotionConfig reducedMotion="user">
      <figure className="w-full">
        <div
          role="radiogroup"
          aria-label="The theme the screen is shown in"
          className="mb-3 flex flex-wrap gap-1.5"
        >
          {THEMES.map((each) => (
            <button
              key={each}
              type="button"
              role="radio"
              aria-checked={theme === each}
              onClick={() => setTheme(each)}
              className="inline-flex h-8 items-center gap-2 rounded-full border border-border px-3 text-[13px] font-medium text-muted-foreground capitalize transition-colors duration-150 hover:text-foreground aria-checked:border-foreground/40 aria-checked:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:h-10"
            >
              <span
                aria-hidden
                {...{ [THEME_ATTRIBUTE]: each }}
                className="size-2.5 rounded-full border border-current/30"
                style={{ background: 'var(--background)' }}
              />
              {each}
            </button>
          ))}
        </div>
        <div
          {...{ [THEME_ATTRIBUTE]: theme }}
          className="overflow-hidden rounded-2xl border border-border bg-background text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_32px_-16px_rgba(0,0,0,0.25)] transition-colors duration-200"
        >
          <div className="flex items-center gap-3 border-b border-border px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">Notifications</p>
              <p className="text-[12px] text-muted-foreground">
                How we reach you
              </p>
            </div>
            <Badge variant={saved ? 'secondary' : 'outline'}>
              {saved ? 'Saved' : 'Draft'}
            </Badge>
          </div>
          <div className="space-y-4 p-4">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Name</span>
              <Input
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setSaved(false);
                }}
              />
            </label>
            <label className="flex items-center justify-between gap-3">
              <span>
                <span className="block text-sm font-medium">Email alerts</span>
                <span className="block text-[12px] text-muted-foreground">
                  When a build finishes
                </span>
              </span>
              <Switch
                checked={alerts}
                onCheckedChange={(on) => {
                  setAlerts(on);
                  setSaved(false);
                }}
              />
            </label>
            <div className="space-y-1.5">
              <span id="hero-often" className="block text-sm font-medium">
                Digest
              </span>
              <SegmentedControl<Often>
                aria-labelledby="hero-often"
                value={often}
                onValueChange={(value) => {
                  if (value) setOften(value);
                  setSaved(false);
                }}
                className="w-full"
              >
                {OFTEN.map((each) => (
                  <SegmentedControlItem
                    key={each}
                    value={each}
                    className="flex-1 capitalize"
                  >
                    {each}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-border px-4 py-3">
            <Button variant="ghost" onClick={() => setSaved(false)}>
              Cancel
            </Button>
            <Button onClick={save}>Save</Button>
          </div>
        </div>
        <figcaption className="mt-3 text-[13px] text-pretty text-muted-foreground">
          Real web-platform components. Pick a theme: nothing in the screen
          names a color, so all of it follows.
        </figcaption>
      </figure>
    </MotionConfig>
  );
}
