/** The parts of `window` that say how the app was opened. */
export interface DisplayWindow {
  readonly matchMedia: (query: string) => { readonly matches: boolean };
  readonly navigator: object;
}

/**
 * Whether the app runs as an installed app, in its own window, not in a browser tab (#53).
 * Browsers say so through the `display-mode` media feature; iOS Safari before 16.4 only through
 * `navigator.standalone`. Browser only.
 */
export const isInstalled = (win: DisplayWindow = window): boolean =>
  win.matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in win.navigator && win.navigator.standalone === true);
