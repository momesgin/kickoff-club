'use client';

import { Button } from '@kickoff/ui';

/**
 * Opens WhatsApp with the invite message (#172). A button, not a link: content blockers in
 * phone browsers hide links to WhatsApp (`wa.me`, `whatsapp://`) as "social buttons", so a plain
 * link left an empty space on Invite players. On a phone the app link opens WhatsApp itself in
 * the same tab; on a computer `wa.me` opens WhatsApp Web in a new one.
 */
export function WhatsAppButton({ url, phone }: { readonly url: string; readonly phone: boolean }) {
  return (
    <Button
      kind="outline"
      fullWidth
      iconStart="whatsapp"
      onClick={() => {
        if (phone) window.location.assign(url);
        else window.open(url, '_blank', 'noopener,noreferrer');
      }}
    >
      WhatsApp
    </Button>
  );
}
