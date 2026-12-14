'use client';

import { Button } from '@kickoff/ui';
import { useState } from 'react';

/** Copies some text, such as an invite link, and says so for a moment. */
export function CopyButton({ text, label }: { readonly text: string; readonly label: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <Button
      kind="secondary"
      fullWidth
      iconStart={copied ? 'check' : 'copy'}
      aria-live="polite"
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => {
            setCopied(false);
          }, 2000);
        });
      }}
    >
      {copied ? 'Copied' : label}
    </Button>
  );
}
