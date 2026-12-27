import type { Browser } from '@playwright/test';

/** What a badge needs to know about a club. */
export interface BadgeTeam {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly mainColour: string;
  readonly backupColour: string;
}

/**
 * Made-up badges for the videos. The clubs' own logos are their trademarks, so these are plain
 * shapes in the club's colours with its three letters, and look like no club's real badge.
 */
const SHAPES = [
  // A shield, a circle, a hexagon and a rounded square, in a 100 by 100 box.
  'M50 5 L90 16 V52 C90 74 72 88 50 96 C28 88 10 74 10 52 V16 Z',
  'M50 5 A45 45 0 1 1 50 95 A45 45 0 1 1 50 5 Z',
  'M50 4 L90 27 V73 L50 96 L10 73 V27 Z',
  'M26 7 H74 Q93 7 93 26 V74 Q93 93 74 93 H26 Q7 93 7 74 V26 Q7 7 26 7 Z',
] as const;

const PATTERNS = [
  // Half and half, stripes, a sash, hoops and a chevron.
  '<path d="M50 0H100V100H50Z"/>',
  '<path d="M16 0H32V100H16ZM68 0H84V100H68Z"/>',
  '<path d="M0 12L12 0L100 88L88 100Z"/>',
  '<path d="M0 12H100V26H0ZM0 74H100V88H0Z"/>',
  '<path d="M0 6L50 34L100 6V22L50 50L0 22Z"/>',
] as const;

const badge = (team: BadgeTeam, index: number): string => {
  const shape = SHAPES[index % SHAPES.length] ?? SHAPES[0];
  const pattern = PATTERNS[index % PATTERNS.length] ?? PATTERNS[0];
  const { mainColour: main, backupColour: backup, code } = team;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
    <clipPath id="${code}"><path d="${shape}"/></clipPath>
    <g clip-path="url(#${code})">
      <path d="M0 0H100V100H0Z" fill="${main}"/>
      <g fill="${backup}">${pattern}</g>
      <path d="M0 36H100V68H0Z" fill="${main}"/>
      <text x="50" y="61" text-anchor="middle" font-family="Arial, Helvetica, sans-serif"
        font-size="26" font-weight="700" fill="${backup}">${code}</text>
    </g>
    <path d="${shape}" fill="none" stroke="#9A9AA5" stroke-width="3"/>
  </svg>`;
};

const COLUMNS = 5;

/** Draws the badges in a browser: one PNG for each team, and one picture of them all, named. */
export const drawBadges = async (browser: Browser, teams: readonly BadgeTeam[]) => {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 1120 },
    // Its own, not the test's phone and signed-in player.
    storageState: { cookies: [], origins: [] },
  });
  try {
    const page = await context.newPage();
    const cells = teams.map(
      (team, index) =>
        `<figure>${badge(team, index)}<figcaption>${team.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</figcaption></figure>`,
    );
    await page.setContent(`<style>
      body { margin: 0; padding: 30px; background: transparent; }
      body.sheet { background: #26262e; }
      main { display: grid; grid-template-columns: repeat(${String(COLUMNS)}, 1fr); gap: 30px 0; }
      figure { margin: 0; text-align: center; }
      svg { display: block; width: 180px; height: 180px; margin: 0 auto 14px; }
      figcaption { color: #fff; font: 600 18px Arial, Helvetica, sans-serif; }
    </style><main>${cells.join('')}</main>`);
    const single = page.locator('svg');
    const badges = [];
    for (const [index, team] of teams.entries()) {
      badges.push({
        teamId: team.id,
        png: await single.nth(index).screenshot({ omitBackground: true }),
      });
    }
    await page.evaluate(() => {
      document.body.className = 'sheet';
    });
    return { badges, sheet: await page.screenshot({ fullPage: true }) };
  } finally {
    await context.close();
  }
};

/** A made-up logo for Office Picks: an office mug with a football on it. */
const LEAGUE_LOGO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <path d="M0 0H100V100H0Z" fill="#1F6F78"/>
  <g transform="translate(-5 -2)">
    <path d="M70 40H76A11 11 0 0 1 76 64H70" fill="none" stroke="#FFF" stroke-width="7"/>
    <path d="M20 27H72V66Q72 78 60 78H32Q20 78 20 66Z" fill="#FFF"/>
    <g fill="none" stroke="#17171C" stroke-width="3">
      <circle cx="46" cy="52" r="17"/>
      <path d="M46 44V35M53.6 49.5L62 46.7M50.7 58.5L56 65.8M41.3 58.5L36 65.8M38.4 49.5L30 46.7"/>
    </g>
    <path d="M46 44L53.6 49.5L50.7 58.5H41.3L38.4 49.5Z" fill="#17171C"/>
  </g>
</svg>`;

/** Draws the logo of Office Picks, as a small square PNG like the app's own uploads. */
export const drawLeagueLogo = async (browser: Browser): Promise<Buffer> => {
  const context = await browser.newContext({
    viewport: { width: 256, height: 256 },
    deviceScaleFactor: 1,
    storageState: { cookies: [], origins: [] },
  });
  try {
    const page = await context.newPage();
    await page.setContent(`<style>body { margin: 0 } svg { display: block }</style>${LEAGUE_LOGO}`);
    return await page.screenshot();
  } finally {
    await context.close();
  }
};
