import { env } from '../../env.ts';

export interface LegalOwner {
  readonly name: string;
  readonly email: string;
}

/**
 * Who runs this copy of the app, as the privacy policy and the terms say it. Undefined when the
 * settings are missing: then the app shows no policy and no terms, and doesn't link to them, so a
 * copy never names someone else (#717).
 */
export const legalOwner = (): LegalOwner | undefined => {
  const { LEGAL_OWNER_NAME: name, LEGAL_CONTACT_EMAIL: email } = env();
  return name && email ? { name, email } : undefined;
};
