import { TerminalIcon } from 'lucide-react';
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
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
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
      <h2 className="text-screen">Start here</h2>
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
        {install !== undefined && (
          <ListItem divider="glyph">
            <div className={rowClass({ lines: 2, press: false })}>
              <ListGlyph>
                <TerminalIcon aria-hidden />
              </ListGlyph>
              <ListText>
                <ListTitle>Install it</ListTitle>
                <code className="font-mono text-caption text-muted-foreground">
                  {install}
                </code>
              </ListText>
              <CopyButton text={install} label="Copy the command" />
            </div>
          </ListItem>
        )}
      </List>
    </section>
  );
}
