// Calendar-date and IANA time-zone helpers (spec 1.5, 4.5). Pure code: no database, no fetch.
// Uses IANA time zone names (never fixed UTC offsets) so daylight saving changes are respected.
// Uses Temporal.PlainDate when available and falls back cleanly to Intl.DateTimeFormat for Safari / Node runtimes.

export const DEFAULT_TIME_ZONE = "Asia/Tashkent";

const COUNTRY_TIME_ZONES: Readonly<Record<string, string>> = {
  UZ: "Asia/Tashkent",
  KZ: "Asia/Almaty",
  KG: "Asia/Bishkek",
  TJ: "Asia/Dushanbe",
  TM: "Asia/Ashgabat",
  AE: "Asia/Dubai",
  SA: "Asia/Riyadh",
  HK: "Asia/Hong_Kong",
  CN: "Asia/Shanghai",
  SG: "Asia/Singapore",
  JP: "Asia/Tokyo",
  KR: "Asia/Seoul",
  IN: "Asia/Kolkata",
  PK: "Asia/Karachi",
  TR: "Europe/Istanbul",
  RU: "Europe/Moscow",
  DE: "Europe/Berlin",
  FR: "Europe/Paris",
  NL: "Europe/Amsterdam",
  IT: "Europe/Rome",
  ES: "Europe/Madrid",
  CH: "Europe/Zurich",
  AT: "Europe/Vienna",
  PL: "Europe/Warsaw",
  GB: "Europe/London",
  IE: "Europe/Dublin",
  US: "America/New_York",
  CA: "America/Toronto",
  AU: "Australia/Sydney",
  NZ: "Pacific/Auckland",
};

/** Picks an IANA time zone for the student's residence (or citizenship), falling back to Central Asia time. */
export function studentTimeZone(residenceCountry?: string | null, citizenship?: string | null): string {
  const res = residenceCountry?.trim().toUpperCase();
  if (res && COUNTRY_TIME_ZONES[res]) return COUNTRY_TIME_ZONES[res];
  const cit = citizenship?.trim().toUpperCase();
  if (cit && COUNTRY_TIME_ZONES[cit]) return COUNTRY_TIME_ZONES[cit];
  return DEFAULT_TIME_ZONE;
}

interface TemporalLike {
  Instant?: {
    fromEpochMilliseconds: (ms: number) => {
      toZonedDateTimeISO: (tz: string) => { toPlainDate: () => { toString: () => string } };
    };
  };
}

/**
 * Location-aware YYYY-MM-DD calendar date for `now` in the given IANA time zone.
 * Avoids the UTC midnight drift where 03:45 in Tashkent (UTC+5) was treated as yesterday.
 */
export function calendarDateInZone(timeZone: string = DEFAULT_TIME_ZONE, now: Date = new Date()): string {
  const temporal = (globalThis as { Temporal?: TemporalLike }).Temporal;
  if (temporal?.Instant) {
    try {
      return temporal.Instant.fromEpochMilliseconds(now.getTime()).toZonedDateTimeISO(timeZone).toPlainDate().toString();
    } catch {
      // Fall through to Intl if timeZone is unrecognized.
    }
  }
  try {
    // en-CA formats YYYY-MM-DD cleanly across Node and browsers.
    const formatted = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) return formatted;
  } catch {
    // Invalid timeZone name: fall back to DEFAULT_TIME_ZONE.
  }
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: DEFAULT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
