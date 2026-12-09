// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

const src = import.meta.dirname;
const hook =
  /\buse(?:State|Effect|LayoutEffect|Id|Ref|Callback|Memo|Reducer|Context|SyncExternalStore)\(/;

const components = readdirSync(src, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && /^[A-Z]/.test(entry.name))
  .map((entry) => path.join(entry.name, `${entry.name}.tsx`));

const read = (file: string) => readFileSync(path.join(src, file), 'utf8');

describe('React Server Components', () => {
  // Next.js renders pages on the server by default. A component that calls a React hook only
  // works there if its file opts into the client with the directive, or the page fails to build.
  it.each(components.filter((file) => hook.test(read(file))))(
    '%s marks itself as a client component because it uses hooks',
    (file) => {
      expect(read(file).startsWith("'use client';\n")).toBe(true);
    },
  );
});
