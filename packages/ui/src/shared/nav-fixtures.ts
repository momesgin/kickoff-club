// Fake navigation data shared by the nav stories and tests. Not exported from the package.
import type { BottomNavItem } from '../BottomNav/BottomNav.tsx';

/** The app's three main tabs: the same for every player, whatever leagues they are in. */
export const mainTabs: BottomNavItem[] = [
  { id: 'picks', label: 'My picks', href: '#picks', icon: 'picks' },
  { id: 'results', label: 'Results', href: '#results', icon: 'results' },
  { id: 'leagues', label: 'Leagues', href: '#leagues', icon: 'table' },
];
