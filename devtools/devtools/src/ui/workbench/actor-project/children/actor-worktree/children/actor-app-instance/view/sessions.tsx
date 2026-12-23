import { Router } from '@kestack/kabuki/react/routing';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  KindIcon,
  StatusDot,
} from '../../../../../../../actor-app/view/shared/index.js';
import { routes } from '../../../../../../../routes.js';
import type { InstanceSession } from '../shared/index.js';

export function Sessions({
  sessions,
}: {
  readonly sessions: ReadonlyArray<InstanceSession>;
}) {
  if (sessions.length === 0) return null;
  return (
    <ListSection title="Kabuki Sessions" className="mt-0">
      <List navigable>
        {sessions.map(({ name, title, kind, status, caption, label }) => (
          <ListItem key={name} divider="dot">
            <Router.Link
              {...ROW_DATA}
              to={routes.KabukiApp({ name })}
              aria-label={label}
              className={rowClass({ lines: 2 })}
            >
              <KindIcon kind={kind} />
              <ListText>
                <ListTitle>{title}</ListTitle>
                <ListCaption>{caption}</ListCaption>
              </ListText>
              <StatusDot status={status} className="size-2" />
              <ListChevron />
            </Router.Link>
          </ListItem>
        ))}
      </List>
    </ListSection>
  );
}
