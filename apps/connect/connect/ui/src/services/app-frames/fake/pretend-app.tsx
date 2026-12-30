import { GestureProvider } from '@kestack/use-gesture';
import { Header } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';

export function PretendApp({ name }: { readonly name: string }) {
  return (
    <GestureProvider>
      <div className="flex h-full bg-background">
        <Trail align="center">
          <TrailScreen name={name}>
            <Page
              header={
                <Header>
                  <h1 className="min-w-0 flex-1 truncate py-3 pl-3 text-screen md:py-1">
                    {name}
                  </h1>
                </Header>
              }
            >
              <section className="mt-3 flex flex-col gap-1 rounded-card border border-dashed border-foreground/25 p-5">
                <h2 className="text-lede font-semibold">{`${name} opens here`}</h2>
                <p className="text-body text-pretty text-muted-foreground">
                  This stands in for the App while you work on Connect.
                </p>
              </section>
            </Page>
          </TrailScreen>
        </Trail>
      </div>
    </GestureProvider>
  );
}
