import type { ComponentType, ReactNode } from 'react';

/** The props a navigation link receives. Next.js `Link` accepts all of them. */
export interface LinkProps {
  href: string;
  className?: string;
  'aria-current'?: 'page';
  'aria-label'?: string;
  children: ReactNode;
}

/**
 * The element nav components render for links. `@kickoff/ui` doesn't depend on Next.js, so the
 * app passes `next/link` here to get client-side navigation; stories and tests use a plain `<a>`.
 */
export type LinkComponent = ComponentType<LinkProps>;

/** A plain anchor: the default when no link component is given. */
export function PlainLink({ children, ...props }: LinkProps) {
  return <a {...props}>{children}</a>;
}

/** One destination in a nav bar. `id` is matched against the component's `active` prop. */
export interface NavItem<Id extends string = string> {
  id: Id;
  label: string;
  href: string;
}
