import { ChevronsUpDownIcon, HouseIcon } from 'lucide-react';
import { Mark } from '@kestack/brand/react';
import { Router } from '@kestack/kabuki/react/routing';
import { SidebarLink } from '@kestack/web-platform/ui/blocks/sidebar';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { routes } from '../../../routes.ts';
import { MenuPanel } from '../shared/menu/index.ts';
import { GROUPS } from '../shared/packages/index.ts';
import { hasBigPicture } from './big-pictures.ts';
import { PARTS } from '../shared/landing/index.ts';
import { PackageName } from './package-name.tsx';

function PackageSwitcher({ name }: { readonly name: string }) {
  const { push } = Router.useRouter<typeof routes>();
  return (
    <Menu>
      <MenuTrigger
        aria-label={`Package: ${name}`}
        render={
          <Button
            variant="secondary"
            className="w-full [&>span]:w-full [&>span]:justify-between"
          />
        }
      >
        <PackageName name={name} />
        <ChevronsUpDownIcon aria-hidden className="text-muted-foreground" />
      </MenuTrigger>
      <MenuContent className="min-w-(--anchor-width)">
        <MenuRadioGroup
          value={name}
          onValueChange={(next) => push(routes.Package({ name: next }))}
        >
          {GROUPS.map((group) => (
            <MenuGroup key={group.name}>
              <MenuGroupLabel>{group.name}</MenuGroupLabel>
              {group.packages.map((one) => (
                <MenuRadioItem key={one.name} value={one.name}>
                  <Mark id={one.name} className="size-6 shrink-0" />
                  {one.name}
                </MenuRadioItem>
              ))}
            </MenuGroup>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

export function PackageMenu({ name }: { readonly name: string }) {
  const { route } = Router.useRouter<typeof routes>();
  const isInBigPicture =
    route?._tag === 'Package' && route.child?._tag === 'BigPicture';
  return (
    <MenuPanel isBeside label={name} top={<PackageSwitcher name={name} />}>
      <ul className="flex flex-col gap-0.5 [&>li]:flex">
        <SidebarLink
          current={route?._tag === 'Package' && !isInBigPicture}
          render={<Router.Link to={routes.Package({ name })} />}
          className="mr-1 flex flex-1 items-center gap-2.5"
        >
          <HouseIcon aria-hidden className="size-4 shrink-0" />
          Home
        </SidebarLink>
        {PARTS.map(({ id, name: part, Icon }) => {
          const isMade = id === 'big-picture' && hasBigPicture(name);
          return (
            <SidebarLink
              key={id}
              current={id === 'big-picture' && isInBigPicture}
              render={
                isMade ? (
                  <Router.Link to={routes.Package.BigPicture({ name })} />
                ) : (
                  <button type="button" disabled />
                )
              }
              className={`mr-1 flex flex-1 items-center gap-2.5 ${isMade ? '' : 'pointer-events-none'}`}
            >
              <Icon aria-hidden className="size-4 shrink-0" />
              {part}
              {!isMade && (
                <span className="ml-auto">
                  <Badge>Soon</Badge>
                </span>
              )}
            </SidebarLink>
          );
        })}
      </ul>
    </MenuPanel>
  );
}
