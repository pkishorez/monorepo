import { useEffect, useState } from 'react';
import { Router, useRouter } from '@kestack/kabuki/routing';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from '@kestack/web-platform/ui/components/command';
import { Kbd } from '@kestack/web-platform/ui/components/kbd';
import { SearchIcon } from 'lucide-react';
import { PACKAGES } from '../../shared/index.ts';
import type { Route } from '../../shared/index.ts';
import { docRoute, packageAt } from './package-link.tsx';

/*
 * Search: every docs page of every package by its title, summary and
 * section, the package being read first, in a dialog
 * that ⌘K or Ctrl+K opens from anywhere. Choosing a page follows its link,
 * which the Router catches as it does any click.
 */

const linkId = (key: string) => `search:${key}`;

/**
 * Every word typed must be in the page's title, summary or section; a page
 * whose title has them all comes first. The command menu's own matching is
 * fuzzy, and finds "time" in "Introduction".
 */
const score = (
  page: { readonly label: string; readonly keywords?: ReadonlyArray<string> },
  search: string,
): number => {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const title = page.label.toLowerCase();
  const all = [title, ...(page.keywords ?? [])].join(' ').toLowerCase();
  if (!words.every((word) => all.includes(word))) return 0;
  return words.every((word) => title.includes(word)) ? 1 : 0.5;
};

export function Search() {
  const { route } = useRouter<Route>();
  const here = packageAt(route);
  const packages = [...PACKAGES].sort(
    (a, b) => Number(b.id === here) - Number(a.id === here),
  );
  const [open, setOpen] = useState(false);
  // A key the whole page listens for, added once and taken away on unmount.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setOpen((was) => !was);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const choose = (key: string) => {
    setOpen(false);
    document.getElementById(linkId(key))?.click();
  };
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden h-8 w-44 items-center gap-2 rounded-md border border-border bg-muted/40 px-2.5 text-sm text-muted-foreground hover:text-foreground md:flex xl:w-56"
      >
        <SearchIcon className="size-3.5" />
        <span className="flex-1 text-left">Search docs</span>
        <Kbd keys="mod+k" />
      </button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search docs"
        className="grid size-8 place-items-center rounded-md text-muted-foreground hover:text-foreground md:hidden"
      >
        <SearchIcon className="size-4" />
      </button>
      <CommandDialog
        open={open}
        onOpenChange={setOpen}
        title="Search docs"
        description="Find a page by its title or what it is about."
      >
        <Command filter={score} onAction={choose}>
          <CommandInput
            aria-label="Search docs"
            placeholder="Search the docs…"
          />
          <CommandEmpty>No page matches.</CommandEmpty>
          <CommandList>
            {packages.flatMap((pkg) =>
              pkg.contents.sections.map((section) => (
                <CommandGroup key={`${pkg.id}:${section.title}`}>
                  <CommandGroupLabel>
                    {pkg.name} · {section.title}
                  </CommandGroupLabel>
                  {section.groups
                    .flatMap((group) => group.docs)
                    .map((doc) => {
                      const key = `${pkg.id}:${doc.slug}`;
                      return (
                        <CommandItem
                          key={key}
                          value={key}
                          label={doc.title}
                          keywords={[doc.summary, section.title, pkg.name]}
                        >
                          <Router.Link
                            id={linkId(key)}
                            to={docRoute(pkg.id, doc.slug)}
                            tabIndex={-1}
                            className="pointer-events-none flex min-w-0 flex-1 flex-col py-1"
                          >
                            <span>{doc.title}</span>
                            <span className="truncate text-caption text-muted-foreground">
                              {doc.summary}
                            </span>
                          </Router.Link>
                        </CommandItem>
                      );
                    })}
                </CommandGroup>
              )),
            )}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
