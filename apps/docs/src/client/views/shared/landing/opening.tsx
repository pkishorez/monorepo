import { Router } from '@kestack/kabuki/react/routing';
import { routes } from '../../../../routes.ts';
import { LINK } from './link.ts';

export function Opening({
  name,
  title,
  says,
  minutes,
  hasBigPicture,
}: {
  readonly name: string;
  readonly title: string;
  readonly says: string;
  readonly minutes: number | undefined;
  readonly hasBigPicture: boolean;
}) {
  return (
    <header>
      <h2 className="text-[2rem] leading-[1.15] font-semibold tracking-[-0.025em] text-balance text-foreground @2xl/page:text-[2.5rem]">
        {title}
      </h2>
      {minutes !== undefined && (
        <p className="pt-3 text-label font-normal text-muted-foreground">
          {minutes} minute read
          {hasBigPicture && (
            <>
              {', or '}
              <Router.Link
                to={routes.Package.BigPicture({ name })}
                className={`${LINK} -my-3 inline-block py-3`}
              >
                watch the big picture
              </Router.Link>
            </>
          )}
        </p>
      )}
      <p className="pt-8">{says}</p>
    </header>
  );
}
