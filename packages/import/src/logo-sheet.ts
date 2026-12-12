import { z } from 'zod';

/**
 * Where a logo sits in the image, in thousandths of its width and height from the top left
 * (0 to 1000). Thousandths, not pixels, so the box still fits if the image was resized on the way.
 */
const boxSchema = z.object({
  left: z.int(),
  top: z.int(),
  right: z.int(),
  bottom: z.int(),
});

/**
 * What one image with many team logos says (#212): a box and a team name for each logo. Every
 * field is always present, so the model's output can be held to the schema exactly.
 */
export const logoSheetSchema = z.object({
  kind: z.enum(['logos', 'other']),
  logos: z.array(
    z.object({
      /** The team's name: as printed by the logo, or from the badge itself when nothing is. */
      name: z.string(),
      /** `printed`: the name is written by the logo. `badge`: it was recognised from the badge. */
      named_by: z.enum(['printed', 'badge']),
      box: boxSchema,
    }),
  ),
  /** Anything odd the reader noticed: logos cut off, names it couldn't read. */
  doubts: z.array(z.string()),
});

export type LogoSheet = z.infer<typeof logoSheetSchema>;
export type LogoSheetEntry = LogoSheet['logos'][number];
export type LogoBox = LogoSheetEntry['box'];
