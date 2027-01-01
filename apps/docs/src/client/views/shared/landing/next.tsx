import { Router } from '@kestack/kabuki/react/routing';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { routes } from '../../../../routes.ts';
import { LINK } from './link.ts';
import { PARTS } from './parts.ts';
import { Section } from './section.tsx';

export function Next({
  name,
  install,
  hasBigPicture,
}: {
  readonly name: string;
  readonly install: string | undefined;
  readonly hasBigPicture: boolean;
}) {
  return (
    <Section title="Where to go next">
      {install !== undefined && (
        <div className="flex items-center justify-between gap-2 rounded-control bg-foreground/5 py-1 pr-1 pl-4">
          <code className="overflow-x-auto font-mono text-caption whitespace-nowrap text-foreground">
            {install}
          </code>
          <CopyButton text={install} label="Copy the command" />
        </div>
      )}
      <ul>
        {PARTS.map(({ id, name: part, says }) => (
          <li
            key={id}
            className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-foreground/12 py-3"
          >
            {id === 'big-picture' && hasBigPicture ? (
              <Router.Link
                to={routes.Package.BigPicture({ name })}
                className={`${LINK} font-medium`}
              >
                {part}
              </Router.Link>
            ) : (
              <span>{part}</span>
            )}
            <span className="text-label font-normal text-muted-foreground">
              {id === 'big-picture' && hasBigPicture ? says : 'Coming soon'}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
