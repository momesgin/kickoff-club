import Link from 'next/link';

import { legalOwner } from './owner.ts';

/** What someone agrees to by signing in. Goes under every way to sign in (#643). Nothing without a policy. */
export function LegalNote({ className }: { readonly className?: string | undefined }) {
  if (!legalOwner()) return null;
  return (
    <p className={className}>
      By signing in, you agree to the <Link href="/terms">Terms</Link> and have read the{' '}
      <Link href="/privacy">Privacy policy</Link>.
    </p>
  );
}
