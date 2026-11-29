# Decision records

One file per decision, numbered in order. To reverse a decision, add a new record that supersedes it; don't rewrite history.

| # | Decision | Status |
|---|---|---|
| [001](001-non-commercial-zero-cost.md) | Non-commercial, $0 to run | Accepted |
| [002](002-monorepo-turborepo-pnpm.md) | TypeScript monorepo: pnpm + Turborepo | Accepted |
| [003](003-better-auth.md) | Better Auth for login (not Auth.js) | Accepted |
| [004](004-rustfs-and-s3-protocol.md) | RustFS locally, via the S3 protocol | Accepted |
| [005](005-creator-as-profile-row.md) | "Creator" = has a `creator_profiles` row | Accepted |
| [006](006-money-in-cents-and-pure-pricing.md) | Money in integer cents; pricing engine is pure | Accepted |
| [007](007-one-license-type.md) | One license type per track (for now) | Superseded by 016 |
| [008](008-generated-cover-art.md) | Generated cover art (no uploads yet) | Accepted |
| [009](009-slug-rules.md) | Slug rules: creator slugs fixed for now, track slugs lock on publish | Accepted |
| [010](010-validate-users-in-auth-hooks.md) | Validate user data in Better Auth hooks | Accepted |
| [011](011-ember-forge-design.md) | Ember Forge visual design, dark default + toggle | Accepted |
| [012](012-direct-browser-uploads.md) | Browser uploads straight to storage via signed URLs | Accepted |
| [013](013-feature-modules.md) | Feature modules: pure rules, a service, thin actions | Accepted |
| [014](014-release-lifecycle.md) | Release lifecycle: draft → published → archived, URL and sale locks | Accepted |
| [015](015-public-catalog.md) | Public catalog: published lists, archived pages stay reachable, always fresh, streamed 404s | Accepted |
| [016](016-metered-exposure-licensing.md) | Metered exposure licensing for advertisers: views × seconds watched, rate locked per license, postpaid monthly, read-only | Accepted |
| [017](017-simulated-data.md) | Simulated ad platforms and market data behind real adapter interfaces | Accepted |
| [018](018-pricing-model.md) | Pricing model: city income, demand, culture, capped AI trends; v1 formula then v2 ML | Accepted |
| [019](019-contributor-splits.md) | Contributor splits: basis points, everyone accepts, locked per license, settled automatically as each invoice is paid | Accepted |
| [020](020-test-layout.md) | Three test layers in the repo: unit, integration (DB + storage), end-to-end (Playwright) | Accepted |
| [021](021-phase-3-realignment.md) | Phase 3 realignment: no copies, private placeholder rate, "Licensing opens soon", no sale locks (amends 014, 015) | Accepted |
| [022](022-audio-previews.md) | Audio previews: 15 s, creator-chosen start (default 25%), one mid-preview watermark, optional, listen links, ffmpeg-static | Accepted |
| [023](023-ffmpeg-versions.md) | FFmpeg versions differ by platform (6.1.1 Windows, 7.0.2 Linux); Linux is the reference, tests allow small tolerances | Accepted |
| [024](024-fetch-ffmpeg-ourselves.md) | Fetch the pinned FFmpeg builds ourselves (`pnpm audio:fetch`): stall timeout, retries, SHA-256 verified, CI-cached | Accepted |
| [025](025-audio-result-columns.md) | Audio results on `tracks` (status, error, preview, start, waveform as 200 bars 0–1000), guarded by check constraints; new uploads reset them; existing uploads cleared | Accepted |
| [026](026-audio-queue.md) | Uploads reach the worker as one ticket per file (id from track + file); sending never blocks the upload; a 5-minute sweep re-sends tickets for stuck tracks | Accepted |
| [027](027-measuring-songs.md) | The worker measures each song once (length + waveform together); the file's problems → "failed" with a message for the artist, ours → retried, never blamed on the artist | Accepted |
| [028](028-previews.md) | Previews are made in the same job right after measuring (one download); "ready" means measured; a new random public file each time, attached only if the track didn't change, else deleted | Accepted |
| [029](029-live-audio-status.md) | The editor polls the audio status every 3 s while in progress (stops when settled or after 10 min); Try again only after a failure; publishing blocked while Failed | Accepted |
| [030](030-choosing-the-preview.md) | The artist moves a 15 s window on the waveform (standard slider) and saves with a button; the old preview is deleted and a new one made; the worker attaches a preview only if the start is still the one it used | Accepted |
| [031](031-the-player.md) | The preview player: the song's waveform with the previewed 15 s filling as it plays; loads only on play; shown only when a preview exists; served from `PREVIEWS_PUBLIC_URL` | Accepted |
| [032](032-listen-link.md) | An optional "Listen to the full song" link: https to YouTube, Spotify or SoundCloud only, one host list shared by form, server and database check; a safe new-tab button | Accepted |
| [033](033-storage-clean-up.md) | A daily worker job deletes storage files no track points to (our name formats only): masters after 24 h, previews after 1 h | Accepted |
| [034](034-licensing-basics.md) | Licensing basics: rates per 1,000 exposure-seconds in micro-dollars; every signed-in account can license (billing details once); licenses lock rate, quote, term and terms version; same-site return after sign-in | Accepted |
| [035](035-cards-and-master-downloads.md) | A saved card before licensing: Stripe test mode when keys are set (only Stripe's ids stored), a labelled simulated card when not, live keys refused; masters downloaded through a 5-minute signed link after a license check | Accepted |
| [036](036-splits-in-practice.md) | Splits in practice: numbered versions (never edited), hashed invite links, the lead always on the split, accepted contributors can't be removed without consent, stale or unchanged saves make no version, licenses lock (version, track) | Accepted |
| [037](037-licensed-tracks-and-extensions.md) | Licensed tracks: no unpublish or audio swap while a license hasn't ended (archive still allowed to stop sales); dates by the database clock with row locks against races; extensions of 30/90/365 days at the same locked rate and split, up to 5 years | Accepted |
| [038](038-simulated-ad-platforms-and-exposure.md) | Simulated ad platforms behind a real adapter interface (deterministic, documented shape); a view counts after 2 s and for at most the ad's length; advertisers add simulated campaigns to their license | Accepted |

## Template

```md
# NNN — Title
**Status:** Accepted · **Date:** YYYY-MM-DD · **Phase:** N

## Context
What problem or constraint forced a choice.

## Decision
What we chose.

## Alternatives considered
What else, and why not.

## Consequences
What this makes easy, hard, or must be remembered.
```
