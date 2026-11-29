// Ad campaigns (phase 6). Shared by the database checks, the server, the browser and the simulator.

/** How big a simulated campaign is: drives its daily views (decision 017: simulated data). */
export const CAMPAIGN_SIZES = ["small", "medium", "large"] as const;
export type CampaignSize = (typeof CAMPAIGN_SIZES)[number];
export const CAMPAIGN_SIZE_LABELS: Record<CampaignSize, string> = {
  small: "Small (local)",
  medium: "Medium (regional)",
  large: "Large (national)",
};

export const CAMPAIGN_LIMITS = {
  nameMax: 80,
  /** Per license, so a forged loop can't create thousands. */
  perLicenseMax: 20,
} as const;

/**
 * What counts as exposure (PRODUCT.md Q6, user 2026-11-29): a view counts once watched for at
 * least this long, and each view counts for at most the ad's length.
 */
export const MIN_VIEW_SECONDS = 2;
