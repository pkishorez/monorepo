import { ChevronsUpDownIcon } from 'lucide-react';
import { Router } from '@kestack/kabuki/react/routing';
import {
  SidebarGroup,
  SidebarLink,
  SidebarSection,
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
import { MenuPanel } from '../shared/menu/index.ts';
import { GROUPS } from '../shared/packages/index.ts';
import { partsIn } from './parts.ts';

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
        {name}
        <ChevronsUpDownIcon aria-hidden className="text-muted-foreground" />
      </MenuTrigger>
      <MenuContent className="min-w-58">
        <MenuRadioGroup
          value={name}
          onValueChange={(next) => push(routes.Package({ name: next }))}
        >
          {GROUPS.map((group) => (
            <MenuGroup key={group.name}>
              <MenuGroupLabel>{group.name}</MenuGroupLabel>
              {group.packages.map((one) => (
                <MenuRadioItem key={one.name} value={one.name}>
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
  const page = route?._tag === 'Package' ? route.child : undefined;
  return (
    <MenuPanel isBeside label={name} top={<PackageSwitcher name={name} />}>
      <SidebarSection title="Start here">
        <SidebarGroup>
          <SidebarLink
            current={page === null}
            render={<Router.Link to={routes.Package({ name })} />}
          >
            Overview
          </SidebarLink>
        </SidebarGroup>
      </SidebarSection>
      {partsIn(name).map((part) => (
        <SidebarSection key={part.name} title={part.name}>
          <SidebarGroup {...(!part.lessons.length && { title: 'To do' })}>
            {part.lessons.map((lesson, i) => (
              <SidebarLink
                key={lesson.id}
                current={page?.params.lesson === lesson.id}
                render={
                  <Router.Link
                    to={routes.Package.Lesson({ name, lesson: lesson.id })}
                  />
                }
              >
                {i + 1}. {lesson.name}
              </SidebarLink>
            ))}
          </SidebarGroup>
        </SidebarSection>
      ))}
    </MenuPanel>
  );
}
