import { Router } from '@kestack/kabuki/react/routing';
import { routes } from '../../../routes.ts';
import { column, link } from '../shared/index.ts';

export function NotFound({ path }: { readonly path: string }) {
  return (
    <main className={`${column} py-24`}>
      <h1 className="text-2xl font-semibold">Nothing here</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        No page at <code className="font-mono text-foreground">{path}</code>.{' '}
        <Router.Link to={routes.Home()} className={link}>
          Go home
        </Router.Link>
      </p>
    </main>
  );
}
