import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { MoonIcon, SunIcon } from 'lucide-react';
import { Router } from '@kestack/kabuki/react/routing';
import { Mark } from '@kestack/brand/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { routes } from '../../../../routes.ts';
import { Theme } from './theme.ts';

export const SOURCE = 'https://github.com/pkishorez/monorepo';
const ICONS = { light: SunIcon, dark: MoonIcon };
const TURN = { type: 'spring', visualDuration: 0.45, bounce: 0.3 } as const;

export function Header({
  className = '',
  start,
  children,
}: {
  readonly className?: string;
  readonly start?: ReactNode;
  readonly children?: ReactNode;
}) {
  const still = useReducedMotion() ?? false;
  const { scheme, setTheme } = Theme.useTheme();
  const next = scheme === 'dark' ? 'light' : 'dark';
  return (
    <header
      className={`flex h-16 items-center justify-between px-5 md:px-8 ${className}`}
    >
      <span className="flex items-center gap-1">
        {start}
        <Router.Link
          to={routes.Factory()}
          className="flex h-11 items-center gap-2.5 rounded-control text-label font-semibold"
        >
          <Mark id="stack" className="size-6" />
          kestack
        </Router.Link>
      </span>
      <span className="flex items-center gap-1">
        {children}
        <Button
          variant="ghost"
          className={children ? 'max-sm:hidden' : ''}
          render={<a href={SOURCE} target="_blank" rel="noreferrer" />}
        >
          GitHub
        </Button>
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
      </span>
    </header>
  );
}
