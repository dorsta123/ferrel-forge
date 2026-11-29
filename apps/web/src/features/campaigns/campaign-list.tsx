// A license's campaigns. Simulated ones say so (decision 017).
import { AD_PLATFORM_LABELS, CAMPAIGN_SIZE_LABELS, CITIES } from "@ferrel/db/constants";
import type { LicenseCampaign } from "./service";
import { SimulatedBadge } from "./simulated-badge";

const CITY_NAMES: Record<string, string> = Object.fromEntries(CITIES.map((c) => [c.code, c.name]));
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

export function CampaignList({ campaigns }: { campaigns: LicenseCampaign[] }) {
  if (campaigns.length === 0) return <p className="text-sm text-muted-foreground">No campaigns yet. Add the ad campaign that uses this track to start measuring its exposure.</p>;
  return (
    <ul className="flex flex-col divide-y rounded-xl border" aria-label={campaigns.length === 1 ? "1 campaign" : `${campaigns.length} campaigns`}>
      {campaigns.map((c) => (
        <li key={c.id} className="flex flex-col gap-1 p-3" data-testid="campaign">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{c.name}</span>
            <span className="text-sm text-muted-foreground">{AD_PLATFORM_LABELS[c.platform]}</span>
            {c.simulated && <SimulatedBadge />}
          </div>
          <p className="text-sm text-muted-foreground">
            {c.cities.map((code) => CITY_NAMES[code] ?? code).join(", ")} · {CAMPAIGN_SIZE_LABELS[c.size]} · since {day(c.startsOn)}
          </p>
        </li>
      ))}
    </ul>
  );
}
