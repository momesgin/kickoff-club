import type { AppPage } from './steps.ts';

/** Elements the scenes look for, by the names people and screen readers see. */

/**
 * The bottom tabs on phones, the top ones on wide screens. Inside the Main navigation, since a
 * league's pages also have a "Leagues" back link.
 */
export const mainTab = (page: AppPage, name: 'My picks' | 'Results' | 'Leagues') =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true });

/** A league's own tabs: Table, Picks, and Manage for its admin. */
export const leagueTab = (page: AppPage, name: 'Table' | 'Picks' | 'Manage') =>
  page.getByRole('link', { name, exact: true });

/** A league in the Leagues list. */
export const leagueRow = (page: AppPage, name: string) =>
  page.getByRole('link', { name: new RegExp(name, 'u') }).first();

export const startButtons = (page: AppPage) =>
  page.getByRole('button', { name: /^Pick a score:/u });
export const plusButtons = (page: AppPage) =>
  page.getByRole('button', { name: /goals, increase$/u });
export const clearButtons = (page: AppPage) => page.getByRole('button', { name: /^Clear pick:/u });

/** The saved picks tracker's count, "3 of 10 saved" or "All 10 saved". */
export const savedCount = (page: AppPage, saved: number, total: number) =>
  page.getByText(
    saved === total ? `All ${String(total)} saved` : `${String(saved)} of ${String(total)} saved`,
  );
