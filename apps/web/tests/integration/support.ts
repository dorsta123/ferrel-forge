// Test accounts for integration tests: created straight in the database and
// removed afterwards together with their tracks and stored audio.
import { randomUUID } from "node:crypto";
import { campaigns, creatorProfiles, db, licenseExtensions, licenses, splitShares, splitVersions, sql, tracks, users } from "@ferrel/db";
import { deleteObject } from "@ferrel/storage";

const run = Date.now().toString(36);

/** Every user this file created, so cleanup works even if setup failed halfway. */
const created: string[] = [];

export type TestUser = { id: string; slug: string | null };

/** Users (optionally with creator profiles). Emails match e2e.*@example.com; slugs are unique per run. */
export async function createUsers(labels: string[], { creators = true } = {}): Promise<TestUser[]> {
  const fresh = labels.map((label) => ({ id: randomUUID(), label: label.toLowerCase() }));
  await db.insert(users).values(fresh.map((u) => ({ id: u.id, name: u.label, email: `e2e.int.${u.label}.${run}@example.com` })));
  created.push(...fresh.map((u) => u.id));
  if (!creators) return fresh.map((u) => ({ id: u.id, slug: null }));
  const withSlugs = fresh.map((u) => ({ ...u, slug: `int-${u.label}-${run}`.slice(0, 30) }));
  await db.insert(creatorProfiles).values(withSlugs.map((u) => ({ userId: u.id, artistName: `Int ${u.label}`, slug: u.slug })));
  return withSlugs.map((u) => ({ id: u.id, slug: u.slug }));
}

/** Remove every user created in this file, with their tracks and any audio those tracks point to. */
export async function removeCreatedUsers(): Promise<void> {
  const ids = created.splice(0);
  if (ids.length === 0) return;
  const idList = sql.join(ids.map((id) => sql`${id}`), sql`, `);
  const owned = sql`${tracks.creatorId} in (${idList})`;
  const files = await db.select({ key: tracks.audioKey }).from(tracks).where(owned);
  await Promise.all(files.map((f) => (f.key ? deleteObject("masters", f.key) : null)));
  // Licenses keep tracks and users from being deleted (RESTRICT), so they go first (their extensions before them).
  const theirLicenses = sql`select ${licenses.id} from ${licenses} where ${licenses.licenseeId} in (${idList}) or ${licenses.trackId} in (select ${tracks.id} from ${tracks} where ${owned})`;
  await db.delete(licenseExtensions).where(sql`${licenseExtensions.licenseId} in (${theirLicenses})`);
  await db.delete(campaigns).where(sql`${campaigns.licenseId} in (${theirLicenses})`);
  await db.delete(licenses).where(sql`${licenses.licenseeId} in (${idList}) or ${licenses.trackId} in (select ${tracks.id} from ${tracks} where ${owned})`);
  await db.delete(tracks).where(owned);
  // Shares keep contributors' accounts from being deleted (RESTRICT); their tracks' shares went with the tracks.
  await db.delete(splitShares).where(sql`${splitShares.userId} in (${idList})`);
  await db.delete(users).where(sql`${users.id} in (${idList})`);
}

/** A "100% the lead artist's" split version for a track, as licensing creates; returns its id (for licenses made by hand). */
export async function leadSplit(trackId: string, creatorId: string): Promise<string> {
  const [v] = await db.insert(splitVersions).values({ trackId, version: 1 }).returning({ id: splitVersions.id });
  await db.insert(splitShares).values({
    splitVersionId: v.id,
    position: 0,
    name: "Lead",
    role: "producer",
    basisPoints: 10_000,
    isLead: true,
    userId: creatorId,
    status: "accepted",
    respondedAt: new Date(),
  });
  return v.id;
}

/** Postgres error code and constraint name from a Drizzle error. */
export function pgError(err: unknown): { code?: string; constraint?: string } {
  const e = (err as { cause?: unknown })?.cause ?? err;
  const { code, constraint_name } = (e ?? {}) as { code?: string; constraint_name?: string };
  return { code, constraint: constraint_name };
}

export const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000);
