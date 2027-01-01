import { Router } from '@kestack/kabuki/react/routing';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { routes } from '../../../routes.ts';
import { MenuButton } from '../shared/menu/index.ts';
import { PackageName } from './package-name.tsx';

export function PackageHeader({ name }: { readonly name: string }) {
  return (
    <Header>
      <MenuButton />
      <HeaderTitle className="md:pl-6">
        <Router.Link
          to={routes.Package({ name })}
          className="flex w-fit rounded-control"
        >
          <PackageName name={name} />
        </Router.Link>
      </HeaderTitle>
    </Header>
  );
}
