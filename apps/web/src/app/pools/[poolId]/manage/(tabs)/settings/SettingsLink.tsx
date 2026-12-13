'use client';

import { SettingsRow } from '@kickoff/ui';

import { AppLink } from '../../../../../../lib/nav.tsx';

import type { ValueSettingsRowProps } from '@kickoff/ui';

/** A settings row that opens its own page, with `next/link` chosen here (a client component). */
export function SettingsLink(props: Omit<ValueSettingsRowProps, 'control' | 'linkAs'>) {
  return <SettingsRow {...props} control="value" linkAs={AppLink} />;
}
