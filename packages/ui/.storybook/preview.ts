import '@kickoff/tokens/tokens.css';
import './preview.css';

import { withThemeByDataAttribute } from '@storybook/addon-themes';

import { ThemedDocsContainer } from './ThemedDocsContainer.tsx';

import type { Preview } from '@storybook/react-vite';

const preview: Preview = {
  decorators: [
    // Sets data-theme on <html>, the same switch the web app uses, so the token CSS
    // swaps between the light and dark values.
    withThemeByDataAttribute({
      themes: { Light: 'light', Dark: 'dark' },
      defaultTheme: 'Light',
      attributeName: 'data-theme',
    }),
  ],
  parameters: {
    layout: 'padded',
    // An accessibility violation fails the story's test, in Storybook and in CI.
    a11y: { test: 'error' },
    // The page colour comes from the theme, so Storybook's own background picker would only
    // show combinations the app never has.
    backgrounds: { disable: true },
    // Docs pages follow the toolbar theme too, not only the stories on them.
    docs: { container: ThemedDocsContainer },
    viewport: {
      options: {
        phone: { name: 'Phone (390)', styles: { width: '390px', height: '844px' }, type: 'mobile' },
        narrow: {
          name: 'Narrow phone (320)',
          styles: { width: '320px', height: '640px' },
          type: 'mobile',
        },
        desktop: {
          name: 'Desktop (1280)',
          styles: { width: '1280px', height: '800px' },
          type: 'desktop',
        },
      },
    },
  },
  tags: ['autodocs'],
};

export default preview;
