import { describe, expect, it } from 'vitest';

import { createConsoleSender } from './console.ts';

describe('createConsoleSender', () => {
  it('prints the message instead of sending it', async () => {
    const lines: string[] = [];
    const sender = createConsoleSender((line) => lines.push(line));

    await sender.send({ to: 'mo@example.com', subject: 'Hi', text: 'Code 123456', html: '' });

    expect(lines.join('')).toMatch(/not sent: development[\s\S]*mo@example\.com[\s\S]*123456/);
  });
});
