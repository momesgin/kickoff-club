import { describe, expect, it } from 'vitest';

import { deadlineReminderEmail } from './deadline-reminder.tsx';

import type { DeadlineReminderInput } from './deadline-reminder.tsx';

const reminder = (missing: number, total = 10): DeadlineReminderInput => ({
  to: 'sam@example.com',
  leagueNames: ['Friday Five-a-side'],
  roundTitle: 'Matchweek 15',
  deadline: 'Sat 13 Dec · 12:30',
  timeLeft: '2 hours',
  missing,
  total,
  picksUrl: 'https://kickoff.test/picks',
  settingsUrl: 'https://kickoff.test/profile',
});

describe('deadlineReminderEmail', () => {
  it('says how many picks are missing and when picks lock', async () => {
    const email = await deadlineReminderEmail(reminder(4));

    expect(email.to).toBe('sam@example.com');
    expect(email.subject).toBe('Matchweek 15 locks in 2 hours: 4 picks to make');
    expect(email.text).toContain(
      '4 of 10 matches in Friday Five-a-side still need a pick. Picks lock at Sat 13 Dec · 12:30.',
    );
    expect(email.text).toContain('Make my picks: https://kickoff.test/picks');
    expect(email.html).toContain('href="https://kickoff.test/picks"');
    expect(email.html).toContain('Matchweek 15 locks in 2 hours');
  });

  it('words it differently when nothing is picked yet, and for one pick', async () => {
    expect((await deadlineReminderEmail(reminder(10))).text).toContain(
      "You haven't picked any of the 10 matches in Friday Five-a-side yet.",
    );
    const one = await deadlineReminderEmail(reminder(1, 1));
    expect(one.subject).toBe('Matchweek 15 locks in 2 hours: 1 pick to make');
    expect(one.text).toContain("You haven't picked any of the 1 match");
  });

  it('names every league the picks count in when there are two or more (#448)', async () => {
    const email = await deadlineReminderEmail({
      ...reminder(4),
      leagueNames: ['EPL', 'Friday Five-a-side', 'Work league'],
    });

    expect(email.text).toContain(
      '4 of 10 matches still need a pick. Picks lock at Sat 13 Dec · 12:30.\nEach pick counts in all your leagues: EPL, Friday Five-a-side and Work league.',
    );
    expect(email.html).toContain(
      'Each pick counts in all your leagues: EPL, Friday Five-a-side and Work league.',
    );
    expect((await deadlineReminderEmail(reminder(4))).text).not.toContain('all your leagues');
  });

  it('links to Settings to turn reminders off', async () => {
    const email = await deadlineReminderEmail(reminder(4));

    expect(email.text).toContain('Change it in Settings: https://kickoff.test/profile');
    expect(email.html).toContain('href="https://kickoff.test/profile"');
  });

  it('ends with a link to the privacy policy (#643)', async () => {
    const email = await deadlineReminderEmail(reminder(4));

    expect(email.text.endsWith('Privacy: https://kickoff.test/privacy')).toBe(true);
    expect(email.html).toContain('href="https://kickoff.test/privacy"');
  });

  it('says who asked for it when an admin pressed Remind', async () => {
    const email = await deadlineReminderEmail({ ...reminder(4), remindedBy: 'Mo' });

    expect(email.text).toContain(
      'Mo, who runs Friday Five-a-side, asked us to remind you. Turn reminders off in Settings: https://kickoff.test/profile',
    );
    expect(email.html).toContain('Mo, who runs Friday Five-a-side, asked us to remind you.');
  });
});
