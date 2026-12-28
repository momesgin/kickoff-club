'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import type { LinkProps } from '@kickoff/ui';
import type { Route } from 'next';

/**
 * Back from the privacy policy or the terms: to the page the reader came from, which can be the
 * landing page, sign-in or Profile. A tab that opened here, from an email, goes to `href`.
 */
export function LegalBackLink({ href, children, ...props }: LinkProps) {
  const router = useRouter();
  return (
    <Link
      href={href as Route}
      {...props}
      onClick={(event) => {
        if (window.history.length <= 1) return;
        event.preventDefault();
        router.back();
      }}
    >
      {children}
    </Link>
  );
}
