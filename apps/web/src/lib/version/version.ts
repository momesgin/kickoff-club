/** Which release and commit this deployment runs. */
export interface AppVersion {
  /** The release number from the root `package.json`, which release-please bumps. */
  readonly version: string;
  /** The full commit SHA, when the host reports it (Vercel does on every deployment). */
  readonly commit: string | undefined;
}

/** Short enough to read, long enough to find on GitHub. Git's own default abbreviation. */
const shortShaLength = 7;

/** For people: `v0.5.0 · 1c00673`, or just `v0.5.0` when the commit is unknown (local dev). */
export const formatVersion = ({ version, commit }: AppVersion): string =>
  commit ? `v${version} · ${commit.slice(0, shortShaLength)}` : `v${version}`;
