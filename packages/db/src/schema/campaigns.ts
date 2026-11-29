import { sql } from "drizzle-orm";
import { boolean, check, date, index, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { CAMPAIGN_LIMITS as L, CAMPAIGN_SIZES } from "../constants/campaigns";
import { CITY_CODES, LICENSING_LIMITS } from "../constants/licensing";
import { lit } from "./columns";
import { adPlatform, licenses } from "./licenses";

export const campaignSize = pgEnum("campaign_size", CAMPAIGN_SIZES);

const textList = (values: readonly string[]) => sql.raw(`array[${values.map((v) => `'${v}'`).join(", ")}]::text[]`);

/**
 * An ad campaign that uses a licensed track (phase 6). It lives on an ad platform; we keep the
 * platform's id to read its delivery stats, and never change the campaign itself (decision 016).
 * The server checks the platform and cities are within the license.
 */
export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    licenseId: uuid("license_id")
      .notNull()
      .references(() => licenses.id, { onDelete: "restrict" }),
    platform: adPlatform("platform").notNull(),
    /** The platform's id for the campaign. */
    externalId: text("external_id").notNull(),
    name: text("name").notNull(),
    cities: text("cities").array().notNull(),
    size: campaignSize("size").notNull(),
    /** First day it runs (UTC). */
    startsOn: date("starts_on").notNull(),
    /** Made up by our simulator, not read from a real platform (decision 017): labelled everywhere. */
    simulated: boolean("simulated").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("campaigns_license_id_idx").on(t.licenseId),
    uniqueIndex("campaigns_platform_external_uniq").on(t.platform, t.externalId),
    check("campaigns_name", sql`char_length(btrim(${t.name})) between 1 and ${lit(L.nameMax)} and ${t.name} = btrim(${t.name})`),
    check("campaigns_cities", sql`cardinality(${t.cities}) between 1 and ${lit(LICENSING_LIMITS.citiesMax)} and ${t.cities} <@ ${textList(CITY_CODES)}`),
    check("campaigns_external_id", sql`char_length(${t.externalId}) between 1 and 200`),
  ],
);
