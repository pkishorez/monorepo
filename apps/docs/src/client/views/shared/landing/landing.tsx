import type { Package } from '../packages/index.ts';
import { Claims, Extras } from './claims.tsx';
import { Fits } from './fits.tsx';
import { Opening } from './opening.tsx';
import type { Pitch } from './pitch.ts';
import { StartHere } from './start-here.tsx';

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
    <div className="flex flex-col gap-24 pt-10 pb-16 @2xl/page:gap-32 @2xl/page:pt-14">
      {pitch ? (
        <>
          <Opening
            name={name}
            title={pitch.title}
            says={pitch.says}
            install={pitch.install}
            hasBigPicture={hasBigPicture}
          >
            <pitch.Scene />
          </Opening>
          <Claims claims={pitch.claims} />
          <Extras extras={pitch.extras} />
          <Fits goodFor={pitch.goodFor} notFor={pitch.notFor} />
        </>
      ) : (
        <Opening name={name} title={about} hasBigPicture={hasBigPicture} />
      )}
      <StartHere name={name} hasBigPicture={hasBigPicture} />
    </div>
  );
}
