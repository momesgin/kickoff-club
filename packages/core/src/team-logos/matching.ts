/**
 * Matches uploaded logo files to teams by their file names (#211). It only looks at names, so a
 * later way of getting logos, like cutting one image of every team's logo into pieces (#212), can
 * name its pieces and use the same matching and the same check screen.
 */

export interface MatchableTeam {
  id: string;
  name: string;
  shortName: string;
  code: string;
}

/**
 * What we think a file is.
 * - `matched`: one team fits clearly.
 * - `check`: a few teams fit, or another file fits the same team better; the admin picks.
 * - `none`: nothing fits; the admin picks a team or leaves the file out.
 */
export type LogoMatch =
  | { status: 'matched'; teamId: string }
  | { status: 'check'; candidates: string[] }
  | { status: 'none' };

/** Words that say what the file is, not which team. */
const NOISE = new Set([
  'logo',
  'logos',
  'crest',
  'badge',
  'emblem',
  'icon',
  'shield',
  'fc',
  'afc',
  'cf',
  'sc',
  'club',
  'football',
  'final',
  'copy',
  'new',
  'old',
  'official',
  'transparent',
  'hd',
  'small',
  'large',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'svg',
  'the',
  'and',
]);

/** Everyday names for teams, by the team's own name with the noise taken out. */
const ALIASES: Record<string, string[]> = {
  'manchester united': ['man utd', 'man united', 'mufc', 'mun'],
  'manchester city': ['man city', 'mcfc', 'mci'],
  'tottenham hotspur': ['spurs', 'tottenham', 'thfc'],
  'wolverhampton wanderers': ['wolves'],
  'nottingham forest': ['forest', 'nottm forest', 'nffc'],
  'crystal palace': ['palace', 'cpfc'],
  'aston villa': ['villa', 'avfc'],
  'west ham united': ['west ham', 'hammers', 'whu'],
  'newcastle united': ['newcastle', 'nufc'],
  'brighton hove albion': ['brighton', 'bhafc'],
  'leeds united': ['leeds', 'lufc'],
  'leicester city': ['leicester', 'lcfc'],
  'sheffield united': ['sheffield utd', 'sheff utd', 'blades'],
  'afc bournemouth': ['bournemouth'],
  bournemouth: ['afcb'],
  'west bromwich albion': ['west brom', 'wba'],
  'queens park rangers': ['qpr'],
  'paris saint germain': ['psg', 'paris'],
  'bayern munchen': ['bayern', 'bayern munich'],
  'borussia dortmund': ['dortmund', 'bvb'],
  'atletico madrid': ['atletico', 'atleti'],
  'inter milan': ['inter'],
  internazionale: ['inter'],
};

/** Lower case, no accents, no file extension, no punctuation, no noise words or version tags. */
export const normaliseLogoName = (name: string): string =>
  tokens(name.replace(/\.[a-z0-9]{2,5}$/i, '')).join(' ');

const tokens = (text: string): string[] =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .split(/[^a-z0-9]+/)
    .filter(
      (word) =>
        word !== '' &&
        !NOISE.has(word) &&
        !/^v?\d+$/.test(word) && // a year, a size or a version, like 2024 or v2
        !/^\d+x\d+$/.test(word) && // 512x512
        !/^\d+px$/.test(word),
    );

/** How well a file name fits a team, from 0 (not at all) to 1 (exactly). */
const score = (file: string, team: MatchableTeam): number => {
  if (file === '') return 0;
  const name = tokens(team.name).join(' ');
  const keys = new Set([
    name,
    tokens(team.shortName).join(' '),
    ...(ALIASES[name] ?? []),
  ]);
  keys.delete('');
  const code = team.code.toLowerCase();

  if (keys.has(file) || file === code) return 1;

  const fileWords = file.split(' ');
  let best = 0;
  for (const key of keys) {
    const keyWords = key.split(' ');
    // The file name holds the team's whole name, like "arsenal home" for Arsenal.
    if (key.length >= 4 && containsRun(fileWords, keyWords)) best = Math.max(best, 0.9);
    // Each word of the file starts a word of the team's name, in order, like "man" or "brigh".
    if (startsWords(fileWords, keyWords)) best = Math.max(best, 0.7);
    // A small typing slip, like "arsnal".
    const close = similarity(file, key);
    if (close >= 0.8) best = Math.max(best, close * 0.85);
  }
  return best;
};

const containsRun = (words: string[], run: string[]): boolean =>
  words.some((_, start) => run.every((word, i) => words[start + i] === word));

const startsWords = (prefixes: string[], words: string[]): boolean => {
  let at = 0;
  for (const prefix of prefixes) {
    while (at < words.length && !words[at]?.startsWith(prefix)) at += 1;
    if (at === words.length) return false;
    at += 1;
  }
  return prefixes.length > 0;
};

/** 1 minus the edit distance over the longer length. */
const similarity = (a: string, b: string): number => {
  const longer = Math.max(a.length, b.length);
  if (longer === 0) return 1;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
    }
    previous = current;
  }
  return 1 - (previous[b.length] ?? longer) / longer;
};

const SURE = 0.9;
const POSSIBLE = 0.6;

/**
 * Matches each file name to a team. A file is `matched` only when one team fits clearly and no
 * other file fits that team better; otherwise the admin checks it.
 */
export const matchLogoNames = (names: string[], teams: MatchableTeam[]): LogoMatch[] => {
  const ranked = names.map((name) => {
    const file = normaliseLogoName(name);
    return teams
      .map((team) => ({ teamId: team.id, score: score(file, team) }))
      .filter((fit) => fit.score >= POSSIBLE)
      .sort((a, b) => b.score - a.score);
  });

  const results: { match: LogoMatch; score: number }[] = ranked.map((fits) => {
    const [top, runnerUp] = fits;
    if (!top) return { match: { status: 'none' }, score: 0 };
    if (top.score >= SURE && (runnerUp === undefined || top.score - runnerUp.score > 0.05)) {
      return { match: { status: 'matched', teamId: top.teamId }, score: top.score };
    }
    return {
      match: { status: 'check', candidates: fits.slice(0, 3).map((fit) => fit.teamId) },
      score: top.score,
    };
  });

  // Two files for one team: the better fit keeps it, and the admin checks the other.
  const keeper = new Map<string, number>();
  results.forEach((result, index) => {
    if (result.match.status !== 'matched') return;
    const held = keeper.get(result.match.teamId);
    if (held === undefined || (results[held]?.score ?? 0) < result.score) {
      keeper.set(result.match.teamId, index);
    }
  });
  return results.map((result, index) =>
    result.match.status === 'matched' && keeper.get(result.match.teamId) !== index
      ? { status: 'check', candidates: [result.match.teamId] }
      : result.match,
  );
};
