export { createConsoleSender } from './adapters/console.ts';
export { createResendSender } from './adapters/resend.ts';
export type { ResendOptions } from './adapters/resend.ts';
export { describeEmailError, EmailNotSentError } from './errors.ts';
export type { EmailMessage, EmailSender } from './sender.ts';
export * from './templates/index.ts';
