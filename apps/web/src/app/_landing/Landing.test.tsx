import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Landing } from './Landing.tsx';

import type { PoolInvite } from '@kickoff/db';

const auth = vi.hoisted(() => ({
  signInWithGoogle: vi.fn(),
  requestEmailCode: vi.fn(),
  failureMessages: { unknown: 'Something went wrong. Please try again.' },
}));
vi.mock('../../lib/auth/client.ts', () => auth);
vi.mock('../_legal/owner.ts', () => ({
  legalOwner: () => ({ name: 'Jordan Example', email: 'jordan@example.com' }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
// Outside Next.js a static image import is just its URL, which next/image can't size. A plain img
// is enough to check what the page shows.
vi.mock('next/image', () => ({
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element -- a test stand-in for next/image
    <img src={src} alt={alt} className={className} />
  ),
}));

const invite: PoolInvite = {
  poolId: '0b8a6f0e-6d8e-4c1a-9a51-2f6a3b9d7c10',
  poolName: 'Office League',
  adminName: 'Dan P',
  playerCount: 8,
  competitionName: 'Premier League',
  seasonName: '2026/27',
  roundLabel: 'Matchweek',
  startsFromRound: null,
  pickStyle: 'score',
  pointsPerCorrectPick: 1,
  prizeNote: '£10 each, winner takes all',
  competitionSlug: 'premier-league',
  logoVersion: null,
  seasonOver: false,
  isPublic: false,
  needsApproval: true,
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Landing', () => {
  // #534: people should know straight away that it costs nothing and is not gambling.
  it('says the app is free and not a betting app, also on an invite', () => {
    const line = 'Free to play. Not a betting app: we never take or pay out money.';
    render(<Landing googleEnabled />);
    expect(screen.getByText(line)).toBeTruthy();
    cleanup();
    render(<Landing googleEnabled invite={invite} />);
    expect(screen.getByText(line)).toBeTruthy();
  });

  it('says under the buttons what signing in means, also on an invite (#643)', () => {
    for (const props of [{}, { invite }]) {
      render(<Landing googleEnabled {...props} />);
      expect(screen.getByText(/By signing in, you agree to the/u).textContent).toBe(
        'By signing in, you agree to the Terms and have read the Privacy policy.',
      );
      cleanup();
    }
  });

  it('offers Google first and email second', () => {
    render(<Landing googleEnabled />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Pick. Seal. Win.');
    const google = screen.getByRole('button', { name: 'Continue with Google' });
    const email = screen.getByRole('link', { name: 'Continue with email' });
    expect(email.getAttribute('href')).toBe('/sign-in');
    expect(google.compareDocumentPosition(email) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  // #573: the button itself turns into the email field, and back on Escape or a tap outside.
  it('turns Continue with email into the email field, and back again', () => {
    render(<Landing googleEnabled />);

    const toggle = screen.getByRole('link', { name: 'Continue with email' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByLabelText('Email')).toBeNull();

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const field = screen.getByLabelText('Email');
    expect(document.activeElement).toBe(field);
    // The field takes the button's place: same spot, and the button is out of the tab order.
    expect(field.closest('form')?.contains(toggle)).toBe(true);
    expect(toggle.getAttribute('tabindex')).toBe('-1');
    expect(screen.getByRole('button', { name: 'Send my code' })).toBeTruthy();

    fireEvent.keyDown(field, { key: 'Escape' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByLabelText('Email')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send my code' })).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it('turns the field back into the button on a tap outside, and keeps what was typed', () => {
    render(<Landing googleEnabled />);

    fireEvent.click(screen.getByRole('link', { name: 'Continue with email' }));
    const field = screen.getByLabelText<HTMLInputElement>('Email');
    fireEvent.change(field, { target: { value: 'mo@example.com' } });

    // A tap inside the field or on Send my code keeps it open.
    fireEvent.pointerDown(field);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Send my code' }));
    expect(screen.getByLabelText('Email')).toBeTruthy();

    fireEvent.pointerDown(screen.getByRole('heading', { level: 1 }));
    expect(screen.queryByLabelText('Email')).toBeNull();
    expect(
      screen.getByRole('link', { name: 'Continue with email' }).getAttribute('aria-expanded'),
    ).toBe('false');

    fireEvent.click(screen.getByRole('link', { name: 'Continue with email' }));
    expect(screen.getByLabelText<HTMLInputElement>('Email').value).toBe('mo@example.com');
  });

  it('sends the code to the typed address and shows why it could not', async () => {
    auth.requestEmailCode.mockResolvedValue({ ok: false, reason: 'unknown' });
    render(<Landing googleEnabled />);

    fireEvent.click(screen.getByRole('link', { name: 'Continue with email' }));
    const field = screen.getByLabelText('Email');
    fireEvent.change(field, { target: { value: ' mo@example.com ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Something went wrong. Please try again.');
    expect(auth.requestEmailCode).toHaveBeenCalledWith('mo@example.com');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(field.getAttribute('aria-describedby')).toBe(alert.id);
  });

  it('makes email the main button when Google is not set up', () => {
    render(<Landing googleEnabled={false} />);

    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Continue with email' }).className).toMatch(/primary/u);
  });

  // #154: app previews in both themes, described once for screen readers.
  it('shows the app previews in both themes, described once', () => {
    const { container } = render(<Landing googleEnabled />);

    const showcase = screen.getByRole('img', { name: /Kickoff Club on a phone and a computer/u });
    const images = showcase.querySelectorAll('img');
    // Three phone screens and the desktop pair (browser and phone), each in light and dark.
    expect(images).toHaveLength(10);
    for (const image of images) expect(image.getAttribute('alt')).toBe('');
    expect(container.querySelectorAll('img[src*="-light"]')).toHaveLength(5);
    expect(container.querySelectorAll('img[src*="-dark"]')).toHaveLength(5);
  });

  it('says who invited you, to which league, and who approves the request', () => {
    render(<Landing googleEnabled invite={invite} />);

    const card = screen.getByRole('region', { name: 'Your invite' });
    expect(within(card).getByText('Dan P invited you to')).toBeTruthy();
    expect(within(card).getByText('Office League')).toBeTruthy();
    expect(within(card).getByText('8 players · Premier League · Score picks')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sign in. Pick. Join in.');
    expect(screen.getByText(/Then Dan P approves your request/u)).toBeTruthy();
  });

  it('has no approval to wait for when the link lets people in at once (#713)', () => {
    render(<Landing googleEnabled invite={{ ...invite, needsApproval: false }} />);
    expect(screen.getByText(/Then press Join league and you’re in/u)).toBeTruthy();
    expect(screen.queryByText(/approves/u)).toBeNull();
  });

  it('shows the league’s uploaded logo through the invite code', () => {
    render(<Landing googleEnabled invite={{ ...invite, logoVersion: '7' }} inviteCode="abc123" />);

    const card = screen.getByRole('region', { name: 'Your invite' });
    expect(card.querySelector('img')?.getAttribute('src')).toBe(
      `/leagues/${invite.poolId}/logo?v=7&invite=abc123`,
    );
  });

  it('explains a link that no longer works', () => {
    render(<Landing googleEnabled inviteGone />);

    expect(screen.getByRole('status').textContent).toMatch(/doesn.t work anymore/u);
    expect(screen.queryByRole('region', { name: 'Your invite' })).toBeNull();
  });

  it('shows why Google sign-in could not start', async () => {
    auth.signInWithGoogle.mockResolvedValue({ ok: false, reason: 'unknown' });
    render(<Landing googleEnabled />);

    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Something went wrong. Please try again.',
    );
    expect(auth.signInWithGoogle).toHaveBeenCalledWith('/');
  });
});
