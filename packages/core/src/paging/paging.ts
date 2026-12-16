/** Rows on one page of a long table or list (#449), as FPL shows them. */
export const PAGE_SIZE = 50;

/** The most rows a reader may ask for in one page. */
export const MAX_PAGE_SIZE = 100;

/** How many pages `total` rows fill. Always at least one, so an empty list still has a page 1. */
export const pageCount = (total: number, size: number = PAGE_SIZE): number =>
  Math.max(1, Math.ceil(total / size));

/** The page a row at `position` (counting from 1) is on. */
export const pageOf = (position: number, size: number = PAGE_SIZE): number =>
  Math.max(1, Math.ceil(position / size));

/** A page number brought inside 1 to `pages`. */
export const clampPage = (page: number, pages: number): number =>
  Math.min(Math.max(1, Math.floor(page)), Math.max(1, pages));

/** How many rows come before `page`: the SQL offset. */
export const pageOffset = (page: number, size: number = PAGE_SIZE): number => (page - 1) * size;

export interface AroundWindow {
  readonly offset: number;
  readonly limit: number;
}

/**
 * The rows to show around a player who is not on the page (#449): the player and up to `reach`
 * rows above and below them, as an offset and limit. Undefined when the player is on the page,
 * or has no row.
 */
export const aroundWindow = ({
  position,
  page,
  size = PAGE_SIZE,
  reach = 2,
}: {
  position: number | undefined;
  page: number;
  size?: number;
  reach?: number;
}): AroundWindow | undefined => {
  if (position === undefined || pageOf(position, size) === page) return undefined;
  const first = Math.max(1, position - reach);
  return { offset: first - 1, limit: position + reach - first + 1 };
};
