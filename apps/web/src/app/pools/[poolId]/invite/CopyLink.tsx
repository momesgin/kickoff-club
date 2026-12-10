'use client';

import { Button } from '@kickoff/ui';
import { useState } from 'react';

/** Copies the invite link, and says so for a moment. */
export function CopyLink({ link }: { readonly link: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <Button
      kind="secondary"
      fullWidth
      iconStart={copied ? 'check' : undefined}
      aria-live="polite"
      onClick={() => {
        void navigator.clipboard.writeText(link).then(() => {
          setCopied(true);
          setTimeout(() => {
            setCopied(false);
          }, 2000);
        });
      }}
    >
      {copied ? 'Copied' : 'Copy link'}
    </Button>
  );
}
