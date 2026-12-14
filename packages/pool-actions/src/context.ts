import type { Database } from '@kickoff/db';

/** Who is acting, and where: every action reads and writes only what this person may. */
export interface ActionContext {
  readonly db: Database;
  /** The signed-in person. Every answer is limited to what they can see in the app. */
  readonly userId: string;
  readonly now: () => Date;
}

/**
 * A problem the person can fix, such as a round that doesn't exist. Its message is shown as is: to
 * an AI app as a tool's answer, or to the model in the pool assistant. Any other error is a bug.
 */
export class ActionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ActionError';
  }
}
