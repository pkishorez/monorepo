/** Where a family or a role is used, as a row of chips. */
export function Uses({ uses }: { readonly uses: ReadonlyArray<string> }) {
  return (
    <ul aria-label="Used for" className="flex flex-wrap gap-1.5">
      {uses.map((use) => (
        <li
          key={use}
          className="rounded-full border border-border px-2 py-0.5 text-caption text-foreground/80"
        >
          {use}
        </li>
      ))}
    </ul>
  );
}
