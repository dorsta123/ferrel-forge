# 038 — The simulated ad platforms, campaigns, and what counts as exposure
**Status:** Accepted · **Date:** 2026-11-29 · **Phase:** 6 (part 1)
**Builds on:** [016](016-metered-exposure-licensing.md) (metered exposure), [017](017-simulated-data.md) (simulated data).

## Context
Licenses are billed for the exposure the music gets, so we need daily delivery numbers per campaign and city. Real ad platforms can't be connected in this project (017). The plan for phase 6 was approved by the user on 2026-11-29 with all four recommendations.

## Decision
- **An adapter package** (`packages/ad-platforms`): the interface the rest of the system may use — create a campaign, read one day's stats per city — and simulated Instagram, TikTok and Google/YouTube behind it. A real connector would implement the same interface. We only read stats; we never change ads (016).
- **What counts as exposure (PRODUCT.md Q6, user):** a view counts once watched for **2 seconds**; exposure-seconds are the total seconds watched, each view counting for at most the **ad's length** (15–60 s in the simulator). A scroll-past costs nothing.
- **The simulator is deterministic:** the campaign's platform id and the day decide the numbers, so tests and demos repeat. The shape, all documented assumptions:
  - daily views by size (small 2,000 / medium 20,000 / large 200,000), scaled by platform reach;
  - a 4-day ramp-up, weekday swings, slow decay (90-day scale) and noise;
  - for about 3 in 10 campaigns, a 3-day viral spike of 3–8×;
  - fixed simulated weights per city;
  - "today so far" as a share of the full day.
- **Campaigns (user):** the advertiser adds them on the license page (`/licenses/<id>`): one of the license's platforms, some of its cities, a size and a name. They start today (database clock), are labelled **Simulated**, and only the licensee sees or adds them, on an active license, at most 20 per license. A real connector would instead link campaigns already in the advertiser's ad account.
- **Ads after a license ends (user):** not metered; flagging use after the end can come later (phase 9).

## Alternatives considered
- **Random numbers on each read:** demos and tests wouldn't repeat, and phase 8 couldn't check its model against known assumptions.
- **Counting every impression:** a scroll-past would cost the advertiser money for music nobody heard.
- **A fake fast-forward clock for demos:** would bend real code paths; a seeded demo history (part 3) shows growth instead.

## Consequences
- Metering (part 2) reads yesterday and today every hour through the adapter and stores per (campaign, day, city).
- Every simulated number on screen carries the "Simulated" label; estimates are never called invoices (phase 7).
- Swapping in a real platform later means one adapter plus a "link existing campaign" step.
