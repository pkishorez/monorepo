import { ChevronsUpDownIcon } from 'lucide-react';
import { Mark } from '@kestack/brand/react';
import { Router } from '@kestack/kabuki/react/routing';
import {
  SidebarGroup,
  SidebarLink,
  SidebarSection,
  useSidebarState,
} from '@kestack/web-platform/ui/blocks/sidebar';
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
import { TopicList, useRoom } from '../shared/big-picture/index.ts';
import { MenuPanel } from '../shared/menu/index.ts';
import { GROUPS, PACKAGES } from '../shared/packages/index.ts';
import { hasBigPicture } from './big-pictures.ts';

function PackageSwitcher({ name }: { readonly name: string }) {
  const { push } = Router.useRouter<typeof routes>();
  const shown = PACKAGES.find((one) => one.name === name);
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
        <span className="flex items-center gap-2.5">
          {shown && <Mark id={shown.name} className="size-6 shrink-0" />}
          {name}
        </span>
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

function BigPictureTopics({ name }: { readonly name: string }) {
  const { push } = Router.useRouter<typeof routes>();
  const { setOpen } = useSidebarState();
  const { player } = useRoom();
  return (
    <section aria-label="Big picture" className="flex flex-col gap-1">
      <h2 className="px-2 text-label font-semibold">Big picture</h2>
      <TopicList
        onPick={(topic) => {
          player.startAt(topic);
          setOpen(false);
          void push(routes.Package.BigPicture({ name }));
        }}
      />
    </section>
  );
}

export function PackageMenu({ name }: { readonly name: string }) {
  const { route } = Router.useRouter<typeof routes>();
  const isLanding = route?._tag === 'Package' && route.child === null;
  return (
    <MenuPanel isBeside label={name} top={<PackageSwitcher name={name} />}>
      <SidebarSection title="Start here">
        <SidebarGroup>
          <SidebarLink
            current={isLanding}
            render={<Router.Link to={routes.Package({ name })} />}
          >
            Overview
          </SidebarLink>
        </SidebarGroup>
      </SidebarSection>
      {hasBigPicture(name) && <BigPictureTopics name={name} />}
    </MenuPanel>
  );
}
