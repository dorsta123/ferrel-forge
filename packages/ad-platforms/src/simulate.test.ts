import { describe, expect, it } from "vitest";
import { MIN_VIEW_SECONDS } from "@ferrel/db/constants";
import { addDays, adLengthSeconds, simulateDay, type SimCampaign } from "./simulate";

const campaign = (patch: Partial<SimCampaign> = {}): SimCampaign => ({
  externalId: "sim-tiktok-1",
  platform: "tiktok",
  cities: ["london", "paris", "mumbai"],
  size: "medium",
  startsOn: "2026-10-01",
  ...patch,
});
const total = (rows: { views: number }[]) => rows.reduce((s, r) => s + r.views, 0);
const days = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));

describe("simulateDay", () => {
  it("is deterministic: the same campaign and day always give the same numbers", () => {
    expect(simulateDay(campaign(), "2026-10-10")).toEqual(simulateDay(campaign(), "2026-10-10"));
  });

  it("gives different numbers to different campaigns and days", () => {
    expect(simulateDay(campaign(), "2026-10-10")).not.toEqual(simulateDay(campaign({ externalId: "sim-tiktok-2" }), "2026-10-10"));
    expect(simulateDay(campaign(), "2026-10-10")).not.toEqual(simulateDay(campaign(), "2026-10-11"));
  });

  it("has nothing before the campaign starts", () => {
    expect(simulateDay(campaign(), "2026-09-30")).toEqual([]);
  });

  it("reports one row per campaign city, whole non-negative numbers", () => {
    const rows = simulateDay(campaign(), "2026-10-10");
    expect(rows.map((r) => r.city)).toEqual(["london", "paris", "mumbai"]);
    for (const r of rows) {
      expect(Number.isInteger(r.views) && r.views >= 0).toBe(true);
      expect(Number.isInteger(r.exposureSeconds) && r.exposureSeconds >= 0).toBe(true);
    }
  });

  it("counts each view for at least 2 seconds and at most the ad's length (PRODUCT.md Q6)", () => {
    for (const day of days("2026-10-01", 60)) {
      for (const r of simulateDay(campaign(), day)) {
        expect(r.exposureSeconds).toBeGreaterThanOrEqual(r.views * MIN_VIEW_SECONDS);
        expect(r.exposureSeconds).toBeLessThanOrEqual(r.views * adLengthSeconds(campaign()));
      }
    }
  });

  it("ad lengths are 15, 30, 45 or 60 seconds", () => {
    for (let i = 0; i < 50; i++) expect([15, 30, 45, 60]).toContain(adLengthSeconds(campaign({ externalId: `c${i}` })));
  });

  it("ramps up over the first days", () => {
    const c = campaign({ externalId: "ramp" });
    expect(total(simulateDay(c, "2026-10-01"))).toBeLessThan(total(simulateDay(c, "2026-10-05")));
  });

  it("bigger campaigns get more views", () => {
    const sum = (size: SimCampaign["size"]) => days("2026-10-01", 30).reduce((s, d) => s + total(simulateDay(campaign({ size }), d)), 0);
    expect(sum("small")).toBeLessThan(sum("medium"));
    expect(sum("medium")).toBeLessThan(sum("large"));
  });

  it("some campaigns go viral for a few days, most don't", () => {
    let viral = 0;
    for (let i = 0; i < 200; i++) {
      const c = campaign({ externalId: `viral-${i}` });
      const daily = days("2026-10-05", 50).map((d) => total(simulateDay(c, d)));
      const median = [...daily].sort((a, b) => a - b)[25];
      if (Math.max(...daily) >= 3 * median) viral++;
    }
    expect(viral).toBeGreaterThan(20);
    expect(viral).toBeLessThan(120);
  });

  it("today so far grows through the day and never passes the full day", () => {
    const c = campaign();
    const at = (f: number) => total(simulateDay(c, "2026-10-10", f));
    expect(at(0)).toBe(0);
    expect(at(0.25)).toBeLessThanOrEqual(at(0.5));
    expect(at(0.5)).toBeLessThanOrEqual(at(1));
    expect(at(1)).toBe(total(simulateDay(c, "2026-10-10")));
  });

  it("splits views across cities unevenly but reproducibly (simulated city weights)", () => {
    const rows = simulateDay(campaign({ size: "large" }), "2026-10-10");
    expect(new Set(rows.map((r) => r.views)).size).toBeGreaterThan(1);
  });
});

describe("addDays", () => {
  it("works across months and years", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});
