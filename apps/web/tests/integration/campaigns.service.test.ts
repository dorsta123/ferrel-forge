// Campaigns on a license (phase 6 part 1), with forged input.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { campaigns, db, eq, licenses, sql, tracks } from "@ferrel/db";
import { addCampaign, licenseCampaigns, licenseForOwner } from "@/features/campaigns/service";
import type { CampaignFormValues } from "@/features/campaigns/rules";
import { createUsers, leadSplit, pgError, removeCreatedUsers, type TestUser } from "./support";

const DAY = 86_400_000;
let artist: TestUser, buyer: TestUser, stranger: TestUser;
let activeId = "";
let endedId = "";

const form = (patch: Partial<CampaignFormValues> = {}): CampaignFormValues => ({ name: "Winter drop", platform: "tiktok", cities: ["london"], size: "medium", ...patch });

beforeAll(async () => {
  [artist, buyer, stranger] = await createUsers(["cpartist", "cpbuyer", "cpstranger"]);
  const [t] = await db
    .insert(tracks)
    .values({ creatorId: artist.id, title: "Ad Song", slug: "ad-song", genre: "pop", audioKey: `${artist.id}/x/a.wav`, audioSizeBytes: 10, audioFormat: "wav", audioStatus: "processing", status: "published", publishedAt: new Date() })
    .returning({ id: tracks.id });
  const splitVersionId = await leadSplit(t.id, artist.id);
  const make = async (startsAt: Date) => {
    const [l] = await db
      .insert(licenses)
      .values({ trackId: t.id, licenseeId: buyer.id, platforms: ["instagram", "tiktok"], cities: ["london", "paris"], termDays: 30, startsAt, endsAt: new Date(startsAt.getTime() + 30 * DAY), rateMicros: 500_000, quote: {}, termsVersion: "x", splitVersionId })
      .returning({ id: licenses.id });
    return l.id;
  };
  activeId = await make(new Date(Date.now() - 60_000)); // started a minute ago, whatever the clocks say
  endedId = await make(new Date("2020-01-01T00:00:00Z"));
});
afterAll(removeCreatedUsers);

describe("licenseForOwner", () => {
  it("shows a license only to its licensee", async () => {
    expect(await licenseForOwner(buyer.id, activeId)).toMatchObject({ trackTitle: "Ad Song", active: true, platforms: ["instagram", "tiktok"], cities: ["london", "paris"] });
    expect(await licenseForOwner(stranger.id, activeId)).toBeNull();
    expect(await licenseForOwner(artist.id, activeId)).toBeNull();
    expect(await licenseForOwner(buyer.id, "1 or 1=1")).toBeNull();
  });
});

describe("addCampaign", () => {
  it("adds a simulated campaign that starts today, with the platform's id", async () => {
    const r = await addCampaign(buyer.id, activeId, form({ cities: ["paris", "london"] }));
    expect(r).toEqual({ ok: true });
    const [c] = await licenseCampaigns(activeId);
    expect(c).toMatchObject({ name: "Winter drop", platform: "tiktok", cities: ["london", "paris"], size: "medium", simulated: true });
    const [{ today }] = await db.execute<{ today: string }>(sql`select ((now() at time zone 'utc')::date)::text as today`);
    expect(c.startsOn).toBe(today);
    const [row] = await db.select().from(campaigns).where(eq(campaigns.id, c.id));
    expect(row.externalId).toBe(`sim-tiktok-${c.id}`);
  });

  it("refuses someone else's license, a malformed id and an ended license", async () => {
    expect(await addCampaign(stranger.id, activeId, form())).toMatchObject({ ok: false });
    expect(await addCampaign(artist.id, activeId, form())).toMatchObject({ ok: false });
    expect(await addCampaign(buyer.id, "1 or 1=1", form())).toMatchObject({ ok: false });
    expect(await addCampaign(buyer.id, endedId, form())).toMatchObject({ ok: false, errors: { form: expect.stringContaining("ended") } });
  });

  it("refuses platforms and cities outside the license, whatever the browser sends", async () => {
    expect(await addCampaign(buyer.id, activeId, form({ platform: "google" }))).toMatchObject({ ok: false, errors: { platform: expect.any(String) } });
    expect(await addCampaign(buyer.id, activeId, form({ cities: ["tokyo"] }))).toMatchObject({ ok: false, errors: { cities: expect.any(String) } });
  });

  it("stops at 20 campaigns per license, even when added all at once", async () => {
    const results = await Promise.all(Array.from({ length: 25 }, (_, i) => addCampaign(buyer.id, activeId, form({ name: `Batch ${i}` }))));
    expect(results.filter((r) => r.ok)).toHaveLength(19); // one exists already
    expect((await licenseCampaigns(activeId)).length).toBe(20);
  });

  it("licenseCampaigns lists only that license's campaigns", async () => {
    expect(await licenseCampaigns(endedId)).toEqual([]);
  });
});

describe("database checks", () => {
  it("refuses cities outside the list and blank names", async () => {
    const base = { licenseId: activeId, platform: "tiktok" as const, size: "small" as const, startsOn: "2026-11-29", simulated: true };
    const bad = [
      { ...base, externalId: "x1", name: "Ok", cities: ["atlantis"] },
      { ...base, externalId: "x2", name: "Ok", cities: [] },
      { ...base, externalId: "x3", name: " ", cities: ["london"] },
    ];
    for (const b of bad) expect(pgError(await db.insert(campaigns).values(b).catch((e: unknown) => e)).code).toBe("23514");
  });
});
