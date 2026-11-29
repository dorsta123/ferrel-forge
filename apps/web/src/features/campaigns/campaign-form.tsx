"use client";

// "Add simulated campaign": a campaign on one of the license's platforms, in some of its cities.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AD_PLATFORM_LABELS, CAMPAIGN_LIMITS, CAMPAIGN_SIZES, CAMPAIGN_SIZE_LABELS, CITIES, type AdPlatform } from "@ferrel/db/constants";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addCampaignAction } from "./actions";
import type { CampaignErrors, CampaignFormValues } from "./rules";

const CITY_NAMES: Record<string, string> = Object.fromEntries(CITIES.map((c) => [c.code, c.name]));
const choice = "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors has-checked:border-brand has-checked:bg-brand/10";

type Props = { licenseId: string; platforms: AdPlatform[]; cities: string[] };

export function CampaignForm({ licenseId, platforms, cities }: Props) {
  const router = useRouter();
  const start: CampaignFormValues = { name: "", platform: platforms[0], cities: [...cities], size: "medium" };
  const [values, setValues] = useState(start);
  const [errors, setErrors] = useState<CampaignErrors>({});
  const [pending, startTransition] = useTransition();
  const set = (patch: Partial<CampaignFormValues>) => setValues((v) => ({ ...v, ...patch }));

  const submit = () =>
    startTransition(async () => {
      const r = await addCampaignAction(licenseId, values);
      if (!r.ok) return setErrors(r.errors);
      setErrors({});
      setValues(start);
      router.refresh();
    });

  const group = (id: string, legend: string, error: string | undefined, children: React.ReactNode) => (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? `${id}-error` : undefined}>
      <legend className="mb-1 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <FormField id="campaign-name" label="Campaign name" error={errors.name}>
        <Input id="campaign-name" className="h-10" maxLength={CAMPAIGN_LIMITS.nameMax} value={values.name} aria-invalid={!!errors.name} onChange={(e) => set({ name: e.target.value })} />
      </FormField>
      {group(
        "campaign-platform",
        "Platform",
        errors.platform,
        platforms.map((p) => (
          <label key={p} className={choice}>
            <input type="radio" name="campaign-platform" value={p} checked={values.platform === p} onChange={() => set({ platform: p })} className="accent-brand" />
            {AD_PLATFORM_LABELS[p]}
          </label>
        )),
      )}
      {group(
        "campaign-cities",
        "Cities",
        errors.cities,
        cities.map((c) => (
          <label key={c} className={choice}>
            <input
              type="checkbox"
              checked={values.cities.includes(c)}
              onChange={() => set({ cities: values.cities.includes(c) ? values.cities.filter((x) => x !== c) : [...values.cities, c] })}
              className="accent-brand"
            />
            {CITY_NAMES[c] ?? c}
          </label>
        )),
      )}
      {group(
        "campaign-size",
        "Size",
        errors.size,
        CAMPAIGN_SIZES.map((s) => (
          <label key={s} className={choice}>
            <input type="radio" name="campaign-size" value={s} checked={values.size === s} onChange={() => set({ size: s })} className="accent-brand" />
            {CAMPAIGN_SIZE_LABELS[s]}
          </label>
        )),
      )}
      {errors.form && (
        <p role="alert" className="text-sm text-destructive">
          {errors.form}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending} className="h-10 px-5">
          {pending ? "Adding…" : "Add simulated campaign"}
        </Button>
        <p className="text-xs text-muted-foreground">Simulated: no real ad account is connected. The numbers it reports are made up, reproducibly.</p>
      </div>
    </form>
  );
}
