import { MINIMUM_AGE, OWNER } from '../_legal/details.ts';
import { Contact, Facts, LegalPage, Section } from '../_legal/LegalPage.tsx';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Privacy policy' };

const UNTIL_DELETED = 'Until you delete your account';

/** Every fact here was checked against the code. Change it in the same PR as the code (#643). */
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" other={{ label: 'Terms of use', href: '/terms' }}>
      <p>
        Kickoff Club is a free app for guessing football scores with other people. It is made and
        run by one person, {OWNER}, in British Columbia, Canada. In this policy, “I” means {OWNER},
        and “you” means anyone who uses the app.
      </p>

      <Section title="The short version">
        <ul>
          <li>
            The app keeps your email address, your display name, your time zone, your picks and your
            league results.
          </li>
          <li>
            Other players in your leagues see your name, and your picks after the deadline. They
            don’t see your email address, except in the cases listed below.
          </li>
          <li>
            Kickoff Club runs some leagues that every player is in, such as one for the Premier
            League. Players you don’t know can see you there.
          </li>
          <li>There are no ads and no tracking tools, and I don’t sell your information.</li>
          <li>
            You can delete your account in the app at any time. Copies can stay in encrypted backups
            for up to 240 days.
          </li>
        </ul>
      </Section>

      <Section title="What the app keeps, and why">
        <Facts
          labels={['Why', 'How long']}
          facts={[
            {
              name: 'Email address',
              values: ['To sign you in, send you emails and match you with invites', UNTIL_DELETED],
            },
            {
              name: 'Display name, which you choose',
              values: [
                'To show other players who you are',
                `${UNTIL_DELETED}. See “Deleting your account” for one exception`,
              ],
            },
            {
              name: 'Time zone',
              values: ['To show match times and send reminders at the right time', UNTIL_DELETED],
            },
            {
              name: 'Email settings',
              values: ['To send only the emails you want', UNTIL_DELETED],
            },
            {
              name: 'Picks, points and places in the table',
              values: ['To run the game', UNTIL_DELETED],
            },
            {
              name: 'The leagues you are in, and your role in each one',
              values: [
                'To run the leagues',
                `${UNTIL_DELETED}. If you only leave a league, your name and points stay in its table, marked as left`,
              ],
            },
            {
              name: 'If you sign in with Google: your Google account ID, name, email address, the web address of your profile picture, and the sign-in tokens Google sends',
              values: ['To sign you in. The app doesn’t show your Google picture', UNTIL_DELETED],
            },
            {
              name: 'Each sign-in: your IP address and your browser type',
              values: [
                'To keep you signed in and protect accounts',
                'A sign-in stops working after 30 days without use. Its record can stay until you delete your account',
              ],
            },
            {
              name: 'Sign-in codes, stored in a scrambled form',
              values: [
                'To check the code you type',
                'A code works for 5 minutes, and its record is deleted later',
              ],
            },
            {
              name: 'If you connect an AI app: its name, the access you gave it, when you connected it and when it last read something',
              values: [
                'To let the app in, and to show it in your Profile',
                'Until you disconnect the app or delete your account',
              ],
            },
            {
              name: 'What a connected AI app read: the kind of information, such as your picks, the league and the time',
              values: [
                'To show you what your apps do',
                'You can see the last 90 days. Older entries are deleted the next time one of your apps reads something, or when you delete your account',
              ],
            },
            {
              name: 'Counts of requests, linked to your account or IP address',
              values: [
                'To stop spam and abuse',
                'Request counts for your account go when you delete it. IP address counts are deleted after they expire',
              ],
            },
            {
              name: 'Pictures that a league admin uploads',
              values: [
                'To show league and team images',
                'Until they are removed or replaced, or the league is deleted',
              ],
            },
            {
              name: 'A list of what league admins did, with player names',
              values: [
                'So that admins can see who changed what. Players see the changes that affect the table',
                'Until the league is deleted',
              ],
            },
          ]}
        />
        <p>The app doesn’t ask for your phone number, home address, birthday or payment details.</p>
      </Section>

      <Section title="Your picks before the deadline">
        <p>
          Your browser locks your picks before it sends them. They are locked with a key that is
          only published at the deadline, so the app is designed so that nobody can read them
          earlier, including league admins and me. A readable copy of your own picks stays in your
          browser, so that you can see them on that device.
        </p>
      </Section>

      <Section title="Who can see what">
        <ul>
          <li>
            <strong>Players in your league:</strong> your name, your points and place, and your
            picks after the deadline. They also see whether you have saved picks.
          </li>
          <li>
            <strong>Leagues that everyone is in:</strong> Kickoff Club runs these, and adds every
            player to them. All players can see the information above. You can’t leave these leagues
            during their season. To stop being in them, delete your account or write to me.
          </li>
          <li>
            <strong>League admins:</strong> how many matches you have picked, and whether you turned
            reminders off. If you ask to join a league, its admin sees part of your email address.
            If an admin invites you by email, the league’s admins see that address until you join or
            the invite is cancelled.
          </li>
          <li>
            <strong>Outside the app:</strong> league admins can share a recap picture with players’
            names, points and places. They can also share a WhatsApp message that lists the names of
            players who still have to pick. Anyone they send these to can see them.
          </li>
          <li>
            <strong>People with an invite link:</strong> the league’s name, picture and number of
            players, and the name of its admin. They don’t need an account. After they sign in, they
            also see the prize note.
          </li>
          <li>
            <strong>Public leagues:</strong> any signed-in player can find the league and see its
            name, picture and number of players. They can join at once, and then they see what every
            player in the league sees, including the prize note.
          </li>
          <li>
            <strong>Me:</strong> I run the database, so I can see everything in it except picks that
            are still locked. I look only when I need to fix a problem, answer you or keep the app
            safe.
          </li>
        </ul>
      </Section>

      <Section title="If someone invites you by email">
        <p>
          A league admin can enter your email address to invite you. The app sends you one email for
          that league and keeps your address until you join or the invite is cancelled. If you don’t
          want your address kept, write to me and I will delete it.
        </p>
        <p>
          A league admin can also add the names of players who don’t use the app. If your name was
          added and you want it removed, ask the admin or write to me.
        </p>
      </Section>

      <Section title="Companies that help run the app">
        <p>
          These companies handle information for the app. I don’t give them your information for
          their own advertising.
        </p>
        <Facts
          labels={['What it does', 'What it gets']}
          facts={[
            {
              name: 'Vercel',
              values: [
                'Runs the website',
                'Everything your browser sends and receives, including your IP address',
              ],
            },
            {
              name: 'Neon',
              values: ['Holds the database', 'Everything in the list above'],
            },
            {
              name: 'Resend',
              values: [
                'Sends emails',
                'Your email address and the text of each email. Resend says that it keeps emails for 30 days',
              ],
            },
            {
              name: 'Google',
              values: [
                'Sign-in, if you choose it',
                'That you signed in to Kickoff Club with Google',
              ],
            },
            {
              name: 'Google Cloud',
              values: ['Holds the backups', 'Encrypted copies of the database'],
            },
            {
              name: 'GitHub',
              values: [
                'Runs scheduled jobs, such as backups',
                'The database for a short time while it makes each backup',
              ],
            },
            {
              name: 'Anthropic',
              values: [
                'Reads images and answers questions for league admins',
                'See the next section',
              ],
            },
          ]}
        />
        <p>
          The database, the website’s servers and the backups are in the United States, and Resend
          stores email data there. This means that your information leaves Canada, and that United
          States law can apply to it.
        </p>
        <p>
          The companies that provide match data don’t get any information about you. If the law
          requires me to give information to someone, I will give only what is required.
        </p>
      </Section>

      <Section title="AI features">
        <ul>
          <li>
            <strong>League admins</strong> can upload a screenshot, a spreadsheet file or an image
            of team logos for AI to read, and can ask an assistant about their league. The app then
            sends that file, or the league’s player names, results and open picks, to Anthropic. It
            doesn’t send email addresses from your account. Anthropic says that it deletes this
            within 30 days in most cases.
          </li>
          <li>
            <strong>Uploaded screenshots</strong> are not kept in the app. What the AI read from
            them, such as names and points, is kept until the admin saves or deletes the import, or
            the league is deleted.
          </li>
          <li>
            <strong>Players</strong> can connect their own AI app, such as Claude. It can read what
            that player can see, including the names, points and open picks of others in their
            leagues. It can’t change anything. The company behind that AI app then handles the
            information under its own policy.
          </li>
          <li>
            You can see your connected apps in Profile, look at what they read in the last 90 days,
            and disconnect them.
          </li>
        </ul>
      </Section>

      <Section title="How Google information is used">
        <p>
          If you sign in with Google, the app gets your name, email address, profile picture address
          and Google account ID. It uses your email address and ID to sign you in, and your name as
          your first display name, which you can change. It doesn’t use the picture. It can’t read
          your Gmail, contacts, calendar or files. Google information is stored and deleted with the
          rest of your account, and is shared only with the companies above that store it for the
          app.
        </p>
      </Section>

      <Section title="Emails">
        <p>
          The app sends sign-in codes, league invites, deadline reminders, a message when picks
          open, and news about a league you play in, such as the end of a season. You can turn off
          reminders and the “picks are open” emails in Profile. To stop the others, write to me.
        </p>
      </Section>

      <Section title="Cookies and storage in your browser">
        <p>The app uses only what it needs to work. It has no advertising or tracking cookies.</p>
        <Facts
          labels={['Why', 'How long']}
          facts={[
            {
              name: 'Sign-in cookies',
              values: [
                'To sign you in and keep you signed in',
                'Up to 30 days after you last used the app',
              ],
            },
            { name: 'Theme cookie', values: ['To remember light or dark', '1 year'] },
            {
              name: 'Invite cookie',
              values: ['To bring you back to an invite after you sign in', '1 hour'],
            },
            {
              name: 'Your own picks',
              values: [
                'To show them to you before the deadline',
                'Until you clear your browser’s data for the app',
              ],
            },
            {
              name: 'Small notes, such as the email address you typed at sign-in, your last page, and whether you closed the install message',
              values: [
                'To make the app easier to use',
                'The email address and last page go when you close the tab. The install note stays until you clear your browser’s data',
              ],
            },
          ]}
        />
      </Section>

      <Section title="Backups">
        <p>
          The app makes an encrypted copy of the whole database every night, and at some other
          times. Only I have the key that opens the copies. Each copy is deleted after 240 days. I
          can’t remove one person from a copy that already exists. If I ever have to restore a copy,
          I will delete again any account that was deleted after the copy was made.
        </p>
        <p>
          I sometimes test changes on a separate copy of the database, held by the same companies.
        </p>
      </Section>

      <Section title="Deleting your account">
        <p>
          Open Profile, then Delete my account. This removes your account, settings, sign-ins,
          league places and picks from the live app straight away. If you are the only admin of a
          league with other players, first make someone else its admin or delete the league.
        </p>
        <p>Some things stay:</p>
        <ul>
          <li>
            Your name can stay in a league’s list of admin actions, for example “Sam was removed”.
            Write to me if you want it taken out.
          </li>
          <li>Copies stay in encrypted backups for up to 240 days.</li>
          <li>Emails that were already sent stay in inboxes, and at Resend for up to 30 days.</li>
          <li>An open invite to your email address stays until it is used or cancelled.</li>
          <li>
            The copy of your picks in your browser stays until you clear your browser’s data for the
            app.
          </li>
        </ul>
      </Section>

      <Section title="Your choices">
        <p>
          You can change your name, time zone and email settings in Profile. You can also write to
          me to:
        </p>
        <ul>
          <li>get a copy of the information the app has about you</li>
          <li>correct something, including your email address</li>
          <li>have something deleted</li>
          <li>ask a question or make a complaint about privacy</li>
        </ul>
        <p>
          I will answer within 30 days. I may ask you to show that the account is yours, for example
          by writing from its email address.
        </p>
        <p>
          If you aren’t happy with my answer, you can contact the{' '}
          <a href="https://www.oipc.bc.ca">
            Office of the Information and Privacy Commissioner for British Columbia
          </a>{' '}
          or the <a href="https://www.priv.gc.ca">Office of the Privacy Commissioner of Canada</a>.
        </p>
      </Section>

      <Section title="Age">
        <p>
          Kickoff Club is for people aged {MINIMUM_AGE} and over. If you believe that someone
          younger has an account, write to me and I will delete it.
        </p>
      </Section>

      <Section title="Safety">
        <p>
          The app uses encrypted connections, has no passwords to steal, and limits who can reach
          the database. No app can promise perfect safety. If something happens to your information
          that could seriously harm you, I will tell you and the privacy regulators as the law
          requires.
        </p>
      </Section>

      <Section title="Changes to this policy">
        <p>
          If I change this policy, I will change the date at the top. If a change is important, I
          will tell you in the app or by email before it starts.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          {OWNER} is responsible for privacy at Kickoff Club. Write to <Contact />.
        </p>
      </Section>
    </LegalPage>
  );
}
