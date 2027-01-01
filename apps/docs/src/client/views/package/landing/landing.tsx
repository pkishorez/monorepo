import { CheckIcon, PlayIcon, XIcon } from 'lucide-react';
import { Router } from '@kestack/kabuki/react/routing';
import {
  List,
  ListCheck,
  ListItem,
  ListText,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { routes } from '../../../../routes.ts';
import { Still } from '../../shared/big-picture/index.ts';
import type { Package } from '../../shared/packages/index.ts';
import type { Pitch } from './pitch.ts';
import { StartHere } from './start-here.tsx';

function Opening({
  title,
  says,
  name,
  hasBigPicture,
}: {
  readonly title: string;
  readonly says?: string;
  readonly name: string;
  readonly hasBigPicture: boolean;
}) {
  return (
    <div className="flex flex-col items-start gap-4">
      <h2 className="text-title text-balance @2xl/page:text-display">
        {title}
      </h2>
      {says !== undefined && (
        <p className="max-w-md text-lede text-pretty text-muted-foreground">
          {says}
        </p>
      )}
      {hasBigPicture && (
        <Button
          className="mt-4"
          render={<Router.Link to={routes.Package.BigPicture({ name })} />}
        >
          <PlayIcon aria-hidden />
          Play the big picture
        </Button>
      )}
    </div>
  );
}

function Gains({ gains }: Pick<Pitch, 'gains'>) {
  return (
    <section className="flex flex-col gap-6">
      <h2 className="text-screen">What you get</h2>
      <ul className="grid gap-4 @2xl/page:grid-cols-2">
        {gains.map(({ title, says, picture }) => (
          <li
            key={title}
            className="flex flex-col rounded-card bg-card p-5 ring-(length:--hairline) ring-border"
          >
            <div aria-hidden className="mx-auto aspect-5/4 w-full max-w-sm">
              <Still {...picture} />
            </div>
            <h3 className="pt-5 text-lede font-semibold">{title}</h3>
            <p className="pt-1 text-body text-pretty text-muted-foreground">
              {says}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Fits({
  title,
  Icon,
  all,
}: {
  readonly title: string;
  readonly Icon: typeof CheckIcon;
  readonly all: readonly string[];
}) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lede font-semibold">{title}</h2>
      <List card>
        {all.map((one) => (
          <ListItem key={one} divider="check">
            <div className={rowClass({ press: false })}>
              <ListCheck>
                <Icon aria-hidden className="size-4 text-muted-foreground" />
              </ListCheck>
              <ListText>
                <span className="text-control">{one}</span>
              </ListText>
            </div>
          </ListItem>
        ))}
      </List>
    </section>
  );
}

export function Landing({
  shown: { name, about },
  pitch,
  hasBigPicture,
}: {
  readonly shown: Package;
  readonly pitch: Pitch | undefined;
  readonly hasBigPicture: boolean;
}) {
  return (
    <div className="flex flex-col gap-16 pt-8 pb-10 @2xl/page:gap-20 @2xl/page:pt-16">
      {pitch ? (
        <>
          <div className="grid items-center gap-10 @3xl/page:grid-cols-2">
            <Opening
              name={name}
              title={pitch.title}
              says={pitch.says}
              hasBigPicture={hasBigPicture}
            />
            <div aria-hidden className="aspect-5/4 w-full">
              <Still {...pitch.picture} />
            </div>
          </div>
          <Gains gains={pitch.gains} />
          <div className="grid gap-8 @2xl/page:grid-cols-2 @2xl/page:gap-4">
            <Fits title="Good for" Icon={CheckIcon} all={pitch.goodFor} />
            <Fits title="Not for" Icon={XIcon} all={pitch.notFor} />
          </div>
        </>
      ) : (
        <Opening name={name} title={about} hasBigPicture={hasBigPicture} />
      )}
      <StartHere
        name={name}
        install={pitch?.install}
        hasBigPicture={hasBigPicture}
      />
    </div>
  );
}
