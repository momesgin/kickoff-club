import { AppHeader } from '@kickoff/ui';
import Link from 'next/link';

import { LAST_UPDATED } from './details.ts';
import styles from './legal.module.css';
import { LegalBackLink } from './LegalBackLink.tsx';

import type { Route } from 'next';
import type { ReactNode } from 'react';

interface LegalPageProps {
  readonly title: string;
  /** The other of the two pages. */
  readonly other: { readonly label: string; readonly href: Route };
  readonly children: ReactNode;
}

/** The frame of the privacy policy and the terms: a title, the date and one readable column. */
export function LegalPage({ title, other, children }: LegalPageProps) {
  return (
    <div className={styles.screen}>
      <AppHeader variant="back" title={title} backHref="/" linkAs={LegalBackLink} />
      <main className={styles.main}>
        <p className={styles.muted}>Last updated: {LAST_UPDATED}</p>
        {children}
        <p>
          Read also: <Link href={other.href}>{other.label}</Link>
        </p>
      </main>
    </div>
  );
}

/**
 * Instead of either page, when this copy of the app has no owner in its settings. Emails link to
 * the policy, so the page still opens.
 */
export function MissingLegalPage({
  title,
  what,
}: {
  readonly title: string;
  readonly what: string;
}) {
  return (
    <div className={styles.screen}>
      <AppHeader variant="back" title={title} backHref="/" linkAs={LegalBackLink} />
      <main className={styles.main}>
        <p>The person who runs this copy of Kickoff Club hasn’t added {what} yet.</p>
        <p className={styles.muted}>
          Is that you? See “Privacy policy and terms” in docs/deployment.md.
        </p>
      </main>
    </div>
  );
}

export function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function Contact({ email }: { readonly email: string }) {
  return <a href={`mailto:${email}`}>{email}</a>;
}

interface Fact {
  readonly name: string;
  /** One line per label, in the same order. */
  readonly values: readonly string[];
}

/**
 * What would be a table with three columns, as a list: it stays readable on the narrowest phone,
 * and a screen reader hears each label with its value.
 */
export function Facts({
  labels,
  facts,
}: {
  readonly labels: readonly string[];
  readonly facts: readonly Fact[];
}) {
  return (
    <ul className={styles.facts}>
      {facts.map(({ name, values }) => (
        <li key={name}>
          <strong>{name}</strong>
          {labels.map((label, index) => (
            <p key={label}>
              <span className={styles.muted}>{label}:</span> {values[index]}
            </p>
          ))}
        </li>
      ))}
    </ul>
  );
}
