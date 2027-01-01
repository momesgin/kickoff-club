import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import PrivacyPage from '../privacy/page.tsx';
import TermsPage from '../terms/page.tsx';
import { LegalNote } from './LegalNote.tsx';

import type { LegalOwner } from './owner.ts';

const router = vi.hoisted(() => ({ back: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

const owner = { name: 'Jordan Example', email: 'jordan@example.com' };
const legalOwner = vi.hoisted(() => vi.fn<() => LegalOwner | undefined>());
vi.mock('./owner.ts', () => ({ legalOwner }));

beforeEach(() => {
  legalOwner.mockReturnValue(owner);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  router.back.mockClear();
});

const text = () => document.body.textContent;
const hrefs = () => screen.getAllByRole('link').map((link) => link.getAttribute('href'));

describe('the privacy policy and the terms (#643)', () => {
  it.each([
    ['Privacy policy', PrivacyPage, '/terms'],
    ['Terms of use', TermsPage, '/privacy'],
  ])('%s: has its title, date and contact, and links to the other page', (title, Page, other) => {
    render(<Page />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(title);
    expect(text()).toMatch(/Last updated: [A-Z][a-z]+ \d{1,2}, \d{4}/u);
    expect(text()).toContain(owner.name);
    expect(hrefs()).toContain(`mailto:${owner.email}`);
    expect(hrefs()).toContain(other);
    // The drafts marked what the owner had to fill in with square brackets.
    expect(text()).not.toMatch(/[[\]]/u);
  });

  it('credits football-data.org on the terms page, word for word', () => {
    render(<TermsPage />);

    expect(screen.getByText(/Football data provided by the Football-Data\.org API/u)).toBeTruthy();
  });

  it('goes back to the page the reader came from', () => {
    vi.spyOn(window.history, 'length', 'get').mockReturnValue(2);
    render(<TermsPage />);
    fireEvent.click(screen.getByRole('link', { name: 'Back' }));

    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('goes home from a tab that opened here', () => {
    vi.spyOn(window.history, 'length', 'get').mockReturnValue(1);
    render(<TermsPage />);
    const back = screen.getByRole('link', { name: 'Back' });
    back.addEventListener('click', (event) => {
      event.preventDefault();
    });
    fireEvent.click(back);

    expect(back.getAttribute('href')).toBe('/');
    expect(router.back).not.toHaveBeenCalled();
  });
});

describe('without an owner in the settings (#717)', () => {
  beforeEach(() => {
    legalOwner.mockReturnValue(undefined);
  });

  it.each([
    ['Privacy policy', PrivacyPage, 'a privacy policy'],
    ['Terms of use', TermsPage, 'terms of use'],
  ])('%s: says that there is none yet, and shows none of the text', (title, Page, what) => {
    render(<Page />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(title);
    expect(text()).toContain(`hasn’t added ${what} yet`);
    expect(text()).not.toMatch(/British Columbia|Last updated/u);
    expect(hrefs()).toEqual(['/']);
  });

  it('asks nobody to agree to terms that are missing', () => {
    const { container } = render(<LegalNote />);

    expect(container.innerHTML).toBe('');
  });
});

describe('LegalNote', () => {
  it('says what signing in means, with both links', () => {
    render(<LegalNote />);

    expect(text()).toBe('By signing in, you agree to the Terms and have read the Privacy policy.');
    expect(hrefs()).toEqual(['/terms', '/privacy']);
  });
});
