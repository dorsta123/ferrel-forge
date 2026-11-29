import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { AD_PLATFORM_LABELS, CITIES } from "@ferrel/db/constants";
import { CampaignForm } from "@/features/campaigns/campaign-form";
import { CampaignList } from "@/features/campaigns/campaign-list";
import { licenseCampaigns, licenseForOwner } from "@/features/campaigns/service";
import { formatRate, RATE_UNIT } from "@/lib/rate";
import { getCurrentUser } from "@/lib/session";

export const metadata = { title: "License · ferrel-forge", robots: { index: false } };

const CITY_NAMES: Record<string, string> = Object.fromEntries(CITIES.map((c) => [c.code, c.name]));
const date = (d: Date) => d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

export default function Page({ params }: PageProps<"/licenses/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
      <Link href="/licenses" className="flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" aria-hidden="true" /> My licenses
      </Link>
      <Suspense fallback={<div className="h-96 rounded-2xl border bg-card" />}>
        <License params={params} />
      </Suspense>
    </main>
  );
}

async function License({ params }: { params: PageProps<"/licenses/[id]">["params"] }) {
  await connection();
  const [{ id }, user] = await Promise.all([params, getCurrentUser()]);
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/licenses/${id}`)}`);
  // Only the licensee: anyone else gets "not found", never a hint that it exists.
  const license = await licenseForOwner(user.id, id);
  if (!license) notFound();
  const campaigns = await licenseCampaigns(license.id);

  return (
    <>
      <header className="flex flex-col gap-1">
        <p className="text-sm font-medium text-brand-text">{license.active ? "Active license" : license.ended ? "Ended license" : "Starts in a moment"}</p>
        <h1 className="font-display text-3xl font-bold tracking-tight break-words">{license.trackTitle}</h1>
        <p className="text-muted-foreground">by {license.artistName}</p>
        <p className="text-sm">
          {license.platforms.map((p) => AD_PLATFORM_LABELS[p]).join(" · ")} · {license.cities.map((c) => CITY_NAMES[c] ?? c).join(", ")}
        </p>
        <p className="text-sm tabular-nums text-muted-foreground">
          {date(license.startsAt)} – {date(license.endsAt)} · <span className="font-semibold text-foreground">{formatRate(license.rateMicros)}</span> {RATE_UNIT}, locked
        </p>
      </header>

      <section aria-labelledby="campaigns-heading" className="flex flex-col gap-4 rounded-2xl border bg-card p-6">
        <div>
          <h2 id="campaigns-heading" className="font-display text-lg font-semibold">
            Campaigns
          </h2>
          <p className="text-sm text-muted-foreground">
            The ad campaigns using this track. We read their delivery stats to measure exposure (views × seconds watched); we never change your ads.
          </p>
        </div>
        <CampaignList campaigns={campaigns} />
        {license.active && <CampaignForm licenseId={license.id} platforms={license.platforms} cities={license.cities} />}
      </section>
    </>
  );
}
