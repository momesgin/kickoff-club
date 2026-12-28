import { Divider } from '@kickoff/ui';

import { SettingsLink } from './SettingsLink.tsx';

/** The policy and the terms, at the end of Profile, near the version number (#643). */
export function AboutRows() {
  return (
    <>
      <SettingsLink label="Privacy policy" value="" href="/privacy" />
      <Divider />
      <SettingsLink label="Terms" value="" href="/terms" />
    </>
  );
}
