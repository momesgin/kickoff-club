import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Button, buttonClassName } from './Button.tsx';

describe('Button', () => {
  it('is a plain button by default, so it never submits a form by accident', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' }).getAttribute('type')).toBe('button');
  });

  it('keeps an explicit submit type', () => {
    render(<Button type="submit">Save</Button>);
    expect(screen.getByRole('button').getAttribute('type')).toBe('submit');
  });

  it('calls onClick when clicked', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('does not call onClick when disabled', () => {
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} disabled>
        Save
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('is busy, focusable and inert while loading', () => {
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} loading>
        Save
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.hasAttribute('disabled')).toBe(false);
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders a link when given an href', () => {
    render(<Button href="/leagues">Leagues</Button>);
    expect(screen.getByRole('link', { name: 'Leagues' }).getAttribute('href')).toBe('/leagues');
  });

  it('drops the href of a disabled link so it cannot be followed', () => {
    const onClick = vi.fn();
    render(
      <Button href="/leagues" disabled onClick={onClick}>
        Leagues
      </Button>,
    );
    const link = screen.getByRole('link', { name: 'Leagues' });
    expect(link.hasAttribute('href')).toBe(false);
    expect(link.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(link);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('hides the spinner and icons from screen readers', () => {
    const { container } = render(
      <Button iconEnd="arrow-right" loading>
        Next
      </Button>,
    );
    for (const decoration of container.querySelectorAll('svg, span[aria-hidden]')) {
      expect(decoration.getAttribute('aria-hidden')).toBe('true');
    }
    expect(screen.getByRole('button').textContent).toBe('Next');
  });

  it('passes extra props and a ref through to the element', () => {
    const ref = { current: null as HTMLButtonElement | null };
    render(
      <Button ref={ref} aria-describedby="hint" className="extra">
        Save
      </Button>,
    );
    const button = screen.getByRole('button');
    expect(ref.current).toBe(button);
    expect(button.getAttribute('aria-describedby')).toBe('hint');
    expect(button.className).toContain('extra');
  });
});

describe('buttonClassName', () => {
  it('combines the base, kind and width classes for framework links', () => {
    const classes = buttonClassName({ kind: 'outline', fullWidth: true, className: 'x' });
    expect(classes).toMatch(/button/);
    expect(classes).toMatch(/outline/);
    expect(classes).toMatch(/fullWidth/);
    expect(classes).toMatch(/\bx$/);
  });

  it('defaults to the primary kind', () => {
    expect(buttonClassName()).toMatch(/primary/);
  });
});
