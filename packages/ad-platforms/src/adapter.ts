// The ad-platform adapter (decision 017): what the rest of the system may ask of an ad platform.
// A real Instagram, TikTok or Google connector implements the same interface; nothing else changes.
// We only ever read delivery stats — never pause, cap or edit ads (decision 016).
import type { AdPlatform, CampaignSize } from "@ferrel/db/constants";
import type { StatsRow } from "./simulate";

/** A campaign as we store it, enough for any adapter to find it again. */
export type CampaignRef = {
  platform: AdPlatform;
  externalId: string;
  cities: readonly string[];
  size: CampaignSize;
  startsOn: string;
};

export interface AdPlatformAdapter {
  readonly platform: AdPlatform;
  /** True for the simulators: everything they report is labelled "Simulated". */
  readonly simulated: boolean;
  /** Registers a campaign and returns the platform's id for it. */
  createCampaign(input: { campaignId: string }): Promise<{ externalId: string }>;
  /**
   * Delivery stats for one UTC day, per city. For today, the numbers so far at `asOf`; for future
   * days, nothing. Asking again for the same day returns the latest (platforms revise late data).
   */
  dailyStats(campaign: CampaignRef, day: string, asOf: Date): Promise<StatsRow[]>;
}
