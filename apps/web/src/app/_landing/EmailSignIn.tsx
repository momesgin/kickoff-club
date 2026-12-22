'use client';

import { Button, buttonClassName, Icon } from '@kickoff/ui';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';

import { useSendEmailCode } from '../sign-in/use-send-email-code.ts';
import styles from './Landing.module.css';

import type { MouseEvent, SubmitEvent } from 'react';

export interface EmailSignInProps {
  /** Email is the main button when Google sign-in isn't set up. */
  readonly primary: boolean;
}

/**
 * "Continue with email" turns into the email field itself, in the same place and at the same
 * size, with "Send my code" under it (#573). A tap outside, or Escape, turns it back into the
 * button and keeps what was typed. The label sits inside the field, so nothing moves when it
 * changes. The button is a link to /sign-in, so it still works before the page's JavaScript has
 * loaded.
 */
export function EmailSignIn({ primary }: EmailSignInProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const { busy, error, send } = useSendEmailCode();
  const fieldId = useId();
  const inputId = useId();
  const errorId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const toggleRef = useRef<HTMLAnchorElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const sendRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    // Escape inside the form turns it back into the button and puts focus there.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !formRef.current?.contains(document.activeElement)) return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    // A tap anywhere else does the same, unless the code is on its way.
    const onPointerDown = (event: PointerEvent) => {
      if (busy || !(event.target instanceof Node) || formRef.current?.contains(event.target))
        return;
      setOpen(false);
    };
    // The phone keyboard covers the bottom of the screen: keep "Send my code" above it.
    const viewport = window.visualViewport;
    const keepSendInView = () => {
      const button = sendRef.current;
      if (!viewport || !button || !formRef.current?.contains(document.activeElement)) return;
      if (button.getBoundingClientRect().bottom > viewport.offsetTop + viewport.height) {
        button.scrollIntoView({ block: 'nearest' });
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    viewport?.addEventListener('resize', keepSendInView);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      viewport?.removeEventListener('resize', keepSendInView);
    };
  }, [open, busy]);

  const onOpen = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    setOpen(true);
  };

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    void send(email.trim());
  };

  return (
    <form
      ref={formRef}
      className={[styles.email, open && styles.emailOpen].filter(Boolean).join(' ')}
      onSubmit={onSubmit}
    >
      {/* The button and the field share one spot, so the page keeps its height when they swap. */}
      <div className={styles.emailSlot}>
        <Link
          ref={toggleRef}
          href="/sign-in"
          className={buttonClassName({
            kind: primary ? 'primary' : 'outline',
            fullWidth: true,
            className: styles.emailToggle,
          })}
          aria-expanded={open}
          aria-controls={fieldId}
          tabIndex={open ? -1 : undefined}
          onClick={onOpen}
        >
          <Icon name="mail" />
          Continue with email
        </Link>
        <div id={fieldId} className={styles.emailField} hidden={!open}>
          {open && (
            <>
              <label className={styles.emailLabel} htmlFor={inputId}>
                <Icon name="mail" />
                Email
              </label>
              <input
                ref={inputRef}
                id={inputId}
                className={styles.emailInput}
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                required
                maxLength={254}
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                }}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
              />
            </>
          )}
        </div>
      </div>
      {open && (
        <Button ref={sendRef} type="submit" kind="secondary" fullWidth loading={busy}>
          Send my code
        </Button>
      )}
      {open && error && (
        <p id={errorId} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
