import { appVersion } from '../../../lib/version/server.ts';

/**
 * Which release and commit this deployment runs, for scripts and quick checks:
 * `curl https://<app>/api/version`. Public on purpose: the code is open source, so the version
 * gives nothing away.
 */
export function GET(): Response {
  return Response.json(appVersion(), { headers: { 'Cache-Control': 'no-store' } });
}
