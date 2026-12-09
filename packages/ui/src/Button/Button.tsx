import { Icon } from '../Icon/Icon.tsx';
import styles from './Button.module.css';

import type { IconName } from '../Icon/icons.ts';
import type { ComponentPropsWithRef, MouseEvent, ReactNode } from 'react';

export type ButtonKind = 'primary' | 'secondary' | 'outline' | 'outline-on-dark' | 'neutral';

interface ButtonOwnProps {
  /** The Penpot `Kind`. `outline-on-dark` sits on the dark header; `neutral` is the quiet one. */
  kind?: ButtonKind;
  /** Shows a spinner, announces the button as busy and ignores clicks until it is done. */
  loading?: boolean;
  /** Stretch to the width of the container, as in forms and bottom bars. */
  fullWidth?: boolean;
  iconStart?: IconName;
  iconEnd?: IconName;
  children: ReactNode;
}

type AsButton = ButtonOwnProps &
  Omit<ComponentPropsWithRef<'button'>, keyof ButtonOwnProps> & { href?: undefined };

type AsLink = ButtonOwnProps &
  Omit<ComponentPropsWithRef<'a'>, keyof ButtonOwnProps> & {
    /** With an `href` the button renders as a link, for navigation. */
    href: string;
    /** A link has no disabled state in HTML; this one is announced and inert while disabled. */
    disabled?: boolean;
  };

export type ButtonProps = AsButton | AsLink;

const kindClass: Record<ButtonKind, string | undefined> = {
  primary: styles.primary,
  secondary: styles.secondary,
  outline: styles.outline,
  'outline-on-dark': styles.outlineOnDark,
  neutral: styles.neutral,
};

/**
 * The class names of a button, for framework links that must render their own element, such as
 * Next.js `<Link className={buttonClassName({ kind: 'primary' })}>`.
 */
export function buttonClassName({
  kind = 'primary',
  fullWidth = false,
  className,
}: { kind?: ButtonKind; fullWidth?: boolean; className?: string | undefined } = {}): string {
  return [styles.button, kindClass[kind], fullWidth && styles.fullWidth, className]
    .filter(Boolean)
    .join(' ');
}

/** The Button from the Penpot library, as a `<button>` or, with `href`, as a link. */
export function Button({
  kind,
  loading = false,
  fullWidth,
  iconStart,
  iconEnd,
  children,
  className,
  ...props
}: ButtonProps) {
  const classes = buttonClassName({ kind, fullWidth, className });

  const content = (
    <>
      {loading ? (
        <span className={styles.spinner} aria-hidden="true" />
      ) : (
        iconStart && <Icon name={iconStart} />
      )}
      <span className={styles.label}>{children}</span>
      {iconEnd && <Icon name={iconEnd} />}
    </>
  );

  if (props.href !== undefined) {
    const { disabled = false, href, onClick, ...rest } = props;
    const inert = disabled || loading;
    return (
      <a
        {...rest}
        // A disabled link has no href, so it can't be followed or opened in a new tab. Without an
        // href an <a> is no longer a link to assistive tech, so the role is set back explicitly.
        href={inert ? undefined : href}
        role={inert ? 'link' : undefined}
        aria-disabled={inert || undefined}
        aria-busy={loading || undefined}
        className={classes}
        onClick={inert ? undefined : onClick}
      >
        {content}
      </a>
    );
  }

  const { href: _href, type = 'button', onClick, ...rest } = props;

  // While loading, the button stays focusable (a screen reader user hears "busy" instead of losing
  // their place) but ignores clicks.
  const handleClick = loading
    ? (event: MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
      }
    : onClick;

  return (
    <button
      {...rest}
      type={type}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      className={classes}
      onClick={handleClick}
    >
      {content}
    </button>
  );
}
