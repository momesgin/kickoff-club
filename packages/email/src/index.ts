export { createConsoleSender } from './adapters/console.ts';
export { createResendSender } from './adapters/resend.ts';
export type { ResendOptions } from './adapters/resend.ts';
export type { EmailMessage, EmailSender } from './sender.ts';
export { signInCodeEmail } from './templates/sign-in-code.ts';
export type { SignInCodeInput } from './templates/sign-in-code.ts';
