export interface TimeZoneOption {
  /** The IANA id we store, e.g. `America/Vancouver`. */
  readonly value: string;
  /** What people read, e.g. `Vancouver · Pacific Time (GMT−8)`. */
  readonly label: string;
}

const zoneName = (zone: string, style: 'longGeneric' | 'shortOffset', at: Date, locale: string) =>
  new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: style })
    .formatToParts(at)
    .find((part) => part.type === 'timeZoneName')?.value ?? '';

/** Minutes ahead of UTC at `at`, for sorting. Daylight saving moves it, so it depends on the date. */
const offsetMinutes = (zone: string, at: Date): number => {
  // "GMT", "GMT+5", "GMT-3:30"
  const match = /GMT([+-])(\d{1,2})(?::(\d{2}))?/.exec(zoneName(zone, 'shortOffset', at, 'en'));
  if (!match) return 0;
  const [, sign, hours = '0', minutes = '0'] = match;
  return (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes));
};

/** The short name on the profile page: the city, e.g. `Vancouver` for `America/Vancouver`. */
export const timeZoneCity = (zone: string): string =>
  zone === 'UTC' ? 'UTC' : (zone.split('/').at(-1) ?? zone).replaceAll('_', ' ');

/**
 * A readable name for an IANA time zone. The ids name a city under its continent
 * (`America/Vancouver` is Vancouver, Canada), which people misread as a country, so we lead with
 * the city and add the zone's everyday name and its current offset from GMT.
 */
export const timeZoneLabel = (zone: string, at: Date, locale = 'en'): string => {
  if (zone === 'UTC') return 'UTC · Coordinated Universal Time';
  const city = timeZoneCity(zone);
  const name = zoneName(zone, 'longGeneric', at, locale);
  const offset = zoneName(zone, 'shortOffset', at, locale).replace('-', '−');
  return name && name !== offset ? `${city} · ${name} (${offset})` : `${city} (${offset})`;
};

/**
 * The time zones to choose from, west to east, so neighbours sit together: someone in Vancouver
 * finds Los Angeles and Seattle-area zones next to theirs. Ties sort by city.
 */
export const timeZoneOptions = (
  zones: readonly string[],
  at: Date,
  locale = 'en',
): TimeZoneOption[] =>
  zones
    .map((zone) => ({
      zone,
      offset: offsetMinutes(zone, at),
      label: timeZoneLabel(zone, at, locale),
    }))
    .sort((a, b) => a.offset - b.offset || a.label.localeCompare(b.label, locale))
    .map(({ zone, label }) => ({ value: zone, label }));
