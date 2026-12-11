export const openProps = (url: string) =>
  ({ href: url, target: '_blank', rel: 'noopener noreferrer' }) as const;
