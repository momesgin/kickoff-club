import { recordTour } from './tour.ts';

// The words sit above the phone, so each title and line has to fit on one line.
recordTour('LinkedIn video: nobody can see your picks', {
  name: 'linkedin',
  layout: 'tall',
  captions: {
    signIn: {
      title: 'Nobody can see my picks early',
      line: 'A football picks app I built for friends and everyone',
    },
    teamImages: {
      title: 'One picture, every badge',
      line: 'Claude finds each one and matches it to its club',
    },
    picks: { title: 'Guess every score', line: '3 points for the exact score, 1 for the result' },
    sealed: {
      title: 'Sealed, even from Kickoff Club',
      line: 'Your browser encrypts each pick until the deadline',
    },
    reminder: {
      title: 'Forgot to pick?',
      line: 'You get an email before the deadline, when you choose',
    },
    everyonesPicks: {
      title: 'At the deadline, they all open',
      line: 'Everyone’s picks, and the points they got',
    },
    table: { title: 'The table updates itself', line: 'No more spreadsheets' },
    results: {
      title: 'Every matchweek, scored',
      line: 'Your own picks next to the real results',
    },
    assistant: {
      title: 'The admin gets an AI agent',
      line: 'It answers from the league’s own data',
    },
    proposal: { title: 'It proposes. You approve.', line: 'Nothing changes until you say so' },
  },
});
