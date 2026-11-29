import { describe, expect, it } from "vitest";
import { AD_PLATFORMS } from "@ferrel/db/constants";
import { adapterFor } from "./simulated-adapter";
import { simulateDay } from "./simulate";

const ref = { platform: "instagram" as const, externalId: "sim-instagram-abc", cities: ["london"], size: "small" as const, startsOn: "2026-11-01" };

describe("simulated adapters", () => {
  it("exist for every platform and say they're simulated", () => {
    for (const p of AD_PLATFORMS) expect(adapterFor(p)).toMatchObject({ platform: p, simulated: true });
  });

  it("give a campaign a platform id derived from ours", async () => {
    expect(await adapterFor("tiktok").createCampaign({ campaignId: "c1" })).toEqual({ externalId: "sim-tiktok-c1" });
  });

  it("report a past day in full, today so far, and nothing for the future", async () => {
    const a = adapterFor("instagram");
    const noonOn10th = new Date("2026-11-10T12:00:00Z");
    expect(await a.dailyStats(ref, "2026-11-09", noonOn10th)).toEqual(simulateDay(ref, "2026-11-09"));
    expect(await a.dailyStats(ref, "2026-11-10", noonOn10th)).toEqual(simulateDay(ref, "2026-11-10", 0.5));
    expect(await a.dailyStats(ref, "2026-11-11", noonOn10th)).toEqual([]);
  });

  it("refuses a campaign from another platform (a wiring mistake, not data)", async () => {
    await expect(adapterFor("google").dailyStats(ref, "2026-11-09", new Date())).rejects.toThrow(/instagram/);
  });
});
