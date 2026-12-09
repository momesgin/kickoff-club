import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { countTone, kitsClash, splitColours } from './split-colours.ts';
import { SplitBar } from './SplitBar.tsx';

const arsenal = { name: 'Arsenal', colour: '#db0007' };
const chelsea = { name: 'Chelsea', colour: '#034694' };

describe('split colours', () => {
  it('treats look-alike kits as a clash, different hues as fine', () => {
    expect(kitsClash('#db0007', '#da291c')).toBe(true); // Arsenal and Man Utd reds
    expect(kitsClash('#c8102e', '#db0007')).toBe(true); // Liverpool and Arsenal reds
    expect(kitsClash('#132257', '#034694')).toBe(true); // Spurs navy and Chelsea blue
    expect(kitsClash('#db0007', '#670e36')).toBe(false); // red and claret
    expect(kitsClash('#6cabdd', '#034694')).toBe(false); // sky blue and royal blue
  });

  it('keeps both kits when they do not clash', () => {
    expect(splitColours(arsenal, chelsea)).toEqual({ home: '#db0007', away: '#034694' });
  });

  it('switches the away side to its second colour on a clash', () => {
    const manUtd = { name: 'Man Utd', colour: '#da291c', altColour: '#ffffff' };
    expect(splitColours(arsenal, manUtd)).toEqual({ home: '#db0007', away: '#ffffff' });
  });

  it('falls back to neutral when the second colour clashes too or is missing', () => {
    const liverpool = { name: 'Liverpool', colour: '#c8102e', altColour: '#da291c' };
    expect(splitColours(arsenal, liverpool).away).toBeUndefined();
    expect(splitColours(arsenal, { name: 'Man Utd', colour: '#da291c' }).away).toBeUndefined();
  });

  it('picks white counts on dark kits and ink on light ones', () => {
    expect(countTone('#db0007')).toBe('light');
    expect(countTone('#034694')).toBe('light');
    expect(countTone('#fdb913')).toBe('dark');
    expect(countTone('#ffffff')).toBe('dark');
  });
});

describe('SplitBar', () => {
  const segments = (container: HTMLElement) => [...container.querySelectorAll('span')];

  it('sizes each side by its count, home first', () => {
    const { container } = render(
      <SplitBar home={arsenal} away={chelsea} homeCount={7} awayCount={3} />,
    );
    const [home, away] = segments(container);
    expect(home?.textContent).toBe('7');
    expect(home?.style.flexGrow).toBe('7');
    expect(home?.style.getPropertyValue('--kit-colour')).toBe('#db0007');
    expect(away?.style.flexGrow).toBe('3');
  });

  it('leaves out a side nobody backed, and shows an empty track when no one picked', () => {
    const { container, rerender } = render(
      <SplitBar home={arsenal} away={chelsea} homeCount={5} awayCount={0} />,
    );
    expect(segments(container)).toHaveLength(1);
    rerender(<SplitBar home={arsenal} away={chelsea} homeCount={0} awayCount={0} />);
    expect(segments(container)[0]?.className).toMatch(/empty/);
    expect(segments(container)[0]?.textContent).toBe('');
  });

  it('adds a neutral draw segment in the middle', () => {
    const { container } = render(
      <SplitBar home={arsenal} away={chelsea} homeCount={4} drawCount={2} awayCount={3} />,
    );
    expect(segments(container).map((segment) => segment.textContent)).toEqual(['4', '2', '3']);
    expect(segments(container)[1]?.className).toMatch(/neutral/);
  });

  it('is hidden from screen readers unless given a label', () => {
    const props = { home: arsenal, away: chelsea, homeCount: 7, awayCount: 3 };
    const { container, rerender } = render(<SplitBar {...props} />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    rerender(<SplitBar {...props} label="7 backed Arsenal, 3 Chelsea" />);
    expect(container.firstElementChild?.getAttribute('role')).toBe('img');
    expect(container.firstElementChild?.getAttribute('aria-label')).toBe(
      '7 backed Arsenal, 3 Chelsea',
    );
  });
});
