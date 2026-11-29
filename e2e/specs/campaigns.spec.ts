// Phase 6 part 1: an advertiser opens a license and adds a simulated campaign; nobody else sees it.
import { newCreator, signUp, testEmail } from "../helpers/accounts";
import { sql, userIdByEmail } from "../helpers/db";
import { expect, test } from "../helpers/fixtures";
import { main } from "../helpers/page";

test("an advertiser adds a simulated campaign to their license; others can't see it", async ({ open }) => {
  const artistPage = await open();
  const artist = await newCreator(artistPage, "Alice");
  const artistId = await userIdByEmail(artist.email);
  const [{ id: trackId }] = await sql<{ id: string }[]>`
    insert into tracks (creator_id, title, slug, genre, status, published_at, audio_key, audio_size_bytes, audio_format, audio_status)
    -- Published a day ago: the catalog test, which runs next, expects its own tracks to be the newest.
    values (${artistId}, 'Ad Song', 'ad-song', 'pop', 'published', now() - interval '1 day', ${`${artistId}/x/a.wav`}, 10, 'wav', 'processing') returning id`;
  const [{ id: splitVersionId }] = await sql<{ id: string }[]>`insert into split_versions (track_id, version) values (${trackId}, 1) returning id`;
  await sql`insert into split_shares (split_version_id, position, name, role, basis_points, is_lead, user_id, status, responded_at)
            values (${splitVersionId}, 0, 'Alice Music', 'producer', 10000, true, ${artistId}, 'accepted', now())`;

  const page = await open();
  const email = testEmail("buyer");
  await signUp(page, { name: "Brand Buyer", email });
  const [{ id: licenseId }] = await sql<{ id: string }[]>`
    insert into licenses (track_id, licensee_id, platforms, cities, term_days, starts_at, ends_at, rate_micros, quote, terms_version, split_version_id)
    values (${trackId}, ${await userIdByEmail(email)}, '{instagram,tiktok}', '{london,paris}', 30, now(), now() + interval '30 days', 500000, '{}', 'x', ${splitVersionId})
    returning id`;
  const m = main(page);

  await test.step("from My licenses to the license page", async () => {
    await page.goto("/licenses");
    await m.getByRole("link", { name: "Campaigns and exposure" }).click();
    await page.waitForURL(`**/licenses/${licenseId}`);
    await page.waitForLoadState("networkidle");
    await expect(m.getByRole("heading", { name: "Ad Song" })).toBeVisible();
    await expect(m.getByText("No campaigns yet")).toBeVisible();
  });

  await test.step("only the license's platforms and cities are offered; the campaign is added and labelled simulated", async () => {
    await expect(m.getByRole("radio", { name: "Google / YouTube" })).toHaveCount(0);
    await expect(m.getByRole("checkbox", { name: "Tokyo" })).toHaveCount(0);
    await m.getByRole("button", { name: "Add simulated campaign" }).click();
    await expect(m.getByRole("alert")).toContainText("Name the campaign");
    await m.getByLabel("Campaign name").fill("Winter drop");
    await m.getByRole("radio", { name: "TikTok" }).check();
    await m.getByRole("checkbox", { name: "Paris" }).uncheck();
    await m.getByRole("radio", { name: "Large (national)" }).check();
    await m.getByRole("button", { name: "Add simulated campaign" }).click();
    const campaign = m.getByTestId("campaign");
    await expect(campaign).toHaveCount(1);
    for (const text of ["Winter drop", "TikTok", "Simulated", "London", "Large (national)"]) await expect(campaign).toContainText(text);
    await expect(campaign).not.toContainText("Paris");
  });

  await test.step("the artist (or anyone else) gets 'not found'", async () => {
    await artistPage.goto(`/licenses/${licenseId}`);
    await expect(artistPage.getByText(/could not be found/i)).toBeVisible();
    await expect(main(artistPage).getByRole("heading", { name: "Ad Song" })).toHaveCount(0);
  });
});
