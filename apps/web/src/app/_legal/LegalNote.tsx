import Link from 'next/link';

/** What someone agrees to by signing in. Goes under every way to sign in (#643). */
export function LegalNote({ className }: { readonly className?: string | undefined }) {
  return (
    <p className={className}>
      By signing in, you agree to the <Link href="/terms">Terms</Link> and have read the{' '}
      <Link href="/privacy">Privacy policy</Link>.
    </p>
  );
}
