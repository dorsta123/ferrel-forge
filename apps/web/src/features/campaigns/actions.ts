"use server";

// Thin Server Action: authenticate from the session cookie, rebuild the input from plain strings, delegate.
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/session";
import type { CampaignFormValues } from "./rules";
import { addCampaign, type AddCampaignResult } from "./service";

const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");

export async function addCampaignAction(licenseId: string, input: CampaignFormValues): Promise<AddCampaignResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, errors: { form: "Please sign in again." } };
  const values: CampaignFormValues = {
    name: str(input?.name),
    platform: str(input?.platform),
    cities: Array.isArray(input?.cities) ? input.cities.filter((c): c is string => typeof c === "string").slice(0, 50) : [],
    size: str(input?.size),
  };
  const result = await addCampaign(user.id, String(licenseId), values).catch((err: unknown) => {
    console.error("Adding a campaign failed", err);
    return { ok: false as const, errors: { form: "Something went wrong. Please try again." } };
  });
  if (result.ok) revalidatePath(`/licenses/${licenseId}`);
  return result;
}
