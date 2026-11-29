// Campaign rules, shared by the browser and the server (pure). A campaign may only use what its
// license covers: one of its platforms, and some of its cities.
import { CAMPAIGN_LIMITS, CAMPAIGN_SIZES, type AdPlatform, type CampaignSize } from "@ferrel/db/constants";

export type CampaignFormValues = { name: string; platform: string; cities: string[]; size: string };
export type CampaignInput = { name: string; platform: AdPlatform; cities: string[]; size: CampaignSize };
export type CampaignErrors = Partial<Record<keyof CampaignFormValues | "form", string>>;

type LicenseScope = { platforms: readonly string[]; cities: readonly string[] };

export function validateCampaign(input: CampaignFormValues, license: LicenseScope): { ok: true; value: CampaignInput } | { ok: false; errors: CampaignErrors } {
  const errors: CampaignErrors = {};
  const name = input.name.trim();
  if (!name) errors.name = "Name the campaign.";
  else if (name.length > CAMPAIGN_LIMITS.nameMax) errors.name = `At most ${CAMPAIGN_LIMITS.nameMax} characters.`;

  if (!license.platforms.includes(input.platform)) errors.platform = "Choose a platform your license covers.";

  // In the license's own order, once each.
  const cities = license.cities.filter((c) => input.cities.includes(c));
  if (input.cities.length === 0) errors.cities = "Choose at least one city.";
  else if (input.cities.some((c) => !license.cities.includes(c))) errors.cities = "Choose only cities your license covers.";

  if (!(CAMPAIGN_SIZES as readonly string[]).includes(input.size)) errors.size = "Choose a size.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { name, platform: input.platform as AdPlatform, cities, size: input.size as CampaignSize } };
}
