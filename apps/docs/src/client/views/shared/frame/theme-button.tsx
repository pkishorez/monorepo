import { motion, useReducedMotion } from 'motion/react';
import { MoonIcon, SunIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Theme } from './theme.ts';

const ICONS = { light: SunIcon, dark: MoonIcon };
const TURN = { type: 'spring', visualDuration: 0.45, bounce: 0.3 } as const;

export function ThemeButton() {
  const still = useReducedMotion() ?? false;
  const { scheme, setTheme } = Theme.useTheme();
  const next = scheme === 'dark' ? 'light' : 'dark';
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Switch to ${next}`}
      onClick={() => setTheme(next)}
    >
      <span aria-hidden className="grid place-items-center">
        {(['light', 'dark'] as const).map((name) => {
          const Icon = ICONS[name];
          const isOut = name !== next;
          return (
            <motion.span
              key={name}
              initial={false}
              animate={{
                opacity: isOut ? 0 : 1,
                rotate: isOut && !still ? 120 : 0,
                scale: isOut && !still ? 0.4 : 1,
              }}
              transition={TURN}
              className="col-start-1 row-start-1"
            >
              <Icon />
            </motion.span>
          );
        })}
      </span>
    </Button>
  );
}
