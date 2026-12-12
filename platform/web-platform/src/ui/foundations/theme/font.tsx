import interLatin from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';

/** Preloads Inter's Latin file: put it in the Document's `<head>`, beside `font-inter.css`. */
export function FontPreload() {
  return (
    <link
      rel="preload"
      href={interLatin}
      as="font"
      type="font/woff2"
      crossOrigin=""
    />
  );
}
