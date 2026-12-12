import {
  AVATAR_SIZES,
  Avatar,
} from '@kestack/web-platform/ui/components/avatar';
import { Panel, Uses } from '../../../shared/panel/index.ts';

const PICTURE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="%23c2410c"/><circle cx="20" cy="16" r="7" fill="%23fed7aa"/><path d="M6 40c2-9 8-13 14-13s12 4 14 13z" fill="%23fed7aa"/></svg>';

export function Sizes() {
  return (
    <Panel>
      <div className="grid gap-3 sm:grid-cols-2">
        {AVATAR_SIZES.map((size) => (
          <article
            key={size.name}
            className="flex flex-col gap-3 rounded-xl border border-border p-4"
          >
            <div className="flex h-20 items-center justify-center gap-3 rounded-lg bg-muted/50">
              <Avatar name="Ada Lovelace" size={size.name} />
              <Avatar name="Grace Hopper" src={PICTURE} size={size.name} />
              <Avatar
                name="Katherine Johnson"
                src="/missing-picture.png"
                size={size.name}
              />
            </div>
            <div className="space-y-1">
              <h4 className="text-label">
                {size.title}
                <span className="ms-2 font-mono text-caption font-normal text-muted-foreground">
                  {`size="${size.name}"`}
                </span>
              </h4>
              <p className="text-caption text-muted-foreground">{size.what}</p>
            </div>
            <Uses uses={size.uses} />
          </article>
        ))}
      </div>
    </Panel>
  );
}
