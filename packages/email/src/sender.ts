/** One email, ready to send. Every email has a plain-text part for clients that block HTML. */
export interface EmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

/**
 * Sends email. App code depends on this interface only; each provider is an adapter in
 * `adapters/`, so switching provider is one new file (ADR 0006).
 */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}
