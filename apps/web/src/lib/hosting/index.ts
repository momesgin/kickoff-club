// The hosting provider sits behind this file (see CLAUDE.md, "Outside services"). Moving off
// Vercel means writing another adapter with the same exports.
export { releaseIdleConnectionsOnSuspend } from './adapters/vercel.ts';
