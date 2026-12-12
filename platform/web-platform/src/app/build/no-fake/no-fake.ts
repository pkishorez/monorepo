export const FAKE_MARK = 'kestack-fake';

type Output =
  | { readonly type: 'chunk'; readonly fileName: string; readonly code: string }
  | { readonly type: 'asset'; readonly fileName: string };

export const carryingFake = (
  bundle: Record<string, Output>,
): ReadonlyArray<string> =>
  Object.values(bundle)
    .filter((file) => file.type === 'chunk' && file.code.includes(FAKE_MARK))
    .map(({ fileName }) => fileName);

export const noFake = () => ({
  name: '@kestack/web-platform:no-fake',
  generateBundle(
    this: { error: (message: string) => never },
    _options: unknown,
    bundle: Record<string, Output>,
  ) {
    const files = carryingFake(bundle);
    if (files.length > 0)
      this.error(
        `${files.join(', ')} carr${files.length === 1 ? 'ies' : 'y'} a fake (${FAKE_MARK}), where anyone may sign in and nothing is real. Only fake mode may; a production build never does.`,
      );
  },
});
