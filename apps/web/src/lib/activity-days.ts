export interface Day<Item> {
  /** "Today", "Yesterday" or "Mon 1 Dec". */
  readonly label: string;
  readonly items: readonly Item[];
}

const dayKey = (at: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);

/**
 * Groups an activity log by day in the viewer's time zone, keeping the entries' order, and gives
 * each line its time ("09:12") and an ISO date-time for the `<time>` element.
 */
export const groupByDay = <Entry extends { readonly at: Date }, Item>(
  entries: readonly Entry[],
  timeZone: string,
  now: Date,
  item: (entry: Entry, when: { readonly time: string; readonly dateTime: string }) => Item,
): Day<Item>[] => {
  const today = dayKey(now, timeZone);
  const yesterday = dayKey(new Date(now.getTime() - 24 * 60 * 60 * 1000), timeZone);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' });
  const date = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  const days = new Map<string, { label: string; items: Item[] }>();
  for (const entry of entries) {
    const key = dayKey(entry.at, timeZone);
    const label =
      key === today
        ? 'Today'
        : key === yesterday
          ? 'Yesterday'
          : date.format(entry.at).replace(',', '');
    const day = days.get(key) ?? { label, items: [] };
    day.items.push(item(entry, { time: time.format(entry.at), dateTime: entry.at.toISOString() }));
    days.set(key, day);
  }
  return [...days.values()];
};
