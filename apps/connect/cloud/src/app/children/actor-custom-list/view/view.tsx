import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import {
  List,
  ListCaption,
  ListChevron,
  ListDot,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { router } from '../../../logic/shared/index.ts';
import { Failure, RowsSkeleton } from '../../../view/shared/index.ts';
import {
  byComputer,
  type CustomListShape,
  panelOf,
} from '../logic/shared/index.ts';

const FOLDER = '~/.local/share/kestack/connect/<computer>/custom/<name>/';

export function Body(self: ViewPropsOf<typeof CustomListShape>) {
  const panel = panelOf(self);
  return (
    <Page title="Custom plugins">
      {panel._tag === 'Loading' ? (
        <RowsSkeleton rows={3} />
      ) : panel._tag === 'NoComputer' ? (
        <p className="pt-6 text-body text-muted-foreground">
          Custom plugins run on your Computers. Set one up first.
        </p>
      ) : panel._tag === 'Offline' ? (
        <p className="pt-6 text-body text-muted-foreground">
          Your Computers can’t be reached now. Their custom plugins show here
          once one is back.
        </p>
      ) : panel._tag === 'NoneYet' ? (
        <NoneYet />
      ) : (
        byComputer(panel.rows).map(([computerName, rows]) => (
          <ListSection key={computerName} title={computerName}>
            <List aria-label={`Custom plugins on ${computerName}`}>
              {rows.map((row) => (
                <ListItem key={`${row.computer}/${row.plugin}`}>
                  <Router.Link
                    to={router.Custom({
                      computer: row.computer,
                      plugin: row.plugin,
                    })}
                    {...ROW_DATA}
                    className={rowClass({ lines: 2 })}
                  >
                    <ListText>
                      <span className="flex items-baseline gap-2">
                        <ListTitle>{row.title}</ListTitle>
                        <ListDot
                          line="caption"
                          tone={row.tone}
                          className="ml-auto"
                        />
                      </span>
                      <ListCaption>{row.about}</ListCaption>
                      {row.why !== null && (
                        <Failure className="line-clamp-2">{row.why}</Failure>
                      )}
                    </ListText>
                    <ListChevron />
                  </Router.Link>
                </ListItem>
              ))}
            </List>
          </ListSection>
        ))
      )}
    </Page>
  );
}

function NoneYet() {
  return (
    <div className="flex flex-col gap-2 pt-6">
      <p className="text-body">No custom plugins yet.</p>
      <p className="text-body text-muted-foreground">
        A custom plugin is a folder with its <code>manifest.json</code>,{' '}
        <code>plugin.mjs</code> and <code>ui.html</code>. Put one in{' '}
        <code className="break-all">{FOLDER}</code> and it shows here within a
        few seconds.
      </p>
    </div>
  );
}
