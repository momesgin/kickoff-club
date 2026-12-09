/** `bgPage` → `--color-bg-page`, matching the names in `@kickoff/tokens/tokens.css`. */
export function cssVar(group: string, name: string): string {
  const kebab = name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  return `--${group}-${kebab}`;
}
