'use client';

import { buttonClassName, Icon } from '@kickoff/ui';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';

import { SignInForm } from '../sign-in/SignInForm.tsx';
import styles from './Landing.module.css';

import type { MouseEvent } from 'react';

export interface EmailSignInProps {
  /** Email is the main button when Google sign-in isn't set up. */
  readonly primary: boolean;
}

/**
 * "Continue with email" opens the email field right under the button, on the same page (#158).
 * It is a link to /sign-in, so it still works before the page's JavaScript has loaded.
 */
export function EmailSignIn({ primary }: EmailSignInProps) {
  const [open, setOpen] = useState(false);
  const formId = useId();
  const toggleRef = useRef<HTMLAnchorElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    formRef.current?.querySelector('input')?.focus();
    // Escape inside the form closes it and puts focus back on the button.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !formRef.current?.contains(document.activeElement)) return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const onToggle = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    setOpen((wasOpen) => !wasOpen);
  };

  return (
    <>
      <Link
        ref={toggleRef}
        href="/sign-in"
        className={buttonClassName({
          kind: primary ? 'primary' : 'outline-on-dark',
          fullWidth: true,
        })}
        aria-expanded={open}
        aria-controls={formId}
        onClick={onToggle}
      >
        <Icon name="mail" />
        Continue with email
      </Link>
      <div id={formId} ref={formRef} className={styles.emailForm} hidden={!open}>
        {open && <SignInForm />}
      </div>
    </>
  );
}
