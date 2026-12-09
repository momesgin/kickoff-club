import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { FileRow } from './FileRow.tsx';

describe('FileRow', () => {
  it.each([
    ['reading', 'Reading'],
    ['read', 'Read'],
    ['check', 'Check'],
  ] as const)('says %s in words', (status, label) => {
    render(<FileRow title="MW14" detail="" status={status} />);
    expect(screen.getByText(label)).toBeTruthy();
  });

  it('is busy while reading', () => {
    const { container } = render(<FileRow title="MW14" detail="" status="reading" />);
    expect(container.firstElementChild?.getAttribute('aria-busy')).toBe('true');
  });

  it('treats the thumbnail as decoration', () => {
    const { container } = render(
      <FileRow title="MW14" detail="" status="read" thumbnailUrl="data:image/png;base64," />,
    );
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('');
  });
});
