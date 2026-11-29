// Campaigns on a license, independent of Next.js: callers pass an authenticated user id.
// Only the licensee sees or adds them; a campaign may only use what the license covers.
import { randomUUID } from "node:crypto";
import { adapterFor } from "@ferrel/ad-platforms";
import { and, asc, campaigns, creatorProfiles, db, eq, licenses, sql, tracks } from "@ferrel/db";
import { CAMPAIGN_LIMITS } from "@ferrel/db/constants";
import { isActive } from "../licensing/active";
import { isUuid } from "../tracks/track-access";
import { validateCampaign, type CampaignErrors, type CampaignFormValues } from "./rules";

/** A license as its owner sees it on its own page (display fields only), or null. */
export async function licenseForOwner(userId: string, licenseId: string) {
  if (!isUuid(licenseId)) return null;
  const [row] = await db
    .select({
      id: licenses.id,
      trackTitle: tracks.title,
      trackSlug: tracks.slug,
      artistName: creatorProfiles.artistName,
      creatorSlug: creatorProfiles.slug,
      platforms: licenses.platforms,
      cities: licenses.cities,
      startsAt: licenses.startsAt,
      endsAt: licenses.endsAt,
      rateMicros: licenses.rateMicros,
      active: isActive,
      ended: sql<boolean>`${licenses.endsAt} <= now()`,
    })
    .from(licenses)
    .innerJoin(tracks, eq(tracks.id, licenses.trackId))
    .innerJoin(creatorProfiles, eq(creatorProfiles.userId, tracks.creatorId))
    .where(and(eq(licenses.id, licenseId), eq(licenses.licenseeId, userId)))
    .limit(1);
  return row ?? null;
}

export type OwnedLicense = NonNullable<Awaited<ReturnType<typeof licenseForOwner>>>;

/** A license's campaigns, oldest first. Callers check the license is the user's. */
export async function licenseCampaigns(licenseId: string) {
  return db
    .select({
      id: campaigns.id,
      name: campaigns.name,
      platform: campaigns.platform,
      cities: campaigns.cities,
      size: campaigns.size,
      startsOn: campaigns.startsOn,
      simulated: campaigns.simulated,
    })
    .from(campaigns)
    .where(eq(campaigns.licenseId, licenseId))
    .orderBy(asc(campaigns.createdAt), asc(campaigns.id));
}

export type LicenseCampaign = Awaited<ReturnType<typeof licenseCampaigns>>[number];
export type AddCampaignResult = { ok: true } | { ok: false; errors: CampaignErrors };

const fail = (form: string): AddCampaignResult => ({ ok: false, errors: { form } });

/** Adds a campaign to the user's active license. Simulated platforms today (decision 017). */
export async function addCampaign(userId: string, licenseId: string, input: CampaignFormValues): Promise<AddCampaignResult> {
  if (!isUuid(licenseId)) return fail("License not found.");
  return db.transaction(async (tx): Promise<AddCampaignResult> => {
    // Lock the license: parallel requests can't slip past the per-license limit together.
    const [license] = await tx
      .select({ id: licenses.id, platforms: licenses.platforms, cities: licenses.cities, active: isActive, ended: sql<boolean>`${licenses.endsAt} <= now()` })
      .from(licenses)
      .where(and(eq(licenses.id, licenseId), eq(licenses.licenseeId, userId)))
      .for("update");
    if (!license) return fail("License not found.");
    if (license.ended) return fail("This license has ended, so it can't get new campaigns.");
    if (!license.active) return fail("This license hasn't started yet. Try again in a moment.");

    const check = validateCampaign(input, license);
    if (!check.ok) return check;

    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(campaigns).where(eq(campaigns.licenseId, license.id));
    if (n >= CAMPAIGN_LIMITS.perLicenseMax) return fail(`A license can have at most ${CAMPAIGN_LIMITS.perLicenseMax} campaigns.`);

    const id = randomUUID();
    const adapter = adapterFor(check.value.platform);
    // The simulator only derives an id (no network). A real connector links a campaign that already
    // exists in the advertiser's ad account (plan, decision 2) and must not call out while holding
    // this lock, or a failed insert would leave a campaign on the platform with nothing pointing to it.
    const { externalId } = await adapter.createCampaign({ campaignId: id });
    await tx.insert(campaigns).values({
      id,
      licenseId: license.id,
      ...check.value,
      externalId,
      // Today by the database clock (UTC), like every other date check.
      startsOn: sql`(now() at time zone 'utc')::date`,
      simulated: adapter.simulated,
    });
    return { ok: true };
  });
}
