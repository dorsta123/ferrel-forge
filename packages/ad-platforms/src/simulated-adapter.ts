// Simulated Instagram, TikTok and Google/YouTube (decision 017), behind the real adapter interface.
import { AD_PLATFORMS, type AdPlatform } from "@ferrel/db/constants";
import type { AdPlatformAdapter, CampaignRef } from "./adapter";
import { simulateDay } from "./simulate";

const DAY_MS = 86_400_000;

function simulated(platform: AdPlatform): AdPlatformAdapter {
  return {
    platform,
    simulated: true,
    async createCampaign({ campaignId }) {
      return { externalId: `sim-${platform}-${campaignId}` };
    },
    async dailyStats(campaign: CampaignRef, day: string, asOf: Date) {
      if (campaign.platform !== platform) throw new Error(`A ${campaign.platform} campaign was sent to the ${platform} adapter.`);
      const dayStart = Date.parse(`${day}T00:00:00Z`);
      const elapsed = (asOf.getTime() - dayStart) / DAY_MS;
      if (elapsed <= 0) return [];
      return simulateDay(campaign, day, Math.min(1, elapsed));
    },
  };
}

const ADAPTERS = Object.fromEntries(AD_PLATFORMS.map((p) => [p, simulated(p)])) as Record<AdPlatform, AdPlatformAdapter>;

/** The adapter for a platform. Today all are simulated; a real connector would be chosen here. */
export const adapterFor = (platform: AdPlatform): AdPlatformAdapter => ADAPTERS[platform];
