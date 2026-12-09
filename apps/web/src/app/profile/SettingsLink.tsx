'use client';

import { SettingsRow } from '@kickoff/ui';

import { AppLink } from '../../lib/nav.tsx';

import type { ValueSettingsRowProps } from '@kickoff/ui';

/**
 * A settings row that opens its own page. SettingsRow is a client component, and a server page
 * can't hand it the `next/link` component as a prop, so the link is chosen here instead.
 */
export function SettingsLink(props: Omit<ValueSettingsRowProps, 'control' | 'linkAs'>) {
  return <SettingsRow {...props} control="value" linkAs={AppLink} />;
}
