# Plan: phase 6 — ad-platform simulator + daily exposure metering

**Status:** Approved by the user 2026-11-29 (all four recommendations) · **Why:** Licenses exist, but nothing measures how much the music is used. Phase 7's invoices need real daily numbers: **exposure-seconds = views × seconds watched**, per license, per day, per city. Real ad platforms need business verification ([017](../decisions/017-simulated-data.md)), so they are simulated behind the same interface a real connector would use.

## What you'll be able to do
An advertiser opens one of their licenses, adds a (simulated) ad campaign that uses the track, and **watches its exposure-seconds grow day by day**: a chart, a per-city table, totals, and an *estimated* cost at the locked rate. The artist sees their tracks' exposure on the dashboard. Everything simulated says so.

## Three parts, one PR each (same lighter process as phase 5)
| # | What | You can… |
|---|---|---|
| 1 ✅ | **Simulated ad platforms and campaigns.** A small `packages/ad-platforms` package: the adapter interface (create/list campaigns, read daily stats by city) and the simulated Instagram, TikTok and Google/YouTube. A license page (`/licenses/<id>`) with **Add simulated campaign**: platform (one of the license's), cities (some of the license's), size (small/medium/large), name | Open a license and add a campaign to it |
| 2 | **Daily metering.** A worker job reads every running campaign's stats and records them in `exposure_daily` (license, campaign, day, city, views, exposure-seconds). The license page shows a day-by-day chart, a per-city table, totals and the estimated cost; the creator dashboard shows each track's exposure for the last 30 days | Watch exposure grow, and see where it came from |
| 3 | **Hardening and demo.** Catch-up after the worker was down, safe re-runs, a demo seed (a campaign with 45 days of history, labelled demo data), the full journey as a browser test, a security review, docs | Phase 6 done |

**Part 1 done (2026-11-29, [decision 038](../decisions/038-simulated-ad-platforms-and-exposure.md)):** the package, campaigns and the license page; a code review (7 small fixes) and a security check.

## How it works
- **Adapter interface (part 1).** `createCampaign`, `listCampaigns`, `dailyStats(campaign, day) → rows of { city, views, exposureSeconds }`. A real connector later implements the same functions; nothing else changes ([017](../decisions/017-simulated-data.md)).
- **The simulator is deterministic.** Numbers come from a seed (campaign id + day): a ramp-up over the first days, weekday ups and downs, slow decay, and sometimes a short **viral spike**. The same campaign and day always give the same numbers, so tests and demos repeat exactly. The split across cities follows simulated city weights.
- **Campaigns table.** `campaigns`: the license, platform, the adapter's campaign id, name, cities, size, start day. The server checks the platform and cities are within the license, that the license is the advertiser's and active, and that the campaign is clearly labelled simulated.
- **Metering (part 2).** A BullMQ job on its own `metering` queue runs **every hour**. It re-reads **yesterday** (platforms revise late numbers) and **today so far** (so you see it grow during the day), and fills any **missing days** (if the worker was down). It writes with an upsert on (campaign, day, city), so running it twice changes nothing. Only days inside the license's term are metered.
- **Money stays out.** The page shows an *estimate* (exposure × locked rate), clearly labelled. Invoices, rounding and charging are phase 7.

## Decisions for you (my recommendation first)
1. **What counts as exposure (PRODUCT.md Q6)?** Recommended:
   - a view counts only after **2 seconds** watched;
   - exposure-seconds = the total seconds watched;
   - each view counts for at most the **ad's length** (the simulator uses 15–60 s ads).

   This matches how ad platforms report video views, and a scroll-past costs nothing.
2. **Who adds campaigns?** Recommended: **the advertiser, on the license page**, as a simulated campaign with a size. A real connector would instead list campaigns already running in their ad account.
3. **Ads still running after a license ends.** Recommended: **not metered** (we only read). Flagging "used after the license ended" can come later (phase 9).
4. **Seeing growth without waiting days.** Recommended: **hourly metering of today's partial numbers**, plus a **demo seed** with 45 days of labelled history. The alternative, a fake fast-forward clock, would bend real code paths.

## Acceptance criteria
- [x] An advertiser adds a simulated campaign to their active license; it must use the license's platforms and cities.
- [x] Nobody else can see or add campaigns to a license; ended licenses can't get new campaigns.
- [ ] Every hour the worker records exposure per campaign, day and city; running it again changes nothing; missing days are filled.
- [ ] The license page shows the daily chart, per-city table, totals and estimated cost; all labelled simulated or estimated.
- [ ] The creator dashboard shows each track's exposure for the last 30 days.
- [ ] Only days inside the license's term are metered.
- [ ] CI passes, including the journey in the browser.

## Risks
- **Numbers that look real but aren't:** "Simulated" is on every campaign and chart, and the estimate is never called an invoice.
- **Double counting:** one row per (campaign, day, city) with an upsert. Re-runs and overlapping jobs can't add twice. A test runs the job twice.
- **Worker downtime:** each run fills missing days, and a test covers the catch-up.
- **Data growth:** about 20 cities × days × campaigns rows. Fine at this scale; indexed by license and day.

## Tests
- **Unit:** the simulator (deterministic, sensible ranges, a spike sometimes, cities sum to the total, the 2-second and ad-length rules) and the campaign rules.
- **Integration:** forged requests (someone else's license, an ended license, platforms or cities outside the license); metering (twice = once, catch-up, only license days, worker against real Postgres and Redis).
- **E2e:** license → add campaign → run metering → see the chart and totals; the artist sees exposure.
