import { describe, expect, it } from "vitest";
import { validateCampaign, type CampaignFormValues } from "./rules";

const license = { platforms: ["instagram", "tiktok"] as const, cities: ["london", "paris", "mumbai"] };
const form = (patch: Partial<CampaignFormValues> = {}): CampaignFormValues => ({ name: "Winter drop", platform: "tiktok", cities: ["london"], size: "medium", ...patch });

describe("validateCampaign", () => {
  it("accepts a campaign within the license, trimmed and with cities deduplicated in license order", () => {
    expect(validateCampaign(form({ name: "  Winter drop ", cities: ["paris", "london", "paris"] }), license)).toEqual({
      ok: true,
      value: { name: "Winter drop", platform: "tiktok", cities: ["london", "paris"], size: "medium" },
    });
  });

  it("refuses a platform or cities the license doesn't cover", () => {
    expect(validateCampaign(form({ platform: "google" }), license)).toMatchObject({ ok: false, errors: { platform: expect.stringContaining("license") } });
    expect(validateCampaign(form({ cities: ["london", "tokyo"] }), license)).toMatchObject({ ok: false, errors: { cities: expect.stringContaining("license") } });
  });

  it("refuses empty or overlong names, no cities, unknown platforms and sizes", () => {
    const r = validateCampaign(form({ name: " ", cities: [], platform: "myspace", size: "huge" }), license);
    expect(r).toMatchObject({ ok: false, errors: { name: expect.any(String), cities: expect.any(String), platform: expect.any(String), size: expect.any(String) } });
    expect(validateCampaign(form({ name: "x".repeat(81) }), license)).toMatchObject({ ok: false, errors: { name: expect.any(String) } });
  });
});
