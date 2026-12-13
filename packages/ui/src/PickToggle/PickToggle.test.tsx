import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { PickToggle } from './PickToggle.tsx';

const teams = {
  home: { name: 'Arsenal', colour: '#db0007' },
  away: { name: 'Everton', colour: '#003399' },
};

// jsdom has no AnimationEvent, so React listens for the prefixed name there. Send both.
const endAnimation = (el: Element, pseudoElement: string) => {
  for (const type of ['animationend', 'webkitAnimationEnd']) {
    const event = new Event(type, { bubbles: true });
    Object.defineProperty(event, 'pseudoElement', { value: pseudoElement });
    fireEvent(el, event);
  }
};

describe('PickToggle', () => {
  it('is a radio group named after the match, home first', () => {
    render(<PickToggle {...teams} />);
    expect(screen.getByRole('group', { name: 'Arsenal vs Everton' })).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect(radios.map((radio) => radio.getAttribute('value'))).toEqual(['home', 'away']);
    expect(radios.every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);
  });

  it('picks a team and reports it', () => {
    const onChange = vi.fn();
    render(<PickToggle {...teams} onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Everton' }));
    expect(onChange).toHaveBeenCalledWith('away');
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Everton' }).checked).toBe(true);
  });

  it('bounces the first pick in, and slides a changed pick', () => {
    render(<PickToggle {...teams} />);
    const thumbEl = () => {
      const el = document.querySelector<HTMLElement>('[aria-hidden="true"]');
      if (!el) throw new Error('No thumb');
      return el;
    };
    const thumb = () => thumbEl().getAttribute('class') ?? '';
    expect(thumb()).not.toMatch(/firstPick/);
    fireEvent.click(screen.getByRole('radio', { name: 'Arsenal' }));
    expect(thumb()).toMatch(/firstPick/);
    fireEvent.click(screen.getByRole('radio', { name: 'Everton' }));
    expect(thumb()).not.toMatch(/firstPick/);
  });

  it('shows a circle on the outer side of each option, and picking from it works', () => {
    render(<PickToggle {...teams} format="home-draw-away" />);
    const labels = [...document.querySelectorAll('label')];
    const circleAt = (label: Element) =>
      [...label.children].findIndex((el) => (el.getAttribute('class') ?? '').includes('circle'));
    const [home, draw, away] = labels.map((label) => [circleAt(label), label.children.length]);
    // After the hidden radio: home starts with its circle, away ends with it.
    expect(home?.[0]).toBe(1);
    expect(draw?.[0]).toBe(1);
    expect(away?.[0]).toBe((away?.[1] ?? 0) - 1);
    const awayCircle = labels[2]?.children[away?.[0] ?? -1];
    if (!awayCircle) throw new Error('No circle');
    fireEvent.click(awayCircle);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Everton' }).checked).toBe(true);
  });

  it('pops the circle only when the user picks, not for a saved pick', () => {
    render(<PickToggle {...teams} defaultValue="home" />);
    const popped = () =>
      [...document.querySelectorAll('[class*="circle"]')].filter((el) =>
        (el.getAttribute('class') ?? '').includes('pop'),
      );
    expect(popped()).toHaveLength(0);
    fireEvent.click(screen.getByRole('radio', { name: 'Everton' }));
    expect(popped()).toHaveLength(1);
    expect(popped()[0]?.closest('label')?.textContent).toContain('Everton');
    // The tick drawing in doesn't end the pop; the glow on ::after does.
    const circle = popped()[0];
    if (!circle) throw new Error('No circle');
    endAnimation(circle, '');
    expect(popped()).toHaveLength(1);
    endAnimation(circle, '::after');
    expect(popped()).toHaveLength(0);
  });

  it('adds a draw option between the teams', () => {
    render(<PickToggle {...teams} format="home-draw-away" drawLabel="Tie" defaultValue="draw" />);
    const radios = screen.getAllByRole<HTMLInputElement>('radio');
    expect(radios.map((radio) => radio.value)).toEqual(['home', 'draw', 'away']);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Tie' }).checked).toBe(true);
  });

  it('follows a controlled value, including no pick', () => {
    const { rerender } = render(<PickToggle {...teams} value="home" />);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Arsenal' }).checked).toBe(true);
    rerender(<PickToggle {...teams} value={null} />);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Arsenal' }).checked).toBe(false);
  });

  it('disables every option when locked', () => {
    render(<PickToggle {...teams} locked defaultValue="away" />);
    for (const radio of screen.getAllByRole('radio')) expect(radio.matches(':disabled')).toBe(true);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Everton' }).checked).toBe(true);
  });

  it('outlines a dark kit once it sits on the black picked box', () => {
    const dark = { name: 'Newcastle', colour: '#241f20' };
    const shirtClass = () =>
      document.querySelector('label:last-of-type > svg')?.getAttribute('class') ?? '';
    render(<PickToggle home={teams.home} away={dark} />);
    expect(shirtClass()).not.toMatch(/outlineOnLight/);
    fireEvent.click(screen.getByRole('radio', { name: 'Newcastle' }));
    expect(shirtClass()).toMatch(/outlineOnLight/);
  });

  it('uses a custom legend and form name', () => {
    render(<PickToggle {...teams} legend="Match 3" name="pick-3" />);
    expect(screen.getByRole('group', { name: 'Match 3' })).toBeTruthy();
    const names = screen.getAllByRole('radio').map((radio) => radio.getAttribute('name'));
    expect(names).toEqual(['pick-3', 'pick-3']);
  });
});
