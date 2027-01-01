import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { MenuButton } from '../shared/menu/index.ts';
import { PackageName } from './package-name.tsx';

export function PackageHeader({ name }: { readonly name: string }) {
  return (
    <Header>
      <MenuButton />
      <HeaderTitle className="md:pl-6">
        <PackageName name={name} />
      </HeaderTitle>
    </Header>
  );
}
