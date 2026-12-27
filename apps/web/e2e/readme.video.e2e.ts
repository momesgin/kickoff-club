import { recordTour } from './tour.ts';

recordTour('README video: a matchweek from sign-in to the table', {
  name: 'readme',
  layout: 'wide',
  captions: {
    signIn: {
      title: 'Score picks with friends',
      line: 'Sign in with a code by email. No password.',
    },
    teamImages: {
      title: 'One picture, every badge',
      line: 'Claude finds each badge, cuts it out and matches it to its club. The admin checks before saving.',
    },
    picks: {
      title: 'Guess every score',
      line: '3 points for the exact score, 1 for the right result. Each pick saves as you make it.',
    },
    sealed: {
      title: 'Sealed until the deadline',
      line: 'Your browser encrypts each pick. The admin can’t read it, and neither can Kickoff Club.',
    },
    reminder: {
      title: 'Forgot to pick?',
      line: 'An email reminds you before the deadline, at the time you choose.',
    },
    everyonesPicks: {
      title: 'At the deadline, every pick opens',
      line: 'See what everyone in the league picked, and the points they got.',
    },
    table: { title: 'The table updates itself', line: 'No more spreadsheets.' },
    results: {
      title: 'Every matchweek, scored',
      line: 'Your own picks next to the real results.',
    },
    assistant: {
      title: 'An AI agent for the admin',
      line: 'It answers from the league’s own data, and proposes changes. Nothing is saved until you approve.',
    },
  },
});
