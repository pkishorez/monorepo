import latin from '@fontsource/google-sans/files/google-sans-latin-500-normal.woff2?url';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

/**
 * `auto` follows the page: dark under `.dark`, `data-theme="dark"` or web-platform's `data-ui-theme="dark"`, else light.
 *
 * `contrast` is the other way round, so the button stands out: dark on a light page, light on a dark one.
 */
export type GoogleButtonTheme = 'light' | 'dark' | 'auto' | 'contrast';

/** `default` is Google's 40px, `large` a 52px pill, for the one action of a whole page. */
export type GoogleButtonSize = 'default' | 'large';

/** The only words Google's branding guidelines allow on the button. */
export type GoogleButtonLabel =
  | 'Sign in with Google'
  | 'Continue with Google'
  | 'Sign up with Google';

export interface GoogleButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
> {
  theme?: GoogleButtonTheme;
  label?: GoogleButtonLabel;
  size?: GoogleButtonSize;
  /** Drawn in place of the logo and the label, to say something else while it waits. */
  children?: ReactNode;
}

const css = `
  @font-face {
    font-family: 'Google Button Sans';
    font-style: normal;
    font-weight: 500;
    font-display: swap;
    src: local('Google Sans Medium'), local('GoogleSans-Medium'), url(${latin}) format('woff2');
  }

  .gsi-material-button--light,
  .gsi-material-button--auto,
  .dark .gsi-material-button--contrast,
  [data-theme='dark'] .gsi-material-button--contrast,
  [data-ui-theme='dark'] .gsi-material-button--contrast {
    --gsi-fill: #ffffff;
    --gsi-line: #747775;
    --gsi-text: #1f1f1f;
    --gsi-touched: #303030;
    --gsi-off-fill: #ffffff61;
    --gsi-off-line: #1f1f1f1f;
  }

  .gsi-material-button--dark,
  .gsi-material-button--contrast,
  .dark .gsi-material-button--auto,
  [data-theme='dark'] .gsi-material-button--auto,
  [data-ui-theme='dark'] .gsi-material-button--auto {
    --gsi-fill: #131314;
    --gsi-line: #8e918f;
    --gsi-text: #e3e3e3;
    --gsi-touched: #ffffff;
    --gsi-off-fill: #13131461;
    --gsi-off-line: #8e918f1f;
  }

  .gsi-material-button {
    -webkit-user-select: none;
    user-select: none;
    appearance: none;
    background-color: var(--gsi-fill);
    background-image: none;
    border: 1px solid var(--gsi-line);
    border-radius: 4px;
    box-sizing: border-box;
    color: var(--gsi-text);
    cursor: pointer;
    font-family: 'Google Button Sans', arial, sans-serif;
    font-size: 14px;
    letter-spacing: 0.25px;
    outline: none;
    overflow: hidden;
    padding: 0 12px;
    position: relative;
    text-align: center;
    transition: background-color .218s, border-color .218s, box-shadow .218s;
    vertical-align: middle;
    white-space: nowrap;
    min-width: 183px;
    max-width: 400px;
    height: 40px;
  }

  .gsi-material-button--large {
    border-radius: 26px;
    font-size: 16px;
    height: 52px;
  }

  .gsi-material-button .gsi-material-button-icon {
    height: 20px;
    margin-right: 10px;
    min-width: 20px;
    width: 20px;
  }

  .gsi-material-button .gsi-material-button-content-wrapper {
    align-items: center;
    display: flex;
    height: 100%;
    justify-content: space-between;
    position: relative;
    width: 100%;
  }

  .gsi-material-button--large .gsi-material-button-content-wrapper {
    justify-content: center;
  }

  .gsi-material-button .gsi-material-button-contents {
    flex-grow: 1;
    font-family: 'Google Button Sans', arial, sans-serif;
    font-weight: 500;
    line-height: 20px;
    overflow: hidden;
    text-overflow: ellipsis;
    vertical-align: top;
  }

  .gsi-material-button--large .gsi-material-button-contents {
    flex-grow: 0;
  }

  .gsi-material-button .gsi-material-button-state {
    background-color: var(--gsi-touched);
    transition: opacity .218s;
    inset: 0;
    opacity: 0;
    position: absolute;
  }

  .gsi-material-button:disabled {
    cursor: default;
  }

  .gsi-material-button:disabled:not([aria-busy='true']) {
    background-color: var(--gsi-off-fill);
    border-color: var(--gsi-off-line);
  }

  .gsi-material-button:disabled:not([aria-busy='true']) .gsi-material-button-contents,
  .gsi-material-button:disabled:not([aria-busy='true']) .gsi-material-button-icon {
    opacity: 38%;
  }

  .gsi-material-button:not(:disabled):active .gsi-material-button-state,
  .gsi-material-button:not(:disabled):focus-visible .gsi-material-button-state {
    opacity: 12%;
  }

  .gsi-material-button:not(:disabled):hover {
    box-shadow: 0 1px 2px 0 rgba(60, 64, 67, .30), 0 1px 3px 1px rgba(60, 64, 67, .15);
  }

  .gsi-material-button:not(:disabled):hover .gsi-material-button-state {
    opacity: 8%;
  }
`;

/** Google's "G" in its own colours, the only way its guidelines let it be drawn. */
export const GoogleLogo = () => (
  <svg
    version="1.1"
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 48 48"
    aria-hidden="true"
    style={{ display: 'block' }}
  >
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
    <path fill="none" d="M0 0h48v48H0z" />
  </svg>
);

/**
 * Google's own "Sign in with Google" button, as its branding guidelines draw
 * it.
 *
 * While the page leaves for Google, disable it with `aria-busy`: it keeps its
 * solid look, and no press gets through. Say what happens beside it, or in it
 * with `children`. Place it with `className`; it sets no margin or width.
 */
export function GoogleButton({
  theme = 'light',
  label = 'Sign in with Google',
  size = 'default',
  className,
  children,
  ...props
}: GoogleButtonProps) {
  return (
    <>
      <style>{css}</style>
      <button
        type="button"
        {...props}
        className={`gsi-material-button gsi-material-button--${theme} gsi-material-button--${size} ${className ?? ''}`}
      >
        <div className="gsi-material-button-state" />
        <div className="gsi-material-button-content-wrapper">
          {children ?? (
            <>
              <div className="gsi-material-button-icon">
                <GoogleLogo />
              </div>
              <span className="gsi-material-button-contents">{label}</span>
            </>
          )}
        </div>
      </button>
    </>
  );
}
