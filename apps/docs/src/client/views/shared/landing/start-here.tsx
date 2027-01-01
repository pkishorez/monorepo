import { Router } from '@kestack/kabuki/react/routing';
import {
  List,
  ListCaption,
  ListChevron,
  ListGlyph,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { routes } from '../../../../routes.ts';
import { PARTS } from './parts.ts';

export function StartHere({
  name,
  install,
  hasBigPicture,
}: {
  readonly name: string;
  readonly install: string | undefined;
  readonly hasBigPicture: boolean;
}) {
  return (
    <section className="flex flex-col gap-6">
      <h3 className="text-screen @2xl/page:text-title">Where to go next</h3>
      {install !== undefined && (
        <div className="flex items-center justify-between gap-2 rounded-card bg-foreground/5 py-1.5 pr-1.5 pl-4">
          <code className="overflow-x-auto font-mono text-label font-normal whitespace-nowrap">
            {install}
          </code>
          <CopyButton text={install} label="Copy the command" />
        </div>
      )}
      <List card>
        {PARTS.map(({ id, name: title, says, Icon }) => {
          const isMade = id === 'big-picture' && hasBigPicture;
          const row = (
            <>
              <ListGlyph>
                <Icon aria-hidden />
              </ListGlyph>
              <ListText>
                <ListTitle>{title}</ListTitle>
                <ListCaption>{says}</ListCaption>
              </ListText>
              {isMade ? <ListChevron /> : <Badge>Soon</Badge>}
            </>
          );
          return (
            <ListItem key={id} divider="glyph">
              {isMade ? (
                <Router.Link
                  {...ROW_DATA}
                  to={routes.Package.BigPicture({ name })}
                  className={rowClass({ lines: 2 })}
                >
                  {row}
                </Router.Link>
              ) : (
                <div className={rowClass({ lines: 2, press: false })}>
                  {row}
                </div>
              )}
            </ListItem>
          );
        })}
      </List>
    </section>
  );
}
