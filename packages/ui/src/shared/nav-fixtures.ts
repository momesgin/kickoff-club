// Fake navigation data shared by the nav stories and tests. Not exported from the package.
import type { BottomNavItem } from '../BottomNav/BottomNav.tsx';

export const playerTabs: BottomNavItem[] = [
  { id: 'picks', label: 'My picks', href: '#picks', icon: 'picks' },
  { id: 'results', label: 'Results', href: '#results', icon: 'results' },
  { id: 'table', label: 'Table', href: '#table', icon: 'table' },
];

export const adminTabs: BottomNavItem[] = [
  ...playerTabs,
  { id: 'manage', label: 'Manage', href: '#manage', icon: 'manage' },
];
