import { Frame } from '../shared/index.ts';

export function Checking({ online }: { readonly online: boolean }) {
  return online ? (
    <Frame logo="busy">
      <p
        role="status"
        className="animate-arrive text-body text-muted-foreground motion-reduce:animate-none"
      >
        Checking who’s signed in…
      </p>
    </Frame>
  ) : (
    <Frame logo="offline">
      <div role="status" className="flex flex-col gap-1">
        <p className="text-body">You’re offline</p>
        <p className="text-body text-pretty text-muted-foreground">
          Connect opens by itself once you’re back online.
        </p>
      </div>
    </Frame>
  );
}
