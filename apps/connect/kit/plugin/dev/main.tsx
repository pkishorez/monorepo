import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { connect, KabukiDevtools } from '@kestack/devtools-kabuki/app';
import { View } from '@kestack/kabuki/react';
import type { Instance } from '@kestack/kabuki/types';
import { allStories, oneStories } from '@kestack/connect-plugin-ui/testing';
import { BooksPlugin } from '../src/tests/books.ts';
import { Books, Library, Shelf, worldOf } from '../src/tests/books-page.ts';
import { PageShell, Plugin } from '../src/ui.ts';
import './styles.css';

const booksOf = ({ value }: Instance<typeof Shelf>['data']['books']) =>
  value._tag === 'Pending' ? [] : (value.value ?? []);

const ShelfView = View.make(Shelf, ({ data, props }) => (
  <PageShell>
    <ul className="flex flex-col py-2">
      {booksOf(data.books).map(({ id, title, read }) => (
        <li key={id} className="flex justify-between py-3 text-body">
          <span>{title}</span>
          <span className="text-muted-foreground">
            {read ? 'Read' : props.computer.name}
          </span>
        </li>
      ))}
    </ul>
  </PageShell>
));

const LibraryView = View.make(Library, ({ props }) => (
  <PageShell>
    <ul className="flex flex-col py-2">
      {props.computers.map(({ id, name, reachable, trouble }) => (
        <li key={id} className="flex justify-between py-3 text-body">
          <span>{name}</span>
          <span className="text-muted-foreground">
            {reachable ? 'Online' : (trouble?.text ?? 'Away')}
          </span>
        </li>
      ))}
    </ul>
  </PageShell>
));

const all = new URLSearchParams(location.search).get('shows') === 'all';

const page = all
  ? Plugin.ui(BooksPlugin, LibraryView, { shows: 'all', collections: [Books] })
  : Plugin.ui(BooksPlugin, ShelfView, { shows: 'one', collections: [Books] });

const world = worldOf(
  all ? allStories(page.Page.actor) : oneStories(page.Page.actor),
);

const given = () => Promise.resolve(world);

const App = View.app(page.Page, {
  name: all ? 'connect-kit-all' : 'connect-kit',
  layer: world.layer,
  attach: [connect({ world: given })],
});

function Playground() {
  return (
    <KabukiDevtools
      runtime={App.useRuntime()}
      world={given}
      storageKey="connect-kit:devtools"
    >
      <div className="h-full">
        <App />
      </div>
    </KabukiDevtools>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Playground />
  </StrictMode>,
);
