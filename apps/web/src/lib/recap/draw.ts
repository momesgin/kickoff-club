import { dark, palette } from '@kickoff/tokens';

import type { RecapPicture, RecapRow } from './view.ts';

/** The picture's width in pixels. Its height follows the winners and the rows. */
export const RECAP_WIDTH = 1080;

/** The font families as canvas takes them, e.g. `'Space Grotesk', sans-serif`. */
export interface RecapFonts {
  readonly display: string;
  readonly body: string;
}

type Context = CanvasRenderingContext2D;

const EDGE = 48;
const RIGHT = RECAP_WIDTH - EDGE;
const HERO_TOP = 190;
const ROW = 74;
/** Room above the first row and under the last one, inside the table's card. */
const CARD_PADDING = 12;
const FOOTER = 84;

/** The winners' names on one line: huge for a short one, smaller until they all fit. */
const NAMES_HEIGHT = 150;
const NAMES_MIN = 60;

/** Where each part goes, from top to bottom. */
const layout = (picture: RecapPicture) => {
  const pointsAt = HERO_TOP + NAMES_HEIGHT + 48;
  const detailAt = pointsAt + 60;
  const cardTop = (picture.detail === undefined ? pointsAt : detailAt) + 54;
  const cardHeight = picture.rows.length * ROW + 2 * CARD_PADDING;
  return { pointsAt, detailAt, cardTop, cardHeight, height: cardTop + cardHeight + FOOTER };
};

export const recapHeight = (picture: RecapPicture): number => layout(picture).height;

/** The text, cut with "…" when it is wider than `width` in the current font. */
export const fitText = (context: Context, text: string, width: number): string => {
  if (context.measureText(text).width <= width) return text;
  // Array.from keeps an emoji or an accented letter whole.
  const letters = Array.from(text);
  while (letters.length > 1 && context.measureText(`${letters.join('')}…`).width > width) {
    letters.pop();
  }
  return `${letters.join('').trimEnd()}…`;
};

const joinNames = (names: readonly string[]) => names.join(' & ');

/** "Sara & Kaveh & Mo" on one line. When it is too wide, the longest names are cut with "…". */
export const fitNames = (context: Context, names: readonly string[], width: number): string => {
  const widthOf = (name: string) => context.measureText(name).width;
  // The widest any name may be: lowered until the whole line fits.
  let widest = Math.max(...names.map(widthOf));
  let line = joinNames(names);
  while (widthOf(line) > width && widest > 0) {
    widest -= 10;
    line = joinNames(names.map((name) => fitText(context, name, widest)));
  }
  return line;
};

/**
 * Draws the recap on a canvas `RECAP_WIDTH` wide and `recapHeight` high, in the app's dark look
 * whatever the admin's theme: the round's winner or winners on top, and the table under them.
 */
export const drawRecap = (context: Context, picture: RecapPicture, fonts: RecapFonts): void => {
  const at = layout(picture);
  const middle = RECAP_WIDTH / 2;
  const text = (
    value: string,
    x: number,
    y: number,
    {
      font,
      colour = dark.textPrimary,
      align = 'left',
      width,
    }: { font: string; colour?: string; align?: CanvasTextAlign; width?: number },
  ) => {
    context.font = font;
    context.fillStyle = colour;
    context.textAlign = align;
    context.fillText(width === undefined ? value : fitText(context, value, width), x, y);
  };
  const display = (size: number) => `700 ${String(size)}px ${fonts.display}`;
  const body = (weight: number, size: number) =>
    `${String(weight)} ${String(size)}px ${fonts.body}`;

  context.direction = 'ltr';
  context.textBaseline = 'middle';
  context.fillStyle = dark.bgPage;
  context.fillRect(0, 0, RECAP_WIDTH, at.height);
  drawGlow(context);

  text(picture.league, EDGE + 8, 72, { font: display(40), width: 640 });
  text(picture.round, RIGHT - 8, 72, { font: body(600, 34), align: 'right' });

  text(picture.winnerLabel.toUpperCase(), middle, 158, {
    font: body(700, 32),
    colour: dark.accentBrand,
    align: 'center',
  });
  let size = NAMES_HEIGHT;
  context.font = display(size);
  while (size > NAMES_MIN && context.measureText(joinNames(picture.winners)).width > RIGHT - EDGE) {
    size -= 2;
    context.font = display(size);
  }
  text(fitNames(context, picture.winners, RIGHT - EDGE), middle, HERO_TOP + NAMES_HEIGHT / 2, {
    font: display(size),
    align: 'center',
  });
  text(picture.points, middle, at.pointsAt, {
    font: display(60),
    colour: dark.accentBrand,
    align: 'center',
  });
  if (picture.detail !== undefined) {
    text(picture.detail, middle, at.detailAt, {
      font: body(500, 32),
      colour: dark.textOnHeaderMuted,
      align: 'center',
    });
  }

  box(context, EDGE, at.cardTop, RIGHT - EDGE, at.cardHeight, 28, dark.bgSurface);
  context.strokeStyle = dark.borderDefault;
  context.lineWidth = 2;
  context.stroke();
  picture.rows.forEach((row, index) => {
    const y = at.cardTop + CARD_PADDING + (index + 0.5) * ROW;
    if (row.winner) box(context, EDGE + 12, y - 35, RIGHT - EDGE - 24, 70, 18, dark.bgYou);
    text(row.place, EDGE + 32, y, { font: body(600, 33), colour: dark.textSecondary });
    drawChange(context, row.change, EDGE + 108, y, body(700, 28));
    text(row.name, EDGE + 192, y, { font: body(600, 38), width: 480 });
    text(row.roundPoints, 840, y, {
      font: body(600, 36),
      colour: row.winner ? dark.accentBrand : dark.textSecondary,
      align: 'right',
    });
    text(row.total, RIGHT - 36, y, { font: display(44), align: 'right' });
  });

  const footerAt = at.height - FOOTER / 2;
  if (picture.more !== undefined) {
    text(picture.more, EDGE + 8, footerAt, { font: body(500, 30), colour: dark.textSecondary });
  }
  text('Kickoff Club', RIGHT - 8, footerAt, { font: display(30), align: 'right' });
  drawMark(context, RIGHT - 8 - context.measureText('Kickoff Club').width - 12 - 40, footerAt - 20);
};

