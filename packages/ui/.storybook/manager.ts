import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming';

// Our name in the Storybook sidebar instead of Storybook's logo.
addons.setConfig({
  theme: create({
    base: 'light',
    brandTitle: 'Kickoff Club',
    brandUrl: 'https://github.com/momesgin/kickoff-club',
  }),
});
