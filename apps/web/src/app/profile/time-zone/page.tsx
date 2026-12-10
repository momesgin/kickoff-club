import { timeZoneOptions } from '../../../lib/onboarding/time-zones.ts';
import { supportedTimeZones } from '../../../lib/onboarding/validate.ts';
import { ProfileShell } from '../ProfileShell.tsx';
import { loadSubpage } from '../subpage.ts';
import { TimeZoneForm } from './TimeZoneForm.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Time zone' };

export default async function TimeZonePage() {
  const { user, switcher } = await loadSubpage();
  return (
    <ProfileShell
      user={user}
      switcher={switcher}
      title="Time zone"
      backHref="/profile"
      backLabel="Back to Profile"
    >
      <TimeZoneForm
        current={user.timeZone}
        timeZones={timeZoneOptions(supportedTimeZones(), new Date())}
      />
    </ProfileShell>
  );
}