const box = (
  context: Context,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  colour: string,
) => {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fillStyle = colour;
  context.fill();
};

/** A soft lime light behind the winner. */
const drawGlow = (context: Context) => {
  const glow = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  glow.addColorStop(0.1, palette.lime[600]);
  glow.addColorStop(1, 'transparent');
  context.save();
  context.globalAlpha = 0.5;
  context.translate(RECAP_WIDTH / 2, 120);
  context.scale(1150, 760);
  context.fillStyle = glow;
  context.beginPath();
  context.arc(0, 0, 1, 0, 2 * Math.PI);
  context.fill();
  context.restore();
};

/** ▲ and the places gained in green, ▼ and the places lost in red, or a grey dash. */
const drawChange = (
  context: Context,
  change: RecapRow['change'],
  x: number,
  y: number,
  font: string,
) => {
  if (change === undefined) return;
  context.font = font;
  context.textAlign = 'left';
  if (change === 0) {
    context.fillStyle = dark.textSecondary;
    context.fillText('–', x, y);
    return;
  }
  const tip = change > 0 ? -8 : 8;
  context.fillStyle = change > 0 ? dark.statusSuccessText : dark.statusDangerText;
  context.beginPath();
  context.moveTo(x, y - tip);
  context.lineTo(x + 20, y - tip);
  context.lineTo(x + 10, y + tip);
  context.closePath();
  context.fill();
  context.fillText(String(Math.abs(change)), x + 28, y);
};

/** The Kickoff Club mark, 40 pixels big, with the shapes of `Logo` in @kickoff/ui. */
const drawMark = (context: Context, x: number, y: number) => {
  context.save();
  context.translate(x, y);
  context.scale(40 / 32, 40 / 32);
  context.fillStyle = dark.textOnHeader;
  context.fill(new Path2D('M5.44 5.12H10.56V26.88H5.44Z'));
  context.fill(new Path2D('M17.104 16.32L25.552 26.88H18.992L13.104 19.52Z'));
  context.fillStyle = dark.accentBrand;
  context.fill(new Path2D('M5.44 9.5L11.725 15.782L18.579 5.12H24.666L12.595 23.898L5.44 16.739Z'));
  context.restore();
};

/** Draws the recap in the browser, with the page's own fonts, as a PNG file to share. */
export const makeRecapFile = async (picture: RecapPicture): Promise<File> => {
  const style = getComputedStyle(document.documentElement);
  const fonts = {
    display: style.getPropertyValue('--font-family-display').trim() || 'sans-serif',
    body: style.getPropertyValue('--font-family-body').trim() || 'sans-serif',
  };
  // The page may not have used these weights yet, and a canvas doesn't wait for a font.
  await Promise.all([
    document.fonts.load(`700 60px ${fonts.display}`),
    ...[500, 600, 700].map((weight) => document.fonts.load(`${String(weight)} 32px ${fonts.body}`)),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = RECAP_WIDTH;
  canvas.height = recapHeight(picture);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  drawRecap(context, picture, fonts);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });
  if (!blob) throw new Error('Couldn’t draw the recap');
  return new File([blob], recapFileName(picture), { type: 'image/png' });
};

/** "kickoff-club-matchweek-17.png". */
export const recapFileName = ({ round }: Pick<RecapPicture, 'round'>): string =>
  `kickoff-club-${round.toLowerCase().replaceAll(/[^a-z0-9]+/gu, '-')}.png`;
