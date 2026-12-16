// @kickoff/pool-actions: what can be read and done in a pool, defined once. The MCP server, the
// pool assistant and the app are thin layers over these.
export { poolMembers, requireOpenPool, requirePoolAdmin } from './admin.ts';
export type { AdminRole } from './admin.ts';
export { applyChange, changeSchema } from './changes.ts';
export type { AppliedChange, Change, Proposal } from './changes.ts';
export { ActionError } from './context.ts';
export type { ActionContext } from './context.ts';
export { everyonesPicks, fixtures, myPicks, myPools, poolRules, standings } from './reads.ts';
export type { Paging } from './reads.ts';
export { playerName, proposeRenamePlayer } from './rename-player.ts';
