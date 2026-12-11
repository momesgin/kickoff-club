import { DocsContainer } from '@storybook/addon-docs/blocks';
import { useEffect, useState } from 'react';
import { themes } from 'storybook/theming';

import type { DocsContainerProps } from '@storybook/addon-docs/blocks';
import type { PropsWithChildren } from 'react';

type Mode = 'light' | 'dark';

/** The theme decorator writes `data-theme` on <html>; Docs pages follow the same switch. */
function readMode(): Mode {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/**
 * Docs pages use Storybook's own theme for the page, headings and the props table, which is
 * light unless told otherwise. This container swaps it to the dark theme whenever the toolbar's
 * theme is Dark, so labels stay readable (#135).
 */
export function ThemedDocsContainer(props: PropsWithChildren<DocsContainerProps>) {
  const [mode, setMode] = useState<Mode>(readMode);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setMode(readMode());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => {
      observer.disconnect();
    };
  }, []);

  return <DocsContainer {...props} theme={mode === 'dark' ? themes.dark : themes.light} />;
}
