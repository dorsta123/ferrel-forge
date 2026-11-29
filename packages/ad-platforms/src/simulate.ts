// The simulated ad platforms' numbers (decision 017). Pure and deterministic: a campaign's seed
// (its platform id) and the day decide everything, so the same campaign and day always give the
// same numbers. The shape is documented here so the pricing model (phase 8) can be checked against it.
import { MIN_VIEW_SECONDS, type AdPlatform, type CampaignSize } from "@ferrel/db/constants";
import { hash, random } from "./prng";

export type SimCampaign = {
  /** The platform's campaign id: the seed. */
  externalId: string;
  platform: AdPlatform;
  cities: readonly string[];
  size: CampaignSize;
  /** First day it runs, YYYY-MM-DD (UTC). */
  startsOn: string;
};

/** One city's numbers for one day: views (of at least 2 s) and the seconds they watched in total. */
export type StatsRow = { city: string; views: number; exposureSeconds: number };

// Assumptions, all simulated: typical daily views by campaign size, platform reach, and how much
// of an ad people watch on each platform.
const BASE_VIEWS: Record<CampaignSize, number> = { small: 2_000, medium: 20_000, large: 200_000 };
const PLATFORM_REACH: Record<AdPlatform, number> = { instagram: 1, tiktok: 1.3, google: 0.8 };
const WATCHED_SHARE: Record<AdPlatform, number> = { instagram: 0.4, tiktok: 0.45, google: 0.6 };
const AD_LENGTHS = [15, 30, 45, 60] as const;
// Sunday … Saturday: weekends see more ad views.
const WEEKDAY = [1.15, 0.9, 0.95, 1, 1, 1.05, 1.2];
const RAMP_DAYS = 4;
const DECAY_DAYS = 90;
const VIRAL_CHANCE = 0.3;
const VIRAL_LENGTH = 3;

const DAY_MS = 86_400_000;
const toTime = (day: string) => Date.parse(`${day}T00:00:00Z`);

/** "2026-12-30" + 3 → "2027-01-02" (UTC). */
export const addDays = (day: string, n: number) => new Date(toTime(day) + n * DAY_MS).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((toTime(to) - toTime(from)) / DAY_MS);

/** The ad's length in seconds; each view counts for at most this long. */
export const adLengthSeconds = (c: Pick<SimCampaign, "externalId">) => AD_LENGTHS[hash(`${c.externalId}:ad`) % AD_LENGTHS.length];

/** How many times the usual views on this day: a short spike for about 3 in 10 campaigns. */
function viralBoost(c: SimCampaign, dayIndex: number): number {
  if (random(`${c.externalId}:viral`) >= VIRAL_CHANCE) return 1;
  const start = 5 + Math.floor(random(`${c.externalId}:viral-day`) * 40);
  const peak = 3 + random(`${c.externalId}:viral-size`) * 5;
  const into = dayIndex - start;
  if (into < 0 || into >= VIRAL_LENGTH) return 1;
  return 1 + (peak - 1) * (1 - into / VIRAL_LENGTH) * 1.5;
}

/** Each city's share of a campaign's audience: fixed per city (simulated "market size"). */
const cityWeight = (city: string) => 0.5 + random(`city:${city}`) * 1.5;

/** Whole numbers that add up exactly to `total`, in proportion to `weights` (largest remainder). */
function apportion(total: number, weights: number[]): number[] {
  const sum = weights.reduce((s, w) => s + w, 0);
  const exact = weights.map((w) => (total * w) / sum);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((s, v) => s + v, 0);
  const order = exact.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) {
    if (left-- <= 0) break;
    out[i]++;
  }
  return out;
}

/**
 * A day's numbers per city. `fractionOfDay` (0–1) gives "today so far": the same day's numbers,
 * scaled down, never more than the full day.
 */
export function simulateDay(c: SimCampaign, day: string, fractionOfDay = 1): StatsRow[] {
  const dayIndex = daysBetween(c.startsOn, day);
  if (dayIndex < 0 || c.cities.length === 0) return [];
  const seed = `${c.externalId}:${day}`;

  const ramp = Math.min(1, (dayIndex + 1) / RAMP_DAYS);
  const decay = Math.exp(-dayIndex / DECAY_DAYS);
  const weekday = WEEKDAY[new Date(toTime(day)).getUTCDay()];
  const noise = 0.85 + random(`${seed}:noise`) * 0.3;
  const fullViews = Math.round(BASE_VIEWS[c.size] * PLATFORM_REACH[c.platform] * ramp * decay * weekday * noise * viralBoost(c, dayIndex));

  const adLength = adLengthSeconds(c);
  const watched = Math.min(adLength, Math.max(MIN_VIEW_SECONDS, adLength * WATCHED_SHARE[c.platform] * (0.8 + random(`${seed}:watch`) * 0.4)));
  const fullExposure = Math.round(fullViews * watched);

  const weights = c.cities.map(cityWeight);
  const fullViewsByCity = apportion(fullViews, weights);
  const fullExposureByCity = apportion(fullExposure, weights);
  const share = Math.min(1, Math.max(0, fractionOfDay));

  return c.cities.map((city, i) => {
    const views = Math.floor(fullViewsByCity[i] * share);
    const scaled = fullViewsByCity[i] ? Math.round((fullExposureByCity[i] * views) / fullViewsByCity[i]) : 0;
    // Keep each view between 2 seconds and the ad's length, whatever the rounding did.
    const exposureSeconds = Math.min(views * adLength, Math.max(views * MIN_VIEW_SECONDS, scaled));
    return { city, views, exposureSeconds };
  });
}
