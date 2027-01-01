import Link from 'next/link';

import { FOOTBALL_DATA_CREDIT, MINIMUM_AGE } from '../_legal/details.ts';
import { Contact, LegalPage, MissingLegalPage, Section } from '../_legal/LegalPage.tsx';
import { legalOwner } from '../_legal/owner.ts';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Terms of use' };

export default function TermsPage() {
  const owner = legalOwner();
  if (!owner) return <MissingLegalPage title="Terms of use" what="terms of use" />;

  return (
    <LegalPage title="Terms of use" other={{ label: 'Privacy policy', href: '/privacy' }}>
      <p>
        These are the rules for using Kickoff Club. The app is made and run by one person,{' '}
        {owner.name}, in British Columbia, Canada. In these terms, “I” means {owner.name}, and “you”
        means anyone who uses the app. If you use the app, you agree to these terms. If you don’t
        agree, please don’t use it.
      </p>

      <Section title="Who can use it">
        <p>
          You must be at least {MINIMUM_AGE} years old. If you are under the age of majority where
          you live (19 in British Columbia), ask a parent or guardian to read these terms with you
          and agree to them.
        </p>
        <p>
          Use your own email address, and keep your email account safe, because anyone who can open
          your email can sign in as you.
        </p>
      </Section>

      <Section title="It’s a free game, not betting">
        <ul>
          <li>
            Kickoff Club is free. It never takes, holds or pays out money, and it gives no prizes.
          </li>
          <li>
            A league admin can write a prize note. Anything that the people in a private league
            arrange between themselves is their own responsibility, and must be legal where they
            live. Kickoff Club isn’t part of it and doesn’t check it.
          </li>
          <li>Public leagues can’t ask for money to join.</li>
          <li>Don’t use Kickoff Club to run a betting business.</li>
        </ul>
      </Section>

      <Section title="Names, pictures and behaviour">
        <p>
          Other people see your display name, league names, prize notes and pictures. Don’t use
          anything that:
        </p>
        <ul>
          <li>is hateful, sexual, threatening or meant to hurt someone</li>
          <li>pretends to be another person, a club or an organization</li>
          <li>shares someone’s private information</li>
          <li>breaks the law, or uses a picture that you don’t have the right to use</li>
        </ul>
        <p>Also, don’t:</p>
        <ul>
          <li>
            try to break into the app, get around its limits or see picks that are still locked
          </li>
          <li>use many accounts to win, or use the app to send unwanted invites</li>
          <li>copy large amounts of data from the app</li>
        </ul>
        <p>
          What you add stays yours. You allow me to store it and show it in the app, so that the app
          can work. If you invite people by email, or add their names, make sure that they are fine
          with it.
        </p>
      </Section>

      <Section title="What I can do">
        <p>
          I can change or remove a name, picture or league, remove a player from a league, or close
          an account if these terms are broken or if the app or its players are at risk. When I can,
          I will tell you why. If you think that I made a mistake, write to me.
        </p>
        <p>
          To report a rude name or another problem, write to <Contact email={owner.email} />.
        </p>
      </Section>

      <Section title="League admins">
        <p>
          The person who makes a league is its admin. Admins can approve and remove players, change
          some settings and set starting points. An admin can also delete the league for everyone.
          Disagreements inside a league are for its admin and players to settle.
        </p>
      </Section>

      <Section title="Scores, deadlines and tables">
        <ul>
          <li>
            Match times and scores come from other companies. They can be late, wrong or missing.
          </li>
          <li>
            Points come from the final score that the app receives. If a score is corrected later,
            points and tables can change.
          </li>
          <li>
            Save your picks before the deadline. Picks can’t be added or changed after it, even if
            you had a problem with your internet, your device or the app.
          </li>
          <li>Reminder emails can be late or go missing, so please don’t depend on them.</li>
          <li>Don’t use the app’s scores for betting or for any decision that matters.</li>
        </ul>
        <p>{FOOTBALL_DATA_CREDIT}.</p>
      </Section>

      <Section title="No link to the Premier League or its clubs">
        <p>
          Kickoff Club is an independent fan project. It is not connected to, approved by or paid
          for by the Premier League, any club or any other football organization. Their names and
          logos belong to them.
        </p>
      </Section>

      <Section title="AI features and connected apps">
        <p>
          AI can make mistakes. Check what it reads or suggests before you save it. If you connect
          your own AI app to Kickoff Club, you choose to share what you can see here with that app.
        </p>
      </Section>

      <Section title="Changes, breaks and closing the app">
        <p>
          I work on this app in my own time. I can change it, pause it or close it. If I plan to
          close it, I will try to tell you first, so that you can save what you want to keep.
        </p>
      </Section>

      <Section title="Ending your account">
        <p>
          You can stop at any time: open Profile, then Delete my account. The{' '}
          <Link href="/privacy">privacy policy</Link> explains what is removed and what stays for a
          while.
        </p>
      </Section>

      <Section title="Responsibility">
        <p>
          The app is free and is offered as it is. I do my best, but I don’t promise that it will
          always work, be correct or keep your data without loss.
        </p>
        <p>
          As far as the law allows, I am not responsible for losses that come from using the app or
          from not being able to use it. This includes lost picks, points or prizes, and anything
          that happens between players. Nothing in these terms takes away rights that the law gives
          you and that can’t be removed by agreement.
        </p>
      </Section>

      <Section title="Law">
        <p>
          The laws of British Columbia, and the laws of Canada that apply there, cover these terms.
          Any court case about them goes to the courts of British Columbia, unless the law where you
          live gives you the right to use your own courts.
        </p>
      </Section>

      <Section title="Changes to these terms">
        <p>
          If I change these terms, I will change the date at the top. If a change is important, I
          will tell you in the app or by email before it starts. If you keep using the app after
          that, you agree to the new terms.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          {owner.name}, <Contact email={owner.email} />.
        </p>
      </Section>
    </LegalPage>
  );
}
