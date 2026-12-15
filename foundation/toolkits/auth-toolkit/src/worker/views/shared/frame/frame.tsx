import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { shellBrand } from '../../../pages/api/index.ts';
import type { Brand, PageData } from '../../../pages/api/index.ts';
import { cx } from '../ui/index.ts';
import { AccountMenu } from './account-menu.tsx';
import { useRoot } from '../root.ts';
import { ThemeToggle } from './theme.tsx';

const safeColor = (value: string) => value.replace(/[;{}<>\\]/g, '');

export const LOGO_CLASS = 'size-6 shrink-0 rounded-md object-contain';

function BrandMark({ brand }: { brand: Brand }) {
  return brand.logo ? (
    <img
      src={brand.logo}
      alt=""
      width={24}
      height={24}
      className={LOGO_CLASS}
    />
  ) : (
    <span
      aria-hidden="true"
      data-brand-mark=""
      className="grid size-6 shrink-0 select-none place-items-center rounded-md bg-accent text-xs font-semibold text-accent-fg"
    >
      {brand.name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

function RefreshBar({ on }: { on: boolean }) {
  return (
    <>
      <div
        aria-hidden="true"
        data-on={on || undefined}
        className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden opacity-0 transition-opacity duration-150 ease-out data-on:opacity-100 data-on:delay-300 data-on:duration-200 motion-reduce:transition-none"
      >
        <div className="h-full w-1/3 bg-accent motion-safe:animate-refresh motion-reduce:w-full motion-reduce:opacity-40" />
      </div>
      <span role="status" className="sr-only">
        {on ? 'Updating this page' : ''}
      </span>
    </>
  );
}

const bar = 'mx-auto w-full max-w-[688px] px-4 sm:px-6';

const UNNAMED: Brand = { name: '', logo: null, accent: null };

export function Frame({
  data,
  title,
  layout = 'task',
  waited = false,
  refreshing = false,
  children,
}: {
  data: PageData | null;
  title: string;
  layout?: 'account' | 'task';
  waited?: boolean;
  refreshing?: boolean;
  children: ReactNode;
}) {
  const root = useRoot();
  const still = useReducedMotion();
  if (data) root.last.current = data;
  const chrome = data ?? root.last.current;
  const switching = root.switching?.shown === true;
  const brand = chrome?.brand ?? shellBrand();
  const active = data?.accounts.list.find(
    (account) => account.id === data.accounts.active,
  );
  return (
    <div className="flex min-h-svh flex-col">
      <title>{brand ? `${title} · ${brand.name}` : title}</title>
      {brand?.logo ? <link rel="icon" href={brand.logo} /> : null}
      {brand?.accent ? (
        <style>{`:root{--brand-accent:${safeColor(brand.accent)}}`}</style>
      ) : null}
      <RefreshBar on={refreshing} />
      <header
        className={cx(bar, 'flex h-16 items-center justify-between gap-4')}
      >
        <a
          href="/"
          data-brand=""
          className={cx(
            '-mx-1.5 flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg px-1.5 font-medium',
            !brand && 'invisible',
          )}
        >
          <BrandMark brand={brand ?? UNNAMED} />
          <span data-brand-name="" className="truncate">
            {brand?.name}
          </span>
        </a>
        <div className="flex shrink-0 items-center gap-2">
          {chrome ? (
            <ThemeToggle
              saved={chrome.theme}
              cookieDomain={chrome.cookieDomain}
            />
          ) : null}
          {active || (!data && chrome?.accounts.active) ? (
            <div className="grid size-11 place-items-center">
              {data && active ? (
                <AccountMenu
                  active={active}
                  accounts={data.accounts.list}
                  maxAccounts={data.maxAccounts}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </header>
      <main
        inert={switching}
        aria-busy={switching ? true : undefined}
        className={cx(
          'mx-auto w-full flex-1 px-4 pt-8 pb-16 transition-opacity duration-150 ease-out sm:px-6 sm:pt-14 motion-reduce:transition-none',
          layout === 'account' ? 'max-w-[688px]' : 'max-w-[448px]',
          switching && 'opacity-50',
        )}
      >
        <motion.div
          initial={waited && !still ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
