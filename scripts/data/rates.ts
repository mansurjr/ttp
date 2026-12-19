// Daily exchange rates from official sources (spec 4.5). Run once a day.
// Students come from every country (user decision, 19 Dec 2026), so every currency in the European Central Bank's
// reference rates is kept, plus a few central banks and official pegs. A currency with no official source has
// no rate, and the plan form then asks for the budget in USD. No unofficial sources.
// Every rate is stored as units of the currency per 1 US dollar.

import { paths, readJson, today, writeJson, type ExchangeRateRow } from "./lib";

interface RateResult {
  rows: ExchangeRateRow[];
  failed: { currency: string; source: string; reason: string }[];
}

// Kept even on a day the ECB leaves one out, so a missing rate shows up as a failure and the last saved rate stays.
const ECB_EXPECTED = ["EUR", "GBP", "HKD", "CNY", "KRW", "JPY", "CAD", "AUD", "CHF", "SEK", "HUF", "TRY", "MYR", "SGD", "PLN", "CZK", "NZD"];

async function get(url: string): Promise<string> {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

function ddmmyyyy(date: string): string {
  const [y, m, d] = date.split("-");
  return `${d}.${m}.${y}`;
}

function isoFromDdmmyyyy(text: string): string {
  const [d, m, y] = text.split(".");
  return `${y}-${m}-${d}`;
}

// Each function returns units of the local currency per 1 USD and the rate date.
const centralBanks: { currency: string; url: (date: string) => string; read: (body: string) => { rate: number; date: string } }[] = [
  {
    currency: "UZS",
    url: () => "https://cbu.uz/uz/arkhiv-kursov-valyut/json/USD/",
    read: (body) => {
      const [usd] = JSON.parse(body) as { Rate: string; Nominal: string; Date: string }[];
      return { rate: Number(usd.Rate) / Number(usd.Nominal), date: isoFromDdmmyyyy(usd.Date) };
    },
  },
  {
    currency: "KZT",
    url: (date) => `https://nationalbank.kz/rss/get_rates.cfm?fdate=${ddmmyyyy(date)}`,
    read: (body) => {
      const item = body.match(/<title>USD<\/title>\s*<description>([\d.]+)<\/description>\s*<quant>(\d+)<\/quant>/);
      const date = body.match(/<date>(\d{2}\.\d{2}\.\d{4})<\/date>/);
      if (!item) throw new Error("USD not found in the feed");
      return { rate: Number(item[1]) / Number(item[2]), date: date ? isoFromDdmmyyyy(date[1]) : today() };
    },
  },
  {
    currency: "KGS",
    url: () => "https://www.nbkr.kg/XML/daily.xml",
    read: (body) => {
      const item = body.match(/ISOCode="USD">\s*<Nominal>(\d+)<\/Nominal>\s*<Value>([\d,]+)<\/Value>/);
      const date = body.match(/Date="(\d{2}\.\d{2}\.\d{4})"/);
      if (!item) throw new Error("USD not found in the feed");
      return { rate: Number(item[2].replace(",", ".")) / Number(item[1]), date: date ? isoFromDdmmyyyy(date[1]) : today() };
    },
  },
  {
    currency: "TJS",
    url: (date) => `https://nbt.tj/ru/kurs/export_xml.php?date=${date}&export=xmlout`,
    read: (body) => {
      const item = body.match(/<CharCode>USD<\/CharCode>\s*<Nominal>(\d+)<\/Nominal>\s*<Name>[^<]*<\/Name>\s*<Value>([\d.]+)<\/Value>/);
      const date = body.match(/ValCurs Date="(\d{4}-\d{2}-\d{2})"/);
      if (!item) throw new Error("USD not found in the feed");
      return { rate: Number(item[2]) / Number(item[1]), date: date ? date[1] : today() };
    },
  },
  {
    // The Central Bank of Turkmenistan publishes no machine-readable feed we can reach.
    currency: "TMT",
    url: () => "https://www.cbt.tm/",
    read: () => {
      throw new Error("No official feed. Enter the rate by hand after checking cbt.tm (spec 1.5)");
    },
  },
];

// Official pegs to the US dollar.
const PEGS: { currency: string; units: number; source: string }[] = [
  { currency: "AED", units: 3.6725, source: "https://www.centralbank.ae/" },
  { currency: "SAR", units: 3.75, source: "https://www.sama.gov.sa/" },
  { currency: "QAR", units: 3.64, source: "https://www.qcb.gov.qa/" },
];

async function main(): Promise<void> {
  const date = today();
  const result: RateResult = { rows: [], failed: [] };

  for (const bank of centralBanks) {
    const url = bank.url(date);
    try {
      const { rate, date: rateDate } = bank.read(await get(url));
      result.rows.push({ currency: bank.currency, rate_date: rateDate, units_per_usd: Number(rate.toFixed(6)), kind: "official", source_url: url });
    } catch (error) {
      result.failed.push({ currency: bank.currency, source: url, reason: (error as Error).message });
    }
  }

  const ecbUrl = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml";
  try {
    const body = await get(ecbUrl);
    const ecbDate = body.match(/time='(\d{4}-\d{2}-\d{2})'/)?.[1] ?? date;
    const perEur = new Map<string, number>();
    for (const [, currency, rate] of body.matchAll(/currency='([A-Z]{3})' rate='([\d.]+)'/g)) perEur.set(currency, Number(rate));
    const usdPerEur = perEur.get("USD");
    if (!usdPerEur) throw new Error("USD not found in the ECB feed");
    // Every currency the ECB publishes, not only a fixed list.
    const currencies = [...new Set(["EUR", ...ECB_EXPECTED, ...[...perEur.keys()].filter((c) => c !== "USD")])];
    for (const currency of currencies) {
      const units = currency === "EUR" ? 1 / usdPerEur : (perEur.get(currency) ?? NaN) / usdPerEur;
      if (Number.isFinite(units)) {
        result.rows.push({ currency, rate_date: ecbDate, units_per_usd: Number(units.toFixed(6)), kind: "official", source_url: ecbUrl });
      } else {
        result.failed.push({ currency, source: ecbUrl, reason: "Not in the ECB reference rates" });
      }
    }
  } catch (error) {
    for (const currency of ECB_EXPECTED) result.failed.push({ currency, source: ecbUrl, reason: (error as Error).message });
  }

  for (const peg of PEGS) {
    result.rows.push({ currency: peg.currency, rate_date: date, units_per_usd: peg.units, kind: "peg", source_url: peg.source });
  }

  // If a source fails, keep the last saved rate and its date (spec 4.5).
  const previous = readJson<RateResult>(paths.ratesOut);
  for (const failure of result.failed) {
    const last = previous?.rows.find((r) => r.currency === failure.currency);
    if (last) result.rows.push(last);
  }

  writeJson(paths.ratesOut, result);
  console.log(`Wrote ${paths.ratesOut}`);
  for (const row of result.rows) console.log(`  ${row.currency} ${row.units_per_usd} per USD (${row.rate_date}, ${row.kind})`);
  for (const failure of result.failed) console.log(`  FAILED ${failure.currency}: ${failure.reason}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
