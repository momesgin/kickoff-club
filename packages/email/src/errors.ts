/**
 * Thrown by a sender when the provider refuses an email. Its message is safe to log: it holds the
 * provider's error code, the HTTP status and a hint for the fix, never an address.
 */
export class EmailNotSentError extends Error {
  override readonly name = 'EmailNotSentError';
  /** The provider's error code, e.g. Resend's `validation_error`. */
  readonly code: string;
  /** The provider's HTTP status, when it gave one. */
  readonly statusCode: number | null;
  /** What to check or change, for whoever reads the server logs. */
  readonly hint: string;

  constructor(code: string, statusCode: number | null, hint: string) {
    super(
      [`${code}${statusCode === null ? '' : ` (HTTP ${String(statusCode)})`}`, hint]
        .filter(Boolean)
        .join('. '),
    );
    this.code = code;
    this.statusCode = statusCode;
    this.hint = hint;
  }
}

/**
 * One line for the server logs about a failed send. A provider refusal gives its code and hint;
 * any other error gives its name only, because messages from elsewhere can quote the address.
 */
export const describeEmailError = (error: unknown): string => {
  if (error instanceof EmailNotSentError) return `${error.name}: ${error.message}`;
  return error instanceof Error ? error.name : 'unknown error';
};
